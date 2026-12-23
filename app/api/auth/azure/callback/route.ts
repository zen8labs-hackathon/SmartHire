import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import {
  exchangeCodeForToken,
  fetchGraphProfile,
  OAUTH_STATE_COOKIE,
  type OAuthStateCookie,
} from "@/lib/auth/azure";
import { safeNextPath } from "@/lib/auth/next-path";
import { getRequestMeta } from "@/lib/auth/request-meta";
import {
  buildAccessTokenCookie,
  buildRefreshTokenCookie,
  issueSession,
} from "@/lib/auth/session";
import { getPool, withTransaction } from "@/lib/db/config/client";
import { isUniqueViolation } from "@/lib/db/query-helpers";
import {
  createSsoUser,
  generateUniqueUsername,
  getUserBySsoIdentity,
  linkSsoIdentity,
  type UserRow,
} from "@/lib/db/users";
import { publicUrlFromRequest } from "@/lib/public-url";
import { logError, logApiError } from "@/lib/logger";

const SSO_PROVIDER = "azure_ad";

function loginRedirect(request: NextRequest, reason: string): NextResponse {
  const url = publicUrlFromRequest(request);
  url.pathname = "/login";
  url.search = "";
  url.searchParams.set("reason", reason);
  return NextResponse.redirect(url);
}

function toPublicUser(user: UserRow) {
  const {
    password_hash: _password_hash,
    sso_provider: _sso_provider,
    sso_subject_id: _sso_subject_id,
    ...publicUser
  } = user;
  return publicUser;
}

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const rawState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  // Single-use: clear regardless of outcome.
  cookieStore.delete(OAUTH_STATE_COOKIE);

  const params = request.nextUrl.searchParams;

  if (params.get("error")) {
    return loginRedirect(request, "sso-cancelled");
  }

  let stateCookie: OAuthStateCookie;
  try {
    if (!rawState) throw new Error("missing");
    stateCookie = JSON.parse(rawState);
  } catch {
    return loginRedirect(request, "sso-expired");
  }

  const state = params.get("state");
  if (!state || state !== stateCookie.state) {
    return loginRedirect(request, "sso-invalid-state");
  }

  const code = params.get("code");
  if (!code) {
    return loginRedirect(request, "sso-failed");
  }

  const tokenResult = await exchangeCodeForToken({
    code,
    codeVerifier: stateCookie.codeVerifier,
  });
  if (!tokenResult.ok) {
    logError("Azure SSO token exchange failed", undefined, {
      path: "/api/auth/azure/callback",
      reason: tokenResult.error,
    });
    return loginRedirect(request, "sso-failed");
  }

  const profile = await fetchGraphProfile(tokenResult.accessToken);
  if (!profile) {
    logError("Azure SSO Graph profile fetch failed", undefined, {
      path: "/api/auth/azure/callback",
    });
    return loginRedirect(request, "sso-failed");
  }

  const db = getPool();
  const meta = await getRequestMeta();

  try {
    let user = await getUserBySsoIdentity(db, SSO_PROVIDER, profile.subjectId);
    if (!user) {
      // Existing admin/HR-invited account (no SSO linked yet) -- keep its role as-is.
      user = await linkSsoIdentity(db, {
        email: profile.email,
        provider: SSO_PROVIDER,
        subjectId: profile.subjectId,
      });
    }
    if (!user) {
      // No pre-created account for this email -- first-time SSO signup. The tenant is already
      // restricted to the company's own Azure AD (see lib/auth/azure.ts), so the account
      // belongs to someone inside the org, but it starts with no access ('none'): an admin/HR
      // grants positions/roles afterwards. Until then the user can sign in and use the
      // baseline features (notifications, own calendar) but sees no positions or candidates.
      try {
        const username = await generateUniqueUsername(db, profile.email);
        user = await createSsoUser(db, {
          email: profile.email,
          username,
          role: "none",
          provider: SSO_PROVIDER,
          subjectId: profile.subjectId,
        });
      } catch (err) {
        // Email already belongs to a row tied to a different SSO identity -- don't take it over.
        if (!isUniqueViolation(err)) throw err;
      }
    }
    if (!user) {
      return loginRedirect(request, "sso-not-invited");
    }
    // A departed employee keeps their HR record but may no longer sign in.
    const { rows: departed } = await getPool().query(
      `SELECT 1 FROM employee_profiles WHERE user_id = $1 AND employment_status = 'left'`,
      [user.id],
    );
    if (departed.length > 0) {
      return loginRedirect(request, "sso-left");
    }
    const publicUser = toPublicUser(user);
    const session = await withTransaction(async (tx) => {
      const { rows } = await tx.query<{ id: string }>(
        `UPDATE users
         SET first_company_sign_in_at = COALESCE(first_company_sign_in_at, now())
         WHERE id = $1 AND deleted_at IS NULL
         RETURNING id`,
        [publicUser.id],
      );
      if (rows.length === 0) {
        throw new Error("Active user not found while issuing company session");
      }
      // Everyone who signs in with a company account has an HR record.
      await tx.query(
        `INSERT INTO employee_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
        [publicUser.id],
      );

      return issueSession(tx, publicUser, meta);
    });

    const next = safeNextPath(stateCookie.next);
    const host =
      request.headers.get("x-forwarded-host") ||
      request.headers.get("host") ||
      request.nextUrl.host;
    const proto = request.headers.get("x-forwarded-proto") || "https";
    const origin = `${proto}://${host}`;
    const response = NextResponse.redirect(new URL(next, origin));
    response.cookies.set(buildAccessTokenCookie(session.accessToken));
    response.cookies.set(buildRefreshTokenCookie(session.refreshToken));
    return response;
  } catch (error) {
    logApiError("Azure SSO callback failed", error, {
      path: "/api/auth/azure/callback",
    });
    return loginRedirect(request, "sso-failed");
  }
}
