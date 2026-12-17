import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { getRequestAuth } from "@/lib/admin/request-auth";
import { listChapters } from "@/lib/db/chapters";
import { getPool } from "@/lib/db/config/client";

import { EmployeesDirectory } from "./employees-directory";
import type { Employee } from "./employee-types";

export const metadata: Metadata = { title: "Employees | Smart Hire" };

type DirectoryRow = Pick<Employee, "id" | "username" | "email" | "role" | "addedDate"> & {
  chapterId: string | null;
  chapterName: string | null;
  employmentType: NonNullable<Employee["employmentType"]> | null;
};

export default async function EmployeesPage() {
  const { user } = await getRequestAuth();
  if (!user) redirect("/login?next=/admin/employees");

  const db = getPool();
  const [{ rows }, chapters] = await Promise.all([
    db.query<DirectoryRow>(`
      SELECT
        u.id, u.username, u.email,
        CASE u.role
          WHEN 'admin' THEN 'Admin'
          WHEN 'hr' THEN 'HR'
          WHEN 'recruiter' THEN 'Recruiter'
          WHEN 'none' THEN 'Employees'
        END AS role,
        to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS "addedDate",
        c.id AS "chapterId",
        c.name AS "chapterName",
        CASE ep.employment_type
          WHEN 'full_time' THEN 'Full-time'
          WHEN 'intern' THEN 'Intern'
        END AS "employmentType"
      FROM users u
      LEFT JOIN employee_profiles ep ON ep.user_id = u.id
      LEFT JOIN profile_chapters pc ON pc.profile_id = u.id
      LEFT JOIN chapters c ON c.id = pc.chapter_id
      WHERE u.first_company_sign_in_at IS NOT NULL
        AND u.deleted_at IS NULL
      ORDER BY u.username, u.id
    `),
    listChapters(db),
  ]);

  const employees: Employee[] = rows.map(
    ({ chapterId, chapterName, employmentType, ...employee }) => ({
      ...employee,
      chapter:
        chapterId && chapterName
          ? { id: chapterId, name: chapterName }
          : undefined,
      employmentType: employmentType ?? undefined,
    }),
  );

  return (
    <EmployeesDirectory
      data={{ employees, chapters: chapters.map(({ id, name }) => ({ id, name })) }}
    />
  );
}
