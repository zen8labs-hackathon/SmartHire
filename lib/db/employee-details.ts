import { z } from "zod";
import { employeeViewerAccessSql } from "@/app/api/admin/employees/[id]/viewer-access";
import { employeeAvatarUrl } from "@/lib/employee-avatar";
import { employeeSlidesUrl, type SlideFilters, type SlidePosition, type EmployeeDetails } from "@/lib/employee-details";
import { getPool } from "./config/client";

type DetailsRow = {
  id: string;
  username: string;
  email: string;
  birth_year: string | null;
  hometown: string | null;
  phone: string | null;
  about: string | null;
  avatar_key: string | null;
  chapter: string | null;
};

export async function getEmployeeDetails(id: string, viewerId: string): Promise<EmployeeDetails | null> {
  if (!z.uuid().safeParse(id).success) return null;
  const { rows: [row] } = await getPool().query<DetailsRow>(
    `SELECT target.id, coalesce(ep.display_name, target.username) AS username, target.email,
            coalesce(extract(year FROM ep.birth_date)::int, ep.birth_year)::text AS birth_year,
            ep.hometown, ep.phone, ep.about, ep.avatar_key,
            (SELECT string_agg(c.name, ', ' ORDER BY c.name)
               FROM profile_chapters pc JOIN chapters c ON c.id = pc.chapter_id
               WHERE pc.profile_id = target.id) AS chapter
     FROM users target
     JOIN users viewer ON viewer.id = $2 AND viewer.deleted_at IS NULL
     JOIN employee_profiles ep ON ep.user_id = target.id AND ep.employment_status <> 'left'
     WHERE target.id = $1 AND target.deleted_at IS NULL AND ${employeeViewerAccessSql}`,
    [id, viewerId],
  );
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    chapter: row.chapter ?? undefined,
    avatar: employeeAvatarUrl(row.id, row.avatar_key),
    fields: {
      birthYear: row.birth_year ?? "",
      hometown: row.hometown ?? "",
      phone: row.phone ?? "",
      about: row.about ?? "",
    },
  };
}

// Keep personal fields and portrait keys out of the slide list.
export async function getEmployeeSlide(
  viewerId: string,
  filters: SlideFilters,
  id?: string,
) {
  const { rows } = await getPool().query<{ id: string; username: string; avatar_key: string | null }>(
    `SELECT u.id, coalesce(ep.display_name, u.username) AS username, ep.avatar_key FROM users u
     JOIN users viewer ON viewer.id = $1 AND viewer.deleted_at IS NULL
     JOIN employee_profiles ep ON ep.user_id = u.id AND ep.employment_status <> 'left'
     WHERE u.deleted_at IS NULL
       AND ${employeeViewerAccessSql}
       AND ($2 = '' OR EXISTS (
         SELECT 1 FROM profile_chapters pc JOIN chapters c ON c.id = pc.chapter_id
         WHERE pc.profile_id = u.id AND c.id::text = $2
       ))
       AND ($3 = '' OR u.role::text = CASE $3 WHEN 'HR' THEN 'hr' WHEN 'Admin' THEN 'admin'
         WHEN 'Recruiter' THEN 'recruiter' WHEN 'Employees' THEN 'none' END)
     ORDER BY u.username, u.id`,
    [viewerId, filters.chapter, filters.role],
  );
  const index = id === undefined ? 0 : rows.findIndex(row => row.id === id);
  if (!rows[index]) return null;
  const person = await getEmployeeDetails(rows[index].id, viewerId);
  if (!person) return null;
  const slides = rows.map(row => ({
    id: row.id,
    username: row.username,
    avatar: employeeAvatarUrl(row.id, row.avatar_key),
    href: employeeSlidesUrl(filters, row.id),
  }));
  const position: SlidePosition = {
    index: index + 1,
    count: rows.length,
    previous: slides[index - 1]?.href,
    next: slides[index + 1]?.href,
  };
  return { person, position, slides };
}
