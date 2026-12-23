import type { QueryExecutor } from "@/lib/db/config/client";
import {
  replaceMembershipsForUser,
  type ChapterMembership,
} from "@/lib/db/profile-chapters";
import type {
  EmployeeChange,
  EmployeeRecord,
  EmploymentStatus,
} from "@/lib/employee-records";

const SELECT = `
  SELECT u.id, u.email, u.role,
         u.first_company_sign_in_at IS NOT NULL AS "hasSignedIn",
         p.display_name AS "displayName",
         to_char(p.birth_date, 'YYYY-MM-DD') AS "birthDate",
         p.birth_year AS "birthYear",
         p.hometown, p.phone, p.about,
         p.avatar_key AS "avatarKey",
         p.job_title AS "jobTitle",
         to_char(p.joined_on, 'YYYY-MM-DD') AS "joinedOn",
         to_char(p.left_on, 'YYYY-MM-DD') AS "leftOn",
         p.employment_status AS status,
         p.updated_at::text AS "updatedAt",
         COALESCE((
           SELECT json_agg(json_build_object('id', c.id, 'name', c.name, 'role', pc.role) ORDER BY c.name)
           FROM profile_chapters pc JOIN chapters c ON c.id = pc.chapter_id
           WHERE pc.profile_id = u.id
         ), '[]') AS chapters
  FROM users u
  JOIN employee_profiles p ON p.user_id = u.id
  WHERE u.deleted_at IS NULL`;

export async function listEmployeeRecords(db: QueryExecutor) {
  const { rows } = await db.query<EmployeeRecord>(
    `${SELECT} ORDER BY COALESCE(p.display_name, u.email)`,
  );
  return rows;
}

export async function getEmployeeRecord(db: QueryExecutor, id: string) {
  const { rows } = await db.query<EmployeeRecord>(`${SELECT} AND u.id = $1`, [
    id,
  ]);
  return rows[0] ?? null;
}

/** Any account with this email, deleted ones included (ADM-21). */
export async function findUserIdByEmail(db: QueryExecutor, email: string) {
  const { rows } = await db.query<{ id: string; deleted: boolean }>(
    `SELECT id, deleted_at IS NOT NULL AS deleted FROM users
     WHERE lower(email) = lower($1)
     ORDER BY deleted_at NULLS FIRST LIMIT 1`,
    [email],
  );
  return rows[0] ?? null;
}

async function freeUsername(db: QueryExecutor, email: string) {
  const base = email
    .split("@")[0]
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .slice(0, 24)
    .padEnd(3, "_");
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? base : `${base}_${n}`;
    const { rows } = await db.query(
      `SELECT 1 FROM users WHERE username = $1`,
      [candidate],
    );
    if (rows.length === 0) return candidate;
  }
}

/** Creates the account (role `none`) and an empty HR record. */
export async function createEmployeeAccount(
  db: QueryExecutor,
  email: string,
) {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO users (email, username) VALUES ($1, $2) RETURNING id`,
    [email.toLowerCase(), await freeUsername(db, email)],
  );
  await ensureEmployeeProfile(db, rows[0].id);
  return rows[0].id;
}

export async function ensureEmployeeProfile(db: QueryExecutor, id: string) {
  await db.query(
    `INSERT INTO employee_profiles (user_id) VALUES ($1)
     ON CONFLICT (user_id) DO NOTHING`,
    [id],
  );
}

const COLUMNS = {
  displayName: "display_name",
  birthDate: "birth_date",
  birthYear: "birth_year",
  hometown: "hometown",
  phone: "phone",
  about: "about",
  jobTitle: "job_title",
  joinedOn: "joined_on",
  leftOn: "left_on",
  status: "employment_status",
} as const;

export type EmployeePatch = Partial<{
  displayName: string | null;
  birthDate: string | null;
  birthYear: number | null;
  hometown: string | null;
  phone: string | null;
  about: string | null;
  jobTitle: string | null;
  joinedOn: string | null;
  leftOn: string | null;
  status: EmploymentStatus;
  email: string;
  chapters: ChapterMembership[];
}>;

export async function logEmployeeChange(
  db: QueryExecutor,
  subjectId: string,
  editorId: string,
  field: string,
  oldValue: unknown,
  newValue: unknown,
) {
  const text = (v: unknown) => (v == null || v === "" ? null : String(v));
  if (text(oldValue) === text(newValue)) return;
  await db.query(
    `INSERT INTO employee_profile_changes
       (subject_id, editor_id, field, old_value, new_value)
     VALUES ($1, $2, $3, $4, $5)`,
    [subjectId, editorId, field, text(oldValue), text(newValue)],
  );
}

const chapterKey = (list: ChapterMembership[]) =>
  list
    .map((m) => `${m.chapterId}:${m.role}`)
    .sort()
    .join(",");

/**
 * Applies a patch and records history. Run inside a transaction. Returns
 * "conflict" when the record changed since `expectedUpdatedAt` (ADM-11).
 */
export async function updateEmployeeRecord(
  db: QueryExecutor,
  id: string,
  editorId: string,
  patch: EmployeePatch,
  expectedUpdatedAt?: string,
): Promise<"ok" | "conflict" | "not_found"> {
  await db.query(
    `SELECT 1 FROM employee_profiles WHERE user_id = $1 FOR UPDATE`,
    [id],
  );
  const current = await getEmployeeRecord(db, id);
  if (!current) return "not_found";
  if (expectedUpdatedAt && current.updatedAt !== expectedUpdatedAt) {
    return "conflict";
  }

  const sets: string[] = ["updated_at = now()"];
  const values: unknown[] = [id];
  for (const [key, column] of Object.entries(COLUMNS)) {
    const field = key as keyof typeof COLUMNS;
    const next = patch[field];
    if (next === undefined) continue;
    values.push(next);
    sets.push(`${column} = $${values.length}`);
    await logEmployeeChange(db, id, editorId, field, current[field], next);
  }

  if (patch.email !== undefined && patch.email !== current.email) {
    await db.query(`UPDATE users SET email = $2 WHERE id = $1`, [
      id,
      patch.email.toLowerCase(),
    ]);
    await logEmployeeChange(
      db, id, editorId, "email", current.email, patch.email.toLowerCase(),
    );
  }

  if (patch.chapters !== undefined) {
    const before = current.chapters.map((c) => ({
      chapterId: c.id,
      role: c.role,
    }));
    if (chapterKey(before) !== chapterKey(patch.chapters)) {
      await replaceMembershipsForUser(db, id, patch.chapters);
      const after = await getEmployeeRecord(db, id);
      const names = (r: EmployeeRecord | null) =>
        r?.chapters
          .map((c) => (c.role === "head" ? `${c.name} (Lead)` : c.name))
          .join(", ");
      await logEmployeeChange(
        db, id, editorId, "chapters", names(current), names(after),
      );
    }
  }

  await db.query(
    `UPDATE employee_profiles SET ${sets.join(", ")} WHERE user_id = $1`,
    values,
  );
  return "ok";
}

export async function listEmployeeChanges(db: QueryExecutor, id: string) {
  const { rows } = await db.query<EmployeeChange>(
    `SELECT h.id, COALESCE(ep.display_name, e.email) AS editor, h.field,
            h.old_value AS "oldValue", h.new_value AS "newValue",
            h.changed_at::text AS "changedAt"
     FROM employee_profile_changes h
     LEFT JOIN users e ON e.id = h.editor_id
     LEFT JOIN employee_profiles ep ON ep.user_id = h.editor_id
     WHERE h.subject_id = $1
     ORDER BY h.changed_at DESC, h.id DESC
     LIMIT 200`,
    [id],
  );
  return rows;
}
