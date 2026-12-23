import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getMyAccountIdentity, getMyProfileDetails, updateMyDisplayName, updateMyEmployeeProfile } from "@/app/account/actions";
import { signAccessToken } from "@/lib/auth/jwt";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/session";
import { getPool } from "@/lib/db/config/client";
import { getEmployeeDetails, getEmployeeSlide } from "@/lib/db/employee-details";
import EmployeeDetailsPage from "@/app/employees/details/page";
import { GET as developmentAvatar } from "../sample/[id]/route";
import { hasDevelopmentProfiles } from "@/lib/db/employee-samples";
import { GET as viewProfile, PATCH as patchProfile } from "./route";

vi.mock("@/app/employees/details/slide-deck", () => ({ SlideDeck: () => null }));
const { jar, localFile } = vi.hoisted(() => ({
  localFile: vi.fn(),
  jar: new Map<string, { value: string }>(),
}));
vi.mock("node:fs/promises", async importOriginal => {
  const original = await importOriginal<typeof import("node:fs/promises")>();
  return {
    ...original,
    readFile: (file: string, encoding: BufferEncoding) => {
      const path = String(file).replaceAll("\\", "/");
      return path.includes("/.employee-samples/")
        ? localFile(path.split("/").at(-1))
        : original.readFile(file, encoding);
    },
  };
});
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("@/lib/logger", () => ({ logApiError: vi.fn() }));

const url = process.env.EMPLOYEES_TEST_DATABASE_URL;
if (!url) throw new Error("Set EMPLOYEES_TEST_DATABASE_URL to a test database.");
const schema = "details_test_" + randomUUID().replaceAll("-", "");
const connection = new URL(url);
connection.searchParams.set("options", "-c search_path=" + schema);
const ids = { owner: randomUUID(), hr: randomUUID(), admin: randomUUID(),
  employee: randomUUID(), head: randomUUID(), recruiter: randomUUID() };
type Actor = keyof typeof ids;
const empty = { birthDate: "", hometown: "", phone: "", about: "" };
const fields = { birthDate: "1996-02-29", hometown: "Đà Nẵng", phone: "+84 901 234 567", about: "Hello\nWorld" };
const owner = ids.owner;
let created = false;

function signIn(actor: Actor, ttl = 60) {
  const role = actor === "head" ? "recruiter" : actor === "owner" || actor === "employee" ? "none" : actor;
  jar.set(ACCESS_TOKEN_COOKIE, { value: signAccessToken({ sub: ids[actor], role }, ttl) });
}

async function saveMyProfile(values = fields) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  form.set("userId", owner);
  expect(await updateMyEmployeeProfile(form)).toHaveProperty("message");
}

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", connection.href);
  vi.stubEnv("AUTH_JWT_SECRET", "isolated-details-integration-test");
  const db = getPool();
  await db.query(`CREATE SCHEMA ${schema}`);
  created = true;
  expect((await db.query("SELECT current_schema() AS name")).rows[0].name).toBe(schema);
  await db.query(`
    CREATE TABLE users (id uuid PRIMARY KEY, role text, username text, email text,
      created_at timestamptz DEFAULT now(), deleted_at timestamptz);
    CREATE TABLE profile_chapters (profile_id uuid, chapter_id text, role text);
    CREATE TABLE chapters (id text, name text);
  `);
  const old = await readFile("migrations/1797484307285_employee-profiles.sql", "utf8");
  await db.query(old.split("-- Down Migration")[0]);
  const migration = await readFile("migrations/1797900000000_employee-details.sql", "utf8");
  const [up, down] = migration.split("-- Down Migration");
  await db.query("INSERT INTO users(id) VALUES ($1)", [owner]);
  await db.query(`INSERT INTO employee_profiles VALUES
    ($1,'intern','2000-01-01','Old bio','0901234567','old.webp',now())`, [owner]);
  const original = (await db.query("SELECT * FROM employee_profiles")).rows;
  await db.query(up);
  expect((await db.query("SELECT * FROM employee_profiles")).rows).toEqual([
    { ...original[0], full_name: null, profile_photo_key: null },
  ]);
  await db.query(down);
  expect((await db.query("SELECT * FROM employee_profiles")).rows).toEqual(original);
  await db.query(up);
  const displayNameMigration = await readFile("migrations/1797900000001_employee-display-name.sql", "utf8");
  const [addName, dropName] = displayNameMigration.split("-- Down Migration");
  const beforeName = (await db.query("SELECT * FROM employee_profiles")).rows;
  await db.query(addName);
  expect((await db.query("SELECT * FROM employee_profiles")).rows).toEqual([
    { ...beforeName[0], display_name: null },
  ]);
  await db.query(dropName);
  expect((await db.query("SELECT * FROM employee_profiles")).rows).toEqual(beforeName);
  await db.query(addName);
  const hrMigration = await readFile("migrations/1797900000002_employee-hr-records.sql", "utf8");
  await db.query(hrMigration.split("-- Down Migration")[0]);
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
  await db.query("TRUNCATE users, employee_profiles, profile_chapters");
  await db.query(`INSERT INTO users(id, username, email, role, first_company_sign_in_at)
    SELECT id, name, name || '@example.test', role, now()
    FROM unnest($1::uuid[], $2::text[], $3::text[]) AS u(id,name,role)`,
    [Object.values(ids), Object.keys(ids), ["none", "hr", "admin", "none", "recruiter", "recruiter"]]);
  await db.query("INSERT INTO profile_chapters VALUES ($1,'be','head'),($2,'be','member')", [ids.head, owner]);
  await db.query("INSERT INTO employee_profiles(user_id,avatar_key) VALUES ($1,'legacy.webp')", [owner]);
  // All other actors need active profiles so they can view the directory.
  await db.query("INSERT INTO employee_profiles(user_id) SELECT id FROM users WHERE id <> $1", [owner]);
  signIn("owner");
});

for (const actor of Object.keys(ids) as Actor[]) {
  it(actor + " reads only Profile Settings data and can only change their own profile", async () => {
    await getPool().query("UPDATE employee_profiles SET full_name='Old', profile_photo_key='private.jpg'");
    await saveMyProfile();
    signIn(actor);
    const expected = {
      id: owner, username: "owner", email: "owner@example.test", fields,
      avatar: "/api/admin/employees/" + owner + "/avatar?v=legacy.webp",
    };
    expect(await getEmployeeDetails(owner, ids[actor])).toStrictEqual(expected);
    const view = await viewProfile(new Request("http://localhost/"), { params: Promise.resolve({ id: owner }) });
    const json = await view.json();
    // HR/Admin/self see the full birth date; other active employees only see the birth year.
    const isHrOrAdmin = actor === "hr" || actor === "admin";
    if (isHrOrAdmin || actor === "owner") {
      expect(json).toMatchObject({ ...fields, avatar: expected.avatar });
    } else {
      expect(json).toMatchObject({
        birthYear: 1996, hometown: fields.hometown, phone: fields.phone, about: fields.about,
        avatar: expected.avatar,
      });
      expect(json).not.toHaveProperty("birthDate");
    }
    await saveMyProfile(empty);
    expect(await getMyProfileDetails()).toMatchObject({ employeeProfile: { phone: null, birthDate: null, about: null } });
    expect((await getEmployeeDetails(owner, ids[actor]))?.fields).toEqual(actor === "owner" ? empty : fields);
    expect((await getPool().query("SELECT * FROM employee_profiles WHERE user_id=$1", [owner])).rows[0])
      .toMatchObject({ employment_status: "working", avatar_key: "legacy.webp", full_name: "Old", profile_photo_key: "private.jpg" });
  });
}

it("denies expired profile changes and invalid slide IDs", async () => {
  signIn("owner", -60);
  expect(await updateMyEmployeeProfile(new FormData())).toHaveProperty("error");
  expect(await getEmployeeDetails("invalid", owner)).toBeNull();
  expect((await getEmployeeDetails(owner, owner))?.fields).toEqual(empty);
});

describe("automatic development deck", () => {
  const originalMode = process.env.NODE_ENV;
  const people = ["One", "Two"].map(username => ({
    id: randomUUID(), username, email: "", fields: empty,
  }));
  const open = (params: Record<string, string> = {}) =>
    EmployeeDetailsPage({ searchParams: Promise.resolve(params) });
  const portrait = (id: string = people[0].id) =>
    developmentAvatar(new Request("http://localhost/"), { params: Promise.resolve({ id }) });

  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    localFile.mockImplementation(async name => {
      if (name === "index.json") return JSON.stringify(people);
      if (name === people[0].id) return Buffer.from([0x89, 0x50]);
      throw new Error("Image missing");
    });
  });
  afterEach(() => { vi.stubEnv("NODE_ENV", originalMode); });

  it.each(Object.keys(ids) as Actor[])("allows %s to open the deck and portraits without changing data", async actor => {
    signIn(actor);
    const snapshot = async () => (await getPool().query(`
      SELECT (SELECT jsonb_agg(u ORDER BY id) FROM users u) AS users,
             (SELECT jsonb_agg(ep ORDER BY user_id) FROM employee_profiles ep) AS profiles,
             (SELECT jsonb_agg(pc ORDER BY profile_id) FROM profile_chapters pc) AS chapters`)).rows;
    const before = await snapshot();
    const { props } = await open();
    expect(props.person).toMatchObject(people[0]);
    expect(props.position).toEqual({ index: 1, count: 2, next: "/employees/details?id=" + people[1].id });
    expect(props).not.toHaveProperty("sample");
    expect((await open({ id: people[1].id })).props.person.id).toBe(people[1].id);
    const image = await portrait();
    expect(image.status).toBe(200);
    expect(image.headers.get("Content-Type")).toBe("image/png");
    expect(image.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await snapshot()).toEqual(before);
  });

  it("supports an active account without a company sign-in or a directory entry", async () => {
    await getPool().query("UPDATE users SET first_company_sign_in_at = NULL");
    expect(await hasDevelopmentProfiles()).toBe(true);
    expect((await open()).props.position.count).toBe(2);
    expect((await portrait()).status).toBe(200);
  });

  it.each(["signed out", "expired", "deleted"])("blocks %s sessions before reading any local data", async state => {
    if (state === "signed out") jar.clear();
    if (state === "expired") signIn("owner", -60);
    if (state === "deleted") await getPool().query("UPDATE users SET deleted_at=now() WHERE id=$1", [owner]);
    await expect(open()).rejects.toThrow("NEXT_REDIRECT");
    expect((await portrait()).status).toBe(401);
    expect(localFile).not.toHaveBeenCalled();
  });

  it("keeps filters and existing real profile links scoped to the database", async () => {
    await getPool().query("INSERT INTO chapters VALUES ('be','Backend')");
    expect((await open({ chapter: "be" })).props.position.count).toBe(2);
    expect((await open({ chapter: "" })).props.person.id).toBe(owner);
    expect((await open({ role: "HR" })).props.person.id).toBe(ids.hr);
    expect(localFile).not.toHaveBeenCalled();
    expect((await open({ id: owner })).props.person.id).toBe(owner);
  });

  it.each(["production", "test"] as const)("never reads local files in %s, even via the old query", async mode => {
    vi.stubEnv("NODE_ENV", mode);
    expect((await open()).props.position.count).toBe(6);
    expect((await open({ sample: "1" })).props.position.count).toBe(6);
    expect(await hasDevelopmentProfiles()).toBe(false);
    expect((await portrait()).status).toBe(404);
    expect(localFile).not.toHaveBeenCalled();
  });

  it.each(["missing", "invalid", "[]", "[{}]"])("uses the database for a %s local index", async value => {
    if (value === "missing") localFile.mockRejectedValue(new Error("Missing index"));
    else localFile.mockResolvedValue(value);
    expect((await open()).props.position.count).toBe(6);
    expect(await hasDevelopmentProfiles()).toBe(false);
    expect((await portrait()).status).toBe(404);
  });

  it("rejects invalid or unlisted images and tolerates missing portraits", async () => {
    expect((await portrait("../index.json")).status).toBe(404);
    expect(localFile).not.toHaveBeenCalled();
    expect((await portrait(owner)).status).toBe(404);
    expect(localFile).not.toHaveBeenCalledWith(owner);
    expect((await portrait(people[1].id)).status).toBe(404);
    expect((await open({ id: people[1].id })).props.person.id).toBe(people[1].id);
  });
});

const all = { chapter: "", role: "" };

it.each(["Tuan Dat Nguyen", "Đạt Nguyễn (Đạt) 🎉", "A", "🤗", "a".repeat(250), "A  B & C / O'Neil"])(
  "saves display name %s independently from login identity and personal fields", async name => {
    const db = getPool();
    const before = (await db.query("SELECT * FROM users WHERE id=$1", [owner])).rows;
    await saveMyProfile();
    expect(await updateMyDisplayName(" " + name + " ")).toEqual({ displayName: name });
    expect((await db.query("SELECT * FROM users WHERE id=$1", [owner])).rows).toEqual(before);
    expect(await getMyProfileDetails()).toMatchObject({ username: "owner", displayName: name });
    expect(await getMyAccountIdentity()).toMatchObject({ displayName: name, avatar: expect.stringContaining("legacy.webp") });
    const slide = await getEmployeeSlide(ids.hr, all, owner);
    expect(slide?.person).toMatchObject({ username: name, fields });
    expect(slide?.slides.find(s => s.id === owner)?.username).toBe(name);
    expect((await db.query("SELECT * FROM employee_profiles WHERE user_id=$1", [owner])).rows[0])
      .toMatchObject({ employment_type: "intern", avatar_key: "legacy.webp", full_name: null });
  },
);

it("allows duplicate names, creates a missing profile and clears only the owner's label", async () => {
  const displayName = "An";
  await updateMyDisplayName(displayName);
  signIn("employee");
  expect(await updateMyDisplayName(displayName)).toEqual({ displayName });
  expect((await getMyProfileDetails())?.displayName).toBe(displayName);
  expect(await updateMyDisplayName("   ")).toEqual({ displayName: "employee" });
  expect((await getMyProfileDetails())?.displayName).toBe("employee");
  expect((await getEmployeeDetails(owner, ids.employee))?.username).toBe(displayName);
});

it("does not update a display name with an expired session", async () => {
  signIn("owner", -60);
  expect(await updateMyDisplayName("Changed")).toHaveProperty("error");
  signIn("owner");
  expect((await getMyProfileDetails())?.displayName).toBe("owner");
});

it("orders slides like Employees and stops at the first and last records", async () => {
  const first = await getEmployeeSlide(owner, all);
  expect(first?.person.id).toBe(ids.admin);
  expect(first?.position).toEqual({ index: 1, count: 6, previous: undefined, next: "/employees/details?id=" + ids.employee });
  const last = await getEmployeeSlide(owner, all, ids.recruiter);
  expect(last?.position).toEqual({ index: 6, count: 6, previous: "/employees/details?id=" + owner, next: undefined });
});

it("lists only navigation data in directory order and links to the right profile", async () => {
  await saveMyProfile();
  const deck = await getEmployeeSlide(ids.hr, all, owner);
  expect(deck?.slides.map(item => item.username)).toEqual(["admin", "employee", "head", "hr", "owner", "recruiter"]);
  expect(deck?.slides[4]).toEqual({
    id: owner, username: "owner", avatar: `/api/admin/employees/${owner}/avatar?v=legacy.webp`,
    href: "/employees/details?id=" + owner,
  });
  expect(deck?.person.fields).toEqual(fields);
  expect(deck?.position.index).toBe(5);
});

it("combines both filters and preserves them on adjacent slides", async () => {
  await getPool().query("INSERT INTO chapters VALUES ('be','Backend')");
  const filters = { chapter: "be", role: "Employees" };
  const slide = await getEmployeeSlide(owner, filters);
  expect(slide?.person.id).toBe(owner);
  expect(slide?.slides.map(item => item.href)).toEqual([
    "/employees/details?chapter=be&role=Employees&id=" + owner,
  ]);
  expect(slide?.position).toEqual({ index: 1, count: 1, previous: undefined, next: undefined });
  expect(await getEmployeeSlide(owner, filters, ids.head)).toBeNull();
  const two = await getEmployeeSlide(owner, { ...all, chapter: "be" });
  expect(two?.position.next).toBe("/employees/details?chapter=be&id=" + owner);
});

it("prevents selection outside the viewer's scope even by a direct URL", async () => {
  await getPool().query("UPDATE users SET first_company_sign_in_at=NULL WHERE id IN ($1, $2)", [owner, ids.hr]);
  await getPool().query("UPDATE users SET deleted_at=now() WHERE id=$1", [ids.admin]);
  expect(await getEmployeeSlide(owner, all)).toBeNull();
  expect(await getEmployeeSlide(ids.hr, all, ids.admin)).toBeNull();
  expect(await getEmployeeSlide(ids.hr, all, owner)).toBeNull();
  expect((await getEmployeeSlide(ids.hr, all))?.position.count).toBe(3);
  expect((await getEmployeeSlide(ids.hr, all))?.slides.map(item => item.id)).toEqual([ids.employee, ids.head, ids.recruiter]);
});

for (const [role, count] of [["Admin", 1], ["HR", 1], ["Recruiter", 2], ["Employees", 2]] as const) {
  it("filters " + role + " slides", async () => {
    expect((await getEmployeeSlide(owner, { ...all, role }))?.position.count).toBe(count);
  });
}

function patch(id: string, body: Record<string, unknown>) {
  return patchProfile(
    new Request("http://localhost/", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id }) },
  );
}

describe("PATCH /api/admin/employees/[id]", () => {
  it("returns 401 when not signed in", async () => {
    jar.clear();
    expect((await patch(owner, { phone: "+84 900 000 001" })).status).toBe(401);
  });

  it("returns 403 when an employee tries to edit another employee's profile", async () => {
    signIn("employee");
    expect((await patch(owner, { phone: "+84 900 000 002" })).status).toBe(403);
  });

  it("returns 403 when HR tries to set the about/introduction field", async () => {
    signIn("hr");
    expect((await patch(owner, { about: "HR-written bio" })).status).toBe(403);
  });

  it("returns 403 when an employee tries to set their own job title", async () => {
    signIn("owner");
    expect((await patch(owner, { jobTitle: "Self-assigned title" })).status).toBe(403);
  });

  it("returns 400 for an invalid province in hometown", async () => {
    signIn("owner");
    expect((await patch(owner, { hometown: "Invalid Province" })).status).toBe(400);
  });

  it("allows an employee to edit their own profile fields", async () => {
    signIn("owner");
    const res = await patch(owner, {
      displayName: "New Name",
      birthDate: "1996-02-29",
      hometown: "Đà Nẵng",
      phone: "+84 901 234 567",
      about: "My introduction",
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const row = (await getPool().query("SELECT * FROM employee_profiles WHERE user_id=$1", [owner])).rows[0];
    expect(row).toMatchObject({
      display_name: "New Name",
      hometown: "Đà Nẵng",
      phone: "+84 901 234 567",
      about: "My introduction",
    });
    const changes = (await getPool().query(
      "SELECT field, new_value FROM employee_profile_changes WHERE subject_id=$1 ORDER BY id", [owner],
    )).rows;
    expect(changes.map((c) => (c as { field: string }).field).sort()).toEqual(
      ["about", "birthDate", "displayName", "hometown", "phone"].sort(),
    );
  });

  it("allows HR to edit another employee's profile except the about field", async () => {
    signIn("hr");
    const res = await patch(owner, {
      displayName: "HR Updated Name",
      hometown: "Hà Nội",
      phone: "+84 900 111 222",
      jobTitle: "Software Engineer",
    });
    expect(res.status).toBe(200);
    const row = (await getPool().query("SELECT * FROM employee_profiles WHERE user_id=$1", [owner])).rows[0];
    expect(row).toMatchObject({
      display_name: "HR Updated Name",
      hometown: "Hà Nội",
      job_title: "Software Engineer",
    });
  });

  it("allows Admin to edit all fields including about", async () => {
    signIn("admin");
    const res = await patch(owner, {
      about: "Admin-set bio",
      jobTitle: "Principal Engineer",
    });
    expect(res.status).toBe(200);
    const row = (await getPool().query("SELECT * FROM employee_profiles WHERE user_id=$1", [owner])).rows[0];
    expect(row).toMatchObject({ about: "Admin-set bio", job_title: "Principal Engineer" });
  });

  it("returns 404 when patching a non-existent employee", async () => {
    signIn("hr");
    const { randomUUID } = await import("node:crypto");
    expect((await patch(randomUUID(), { phone: "+84 900 000 003" })).status).toBe(404);
  });

  it("clears a field when sent as an empty string", async () => {
    signIn("owner");
    await patch(owner, { phone: "+84 901 234 567" });
    const res = await patch(owner, { phone: "" });
    expect(res.status).toBe(200);
    const row = (await getPool().query("SELECT phone FROM employee_profiles WHERE user_id=$1", [owner])).rows[0];
    expect(row.phone).toBeNull();
  });
});
