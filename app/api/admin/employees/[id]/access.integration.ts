import { Pool, type PoolClient } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { signAccessToken } from "@/lib/auth/jwt";
import type { ProfileRole } from "@/lib/db/users";
import { GET as avatar } from "./avatar/route";
import { GET as profile } from "./route";

const { download, pool } = vi.hoisted(() => ({ download: vi.fn(), pool: vi.fn() }));
vi.mock("@/lib/db/config/client", () => ({ getPool: pool }));
vi.mock("@/lib/storage/s3", () => ({ downloadObject: download }));
vi.mock("next/headers", () => ({ cookies: async () => new Map() }));

const viewer = "10000000-0000-4000-8000-000000000001";
const employee = "10000000-0000-4000-8000-000000000002";
const url = process.env.EMPLOYEES_TEST_DATABASE_URL;
if (!url) throw new Error("Set EMPLOYEES_TEST_DATABASE_URL to a test database.");

// Run with EMPLOYEES_TEST_DATABASE_URL pointing at a test PostgreSQL database.
// Only session-local tables are used, including for the actual auth queries.
describe("employee profile and avatar access", () => {
  const testPool = new Pool({ connectionString: url, max: 1 });
  let db: PoolClient;
  beforeAll(async () => {
    db = await testPool.connect();
    await db.query(`
      SET search_path = pg_temp;
      CREATE TEMP TABLE users (
        id uuid PRIMARY KEY, role text, username text, email text, created_at timestamptz,
        deleted_at timestamptz, first_company_sign_in_at timestamptz
      );
      CREATE TEMP TABLE profile_chapters (profile_id uuid, chapter_id uuid, role text);
      CREATE TEMP TABLE employee_profiles (
        user_id uuid, avatar_key text, birth_date date, phone text, about text
      );
    `);
    vi.stubEnv("AUTH_JWT_SECRET", "employees-integration-test-only");
    pool.mockReturnValue(db);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    db?.release();
    await testPool.end();
  });

  beforeEach(async () => {
    download.mockReset().mockResolvedValue(Buffer.from("test-image"));
    await db.query("TRUNCATE pg_temp.users, pg_temp.profile_chapters, pg_temp.employee_profiles");
    await db.query(`INSERT INTO users (id, role, first_company_sign_in_at)
      VALUES ($1,'none',NULL), ($2,'none',now())`, [viewer, employee]);
    await db.query(`INSERT INTO employee_profiles (user_id, avatar_key)
      VALUES ($1,'self.webp'), ($2,'employee.webp')`, [viewer, employee]);
  });

  for (const [name, get] of [["profile", profile], ["avatar", avatar]] as const) {
    describe(name, () => {
      async function check(status: number, id = employee, role: ProfileRole = "none", ttl = 60) {
        const headers = new Headers();
        if (ttl) headers.set("Authorization", "Bearer " + signAccessToken({ sub: viewer, role }, ttl));
        const res = await get(new Request("http://localhost/", { headers }), {
          params: Promise.resolve({ id }),
        });
        expect(res.status).toBe(status);
        if (status === 200) expect(res.headers.get("cache-control")).toContain("no-store");
        if (name === "avatar" && status === 200) {
          expect(download).toHaveBeenCalledWith(id === viewer ? "self.webp" : "employee.webp");
          expect(await res.text()).toBe("test-image");
        } else {
          expect(download).not.toHaveBeenCalled();
        }
        return res;
      }

      for (const role of ["admin", "hr", "recruiter", "none"] as const) {
        for (const signed of [true, false]) {
          it(`${role}, company sign-in = ${signed}`, async () => {
            await db.query(`UPDATE users SET role=$2,
              first_company_sign_in_at=CASE WHEN $3 THEN now() END WHERE id=$1`,
              [viewer, role, signed]);
            const allowed = signed || role === "admin" || role === "hr";
            const res = await check(allowed ? 200 : 404, employee, role);
            if (allowed && name === "profile") {
              expect(await res.json()).toMatchObject({
                avatar: `/api/admin/employees/${employee}/avatar?v=employee.webp`,
              });
            }
          });
        }
      }

      it("rejects a missing session", () => check(401, employee, "none", 0));
      it("rejects an expired admin session", () => check(401, employee, "admin", -60));
      it("rejects a malformed ID", () => check(400, "invalid"));
      it("rejects deleted viewers", async () => {
        await db.query("UPDATE users SET deleted_at=now(), role='admin' WHERE id=$1", [viewer]);
        await check(401, employee, "admin");
      });
      it("ignores stale admin claims and chapter head privileges", async () => {
        await db.query("INSERT INTO profile_chapters VALUES ($1,$2,'head')", [viewer, employee]);
        await check(404, employee, "admin");
      });
      for (const state of ["deleted", "never signed in", "missing"]) {
        it(`hides a ${state} target from admin`, async () => {
          await db.query("UPDATE users SET role='admin', first_company_sign_in_at=now() WHERE id=$1", [viewer]);
          if (state === "deleted") await db.query("UPDATE users SET deleted_at=now() WHERE id=$1", [employee]);
          if (state === "never signed in") await db.query("UPDATE users SET first_company_sign_in_at=NULL WHERE id=$1", [employee]);
          if (state === "missing") await db.query("DELETE FROM users WHERE id=$1", [employee]);
          await check(404, employee, "admin");
        });
      }
      it("keeps own Profile Settings avatar available before company sign-in", async () => {
        await check(name === "avatar" ? 200 : 404, viewer);
      });
      it("supports employees without a profile or avatar", async () => {
        await db.query("UPDATE users SET first_company_sign_in_at=now()");
        await db.query("DELETE FROM employee_profiles WHERE user_id=$1", [employee]);
        const res = await check(name === "avatar" ? 404 : 200);
        if (name === "profile") expect(await res.json()).toEqual({ chapterHead: false });
      });
    });
  }
});
