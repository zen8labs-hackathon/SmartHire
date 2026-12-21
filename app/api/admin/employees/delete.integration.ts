import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as signInCallback } from "@/app/api/auth/azure/callback/route";
import { revalidatePath } from "next/cache";

import { deleteEmployee } from "@/app/admin/actions";
import EmployeesPage from "@/app/admin/employees/page";
import type { Employee } from "@/app/admin/employees/employee-types";
import { getStaffProfileAccess } from "@/lib/admin/profile-access";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { getPool } from "@/lib/db/config/client";

vi.mock("next/headers", () => ({
  cookies: async () => new Map([["test_state", {
    value: JSON.stringify({ state: "test", next: "/admin/employees", codeVerifier: "test" }),
  }]]),
}));
vi.mock("@/lib/auth/azure", () => ({
  OAUTH_STATE_COOKIE: "test_state",
  exchangeCodeForToken: async () => ({ ok: true, accessToken: "fixture" }),
  fetchGraphProfile: async () => ({ subjectId: "fixture", email: "target@example.test" }),
}));
vi.mock("@/lib/auth/request-meta", () => ({ getRequestMeta: async () => ({}) }));
vi.mock("@/lib/admin/request-auth", () => ({ getRequestAuth: vi.fn() }));
vi.mock("@/app/admin/employees/employees-directory", () => ({ EmployeesDirectory: () => null }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logApiError: vi.fn() }));

const url = process.env.EMPLOYEES_TEST_DATABASE_URL;
if (!url) throw new Error("Set EMPLOYEES_TEST_DATABASE_URL to a test database.");

// Concurrent transactions need separate connections to the same fixtures.
// Restrict every connection to this run's schema, without a public fallback.
const schema = "employees_test_" + randomUUID().replaceAll("-", "");
const connection = new URL(url);
connection.searchParams.set("options", "-c search_path=" + schema);
let created = false;

const ids = {
  admin: randomUUID(), hr: randomUUID(), recruiter: randomUUID(), head: randomUUID(),
  employee: randomUUID(), target: randomUUID(), otherAdmin: randomUUID(),
  deleted: randomUUID(), invited: randomUUID(),
};
type Actor = "admin" | "hr" | "recruiter" | "head" | "employee";

beforeAll(async () => {
  vi.stubEnv("AUTH_JWT_SECRET", "delete-integration-test-only");
  vi.stubEnv("DATABASE_URL", connection.href);
  const db = getPool();
  await db.query(`CREATE SCHEMA ${schema}`);
  created = true;
  expect((await db.query("SELECT current_schema() AS name")).rows[0].name).toBe(schema);
  await db.query(`
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text, username text, role text,
      sso_provider text, sso_subject_id text,
      created_at timestamptz DEFAULT now(), first_company_sign_in_at timestamptz DEFAULT now(),
      deleted_at timestamptz
    );
    CREATE DOMAIN profile_role AS text;
    CREATE UNIQUE INDEX active_email ON users(lower(email)) WHERE deleted_at IS NULL;
    CREATE UNIQUE INDEX active_username ON users(lower(username)) WHERE deleted_at IS NULL;
    CREATE UNIQUE INDEX active_identity ON users(sso_provider, sso_subject_id) WHERE deleted_at IS NULL;
    CREATE TABLE refresh_tokens (
      user_id uuid, revoked_at timestamptz, token_hash text, expires_at timestamptz, user_agent text, ip text
    );
    CREATE TABLE employee_profiles (user_id uuid, employment_type text, avatar_key text, display_name text);
    CREATE TABLE chapters (id text, name text);
    CREATE TABLE profile_chapters (profile_id uuid, role text, chapter_id text);
    INSERT INTO chapters VALUES ('be','Backend'), ('ux','Design');
  `);
});

afterAll(async () => {
  const db = getPool();
  try {
    if (created) await db.query(`DROP SCHEMA ${schema} CASCADE`);
  } finally {
    await db.end();
    vi.unstubAllEnvs();
  }
});

beforeEach(async () => {
  vi.resetAllMocks();
  const db = getPool();
  await db.query("TRUNCATE users, refresh_tokens, employee_profiles, profile_chapters");
  await db.query(`INSERT INTO users (id, username, email, role)
      SELECT id, name, name || '@example.test', role FROM unnest($1::uuid[], $2::text[], $3::text[]) AS u(id,name,role)`,
    [Object.values(ids), Object.keys(ids), Object.keys(ids).map(name => {
      if (name === "otherAdmin") return "admin";
      if (name === "head") return "recruiter";
      return ["admin", "hr", "recruiter"].includes(name) ? name : "none";
    })]);
  await db.query("UPDATE users SET deleted_at=now() WHERE id=$1", [ids.deleted]);
  await db.query("UPDATE users SET first_company_sign_in_at=NULL WHERE id=$1", [ids.invited]);
  await db.query("INSERT INTO refresh_tokens (user_id, revoked_at) VALUES ($1,NULL),($1,NULL),($1,'2000-01-01T00:00:00Z'),($2,NULL)",
    [ids.target, ids.employee]);
  await db.query("INSERT INTO profile_chapters VALUES ($1,'head','be'),($2,'member','be')",
    [ids.head, ids.target]);
  await db.query("INSERT INTO employee_profiles (user_id, employment_type, avatar_key) VALUES ($1,'full_time',NULL),($2,'intern',NULL)",
    [ids.head, ids.target]);
});

async function identity(actor: Actor) {
  const id = ids[actor];
  const access = await getStaffProfileAccess(getPool(), id);
  if (!access) throw new Error("Missing test actor");
  return { user: { id, email: access.email }, access };
}

async function signIn(actor: Actor) {
  vi.mocked(getRequestAuth).mockResolvedValue(await identity(actor));
}

async function active(id: string) {
  const { rows } = await getPool().query(`
    SELECT deleted_at IS NULL AS active,
      (SELECT count(*)::int FROM refresh_tokens WHERE user_id=$1 AND revoked_at IS NULL) AS sessions
    FROM users WHERE id=$1`, [id]);
  return rows[0];
}

describe("Employees directory and Delete User", () => {
  it("keeps two matching display names distinct by user id and email", async () => {
    await signIn("hr");
    await getPool().query("UPDATE employee_profiles SET display_name=$1", ["Đạt Nguyễn"]);
    const { props } = await EmployeesPage();
    const people: Employee[] = props.data.employees;
    expect(people.filter(p => p.username === "Đạt Nguyễn").map(p => [p.id, p.email])).toEqual([
      [ids.head, "head@example.test"], [ids.target, "target@example.test"],
    ]);
  });

  it.each(["admin", "hr", "recruiter", "head", "employee"] as const)(
    "maps permissions, chapters, employment types and roles for %s", async actor => {
      await signIn(actor);
      const { props } = await EmployeesPage();
      expect(props.canManageEmployees).toBe(actor === "admin" || actor === "hr");
      expect(props.currentUserId).toBe(ids[actor]);
      const people: Employee[] = props.data.employees;
      expect(people.map(p => p.username)).toEqual(["admin", "employee", "head", "hr", "otherAdmin", "recruiter", "target"]);
      expect(people.map(p => p.role)).toEqual(["Admin", "Employees", "Recruiter", "HR", "Admin", "Recruiter", "Employees"]);
      expect(people.filter(p => p.chapter?.id === "be").map(p => [p.username, p.employmentType]))
        .toEqual([["head", "Full-time"], ["target", "Intern"]]);
      expect(people.find(p => p.id === ids.employee)).toMatchObject({ chapter: undefined, employmentType: undefined });
    },
  );

  it.each(["anonymous", "recruiter", "head", "employee"] as const)(
    "rejects a direct call from %s", async actor => {
      if (actor === "anonymous") vi.mocked(getRequestAuth).mockResolvedValue({ user: null, access: null });
      else await signIn(actor);
      expect(await deleteEmployee(ids.target)).toMatchObject({ status: "error", message: expect.stringContaining("not authorized") });
      expect(await active(ids.target)).toEqual({ active: true, sessions: 2 });
      expect(revalidatePath).not.toHaveBeenCalled();
    },
  );

  for (const actor of ["admin", "hr"] as const) {
    describe(actor, () => {
      beforeEach(() => signIn(actor));
      it("rejects self, other Admins and malformed IDs", async () => {
        for (const id of [ids[actor], ids[actor].toUpperCase(), ids.otherAdmin, "", "invalid"]) {
          expect(await deleteEmployee(id)).toMatchObject({ status: "error" });
        }
        expect((await active(ids[actor])).active).toBe(true);
        expect((await active(ids.otherAdmin)).active).toBe(true);
        expect(revalidatePath).not.toHaveBeenCalled();
      });

      it("leaves deleted, never signed-in and nonexistent accounts alone", async () => {
        for (const id of [ids.deleted, ids.invited, randomUUID()]) {
          expect(await deleteEmployee(id)).toMatchObject({ status: "not_found" });
        }
        expect((await active(ids.invited)).active).toBe(true);
        expect(revalidatePath).not.toHaveBeenCalled();
      });

      it("soft-deletes only the target, revokes all active sessions and refreshes Employees", async () => {
        expect(await deleteEmployee(ids.target)).toMatchObject({ status: "deleted" });
        expect(await active(ids.target)).toEqual({ active: false, sessions: 0 });
        expect(await active(ids.employee)).toEqual({ active: true, sessions: 1 });
        const tokens = await getPool().query("SELECT revoked_at FROM refresh_tokens WHERE user_id=$1 ORDER BY revoked_at", [ids.target]);
        expect(tokens.rows).toHaveLength(3);
        expect(tokens.rows[0].revoked_at).toEqual(new Date("2000-01-01T00:00:00Z"));
        expect(revalidatePath).toHaveBeenCalledWith("/admin/employees");
        expect((await EmployeesPage()).props.data.employees).not.toContainEqual(expect.objectContaining({ id: ids.target }));
        expect(await deleteEmployee(ids.target)).toMatchObject({ status: "not_found" });
      });
    });
  }

  it("commits just one of two concurrent HR/Admin confirmations", async () => {
    const [admin, hr] = await Promise.all([identity("admin"), identity("hr")]);
    vi.mocked(getRequestAuth).mockResolvedValueOnce(admin).mockResolvedValueOnce(hr);
    const responses = await Promise.all([deleteEmployee(ids.target), deleteEmployee(ids.target)]);
    expect(responses.map(r => r.status).sort()).toEqual(["deleted", "not_found"]);
    expect(await active(ids.target)).toEqual({ active: false, sessions: 0 });
    expect(vi.mocked(revalidatePath).mock.calls.filter(([path]) => path === "/admin/employees")).toHaveLength(1);
  });

  it("creates one fresh account on company sign-in after deletion, without restoring HR grants", async () => {
    await signIn("admin");
    await getPool().query(
      "UPDATE users SET role='hr', sso_provider='azure_ad', sso_subject_id='fixture' WHERE id=$1",
      [ids.target],
    );
    expect((await deleteEmployee(ids.target)).status).toBe("deleted");
    for (let attempt = 0; attempt < 2; attempt++) {
      const response = await signInCallback(new NextRequest("https://example.test/callback?state=test&code=fixture"));
      expect(response.headers.get("location")).toBe("https://example.test/admin/employees");
    }
    const employees: Employee[] = (await EmployeesPage()).props.data.employees;
    const matches = employees.filter(person => person.email === "target@example.test");
    expect(matches).toHaveLength(1);
    expect(matches[0].id).not.toBe(ids.target);
    expect(matches[0]).toMatchObject({ role: "Employees", chapter: undefined, employmentType: undefined });
    expect(await active(ids.target)).toEqual({ active: false, sessions: 0 });
  });

  it("rolls back deletion if revoking a session fails", async () => {
    await signIn("hr");
    const db = getPool();
    await db.query("ALTER TABLE refresh_tokens ADD CONSTRAINT simulate_failure CHECK (revoked_at IS NULL) NOT VALID");
    try {
      await expect(deleteEmployee(ids.target)).rejects.toMatchObject({ code: "23514" });
      expect(await active(ids.target)).toEqual({ active: true, sessions: 2 });
      expect(revalidatePath).not.toHaveBeenCalled();
    } finally {
      await db.query("ALTER TABLE refresh_tokens DROP CONSTRAINT simulate_failure");
    }
  });
});
