"use server";

import { getRequestAuth } from "@/lib/admin/request-auth";
import { hashPassword } from "@/lib/auth/password";
import { getPool } from "@/lib/db/config/client";
import { listChapters } from "@/lib/db/chapters";
import { listMembershipsForUser } from "@/lib/db/profile-chapters";
import { revokeAllRefreshTokensForUser } from "@/lib/db/refresh-tokens";
import { getPublicUserById, updateUser, usernameExists } from "@/lib/db/users";
import { z } from "zod";

const USERNAME_RE = /^[a-z0-9_]{3,30}$/;

export type MyProfileFormState = { error?: string; message?: string } | null;

export type MyProfileDetails = {
  username: string;
  role: string;
  chapterNames: string[];
  employeeProfile: {
    birthDate: string | null;
    about: string | null;
    phone: string | null;
  };
};

/** For the "My Account" modal -- the signed-in user's own profile summary. */
export async function getMyProfileDetails(): Promise<MyProfileDetails | null> {
  const { user, access } = await getRequestAuth();
  if (!user || !access) return null;

  const db = getPool();
  const [current, memberships, chapters, employeeProfileResult] =
    await Promise.all([
      getPublicUserById(db, user.id),
      listMembershipsForUser(db, user.id),
      listChapters(db),
      db.query<MyProfileDetails["employeeProfile"]>(
        `SELECT to_char(birth_date, 'YYYY-MM-DD') AS "birthDate",
            about, phone
     FROM employee_profiles
     WHERE user_id = $1`,
        [user.id],
      ),
    ]);

  const chapterNameById = new Map(chapters.map((c) => [c.id, c.name]));
  const chapterNames = memberships
    .map((m) => chapterNameById.get(m.chapterId))
    .filter((name): name is string => typeof name === "string");

  return {
    username: current?.username ?? "",
    role: access.role,
    chapterNames,
    employeeProfile: employeeProfileResult.rows[0] ?? {
      birthDate: null,
      about: null,
      phone: null,
    },
  };
}

export async function updateMyUsername(
  username: string,
): Promise<MyProfileFormState> {
  const { user } = await getRequestAuth();
  if (!user) return { error: "Not authenticated." };

  const normalized = username.trim().toLowerCase();
  if (!USERNAME_RE.test(normalized)) {
    return {
      error:
        "Username must be 3-30 characters: lowercase letters, numbers, or underscores.",
    };
  }

  const db = getPool();
  const current = await getPublicUserById(db, user.id);
  if (
    normalized !== current?.username &&
    (await usernameExists(db, normalized))
  ) {
    return { error: "That username is already taken." };
  }

  await updateUser(db, user.id, { username: normalized });
  return { message: "Profile updated successfully!" };
}

/**
 * Self-service password change. Revokes every outstanding refresh token
 * (other-device sessions won't survive their next refresh); the caller's
 * *own* access token, if any, still rides out its own short TTL like any
 * other revoke -- see `ACCESS_TOKEN_TTL_SECONDS`.
 */
export async function updateMyPassword(
  newPassword: string,
): Promise<MyProfileFormState> {
  const { user } = await getRequestAuth();
  if (!user) return { error: "Not authenticated." };

  if (newPassword.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const passwordHash = await hashPassword(newPassword);
  const db = getPool();
  await updateUser(db, user.id, { passwordHash });
  await revokeAllRefreshTokensForUser(db, user.id);

  return { message: "Password changed successfully!" };
}

const employeeProfileSchema = z.object({
  birthDate: z.union([z.literal(""), z.iso.date()]),
  about: z.string().trim().max(500),
  phone: z
    .string()
    .trim()
    .max(32)
    .refine(
      (value) =>
        value === "" || (/^\+?[\d ()-]+$/.test(value) && /\d/.test(value)),
      "Enter a valid phone number.",
    ),
});

export async function updateMyEmployeeProfile(
  formData: FormData,
): Promise<
  { error: string } | {
    message: string;
    employeeProfile: MyProfileDetails["employeeProfile"];
  }
> {
  const { user } = await getRequestAuth();
  if (!user) return { error: "Not authenticated." };

  const parsed = employeeProfileSchema.safeParse({
    birthDate: formData.get("birthDate"),
    about: formData.get("about"),
    phone: formData.get("phone"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid profile." };
  }

  const { birthDate, about, phone } = parsed.data;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());

  if (birthDate && (birthDate.startsWith("0000") || birthDate > today)) {
    return { error: "Enter a valid birth date that is today or earlier." };
  }

  const { rows: [employeeProfile] } = await getPool().query<
    MyProfileDetails["employeeProfile"]
  >(
    `INSERT INTO employee_profiles (user_id, birth_date, about, phone)
     VALUES ($1, $2::date, $3, $4)
     ON CONFLICT (user_id) DO UPDATE SET
       birth_date = EXCLUDED.birth_date,
       about = EXCLUDED.about,
       phone = EXCLUDED.phone,
       updated_at = now()
     RETURNING to_char(birth_date, 'YYYY-MM-DD') AS "birthDate", about, phone`,
    [user.id, birthDate || null, about || null, phone || null],
  );

  return { message: "Profile updated successfully!", employeeProfile };
}
