import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUserForRequest } from "@/lib/admin/require-staff-request";
import { getPool, withTransaction } from "@/lib/db/config/client";
import {
  updateEmployeeRecord,
  type EmployeePatch,
} from "@/lib/db/employee-records";
import { employeeAvatarUrl } from "@/lib/employee-avatar";
import { employeeViewerAccessSql } from "./viewer-access";
import { PROVINCES } from "@/lib/provinces";

type ProfileRow = {
  birth_date: string | null;
  birth_year: number | null;
  hometown: string | null;
  about: string | null;
  phone: string | null;
  avatar_key: string | null;
  chapter_head: boolean;
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireUserForRequest(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return Response.json({ error: "Invalid employee ID" }, { status: 400 });
  }

  const { rows: [profile] } = await getPool().query<ProfileRow>(
    `SELECT
       to_char(ep.birth_date, 'YYYY-MM-DD') AS birth_date,
       COALESCE(EXTRACT(YEAR FROM ep.birth_date)::int, ep.birth_year) AS birth_year,
       ep.hometown,
       ep.about,
       ep.phone,
       ep.avatar_key,
       EXISTS (
         SELECT 1
         FROM profile_chapters pc
         WHERE pc.profile_id = u.id AND pc.role = 'head'
       ) AS chapter_head
     FROM users u
     LEFT JOIN employee_profiles ep ON ep.user_id = u.id
     WHERE u.id = $1
       AND u.deleted_at IS NULL
       AND EXISTS (
         SELECT 1
         FROM users viewer
         WHERE viewer.id = $2
           AND viewer.deleted_at IS NULL
           AND ${employeeViewerAccessSql}
      )`,
    [id, auth.userId],
  );

  if (!profile) {
    return Response.json({ error: "Profile unavailable" }, { status: 404 });
  }

  // HR/Admin and self see the full birth date; other employees only see the year.
  const showFullDate = auth.access.isHr || id === auth.userId;

  return Response.json(
    {
      birthDate: showFullDate ? (profile.birth_date ?? undefined) : undefined,
      birthYear: !showFullDate ? (profile.birth_year ?? undefined) : undefined,
      hometown: profile.hometown ?? undefined,
      about: profile.about ?? undefined,
      phone: profile.phone ?? undefined,
      chapterHead: profile.chapter_head,
      avatar: employeeAvatarUrl(id, profile.avatar_key),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

const patchSchema = z.object({
  displayName: z.string().min(1).max(100).optional(),
  birthDate: z.union([z.literal(""), z.iso.date()]).optional(),
  hometown: z.union([
    z.literal(""),
    z.string().refine((v) => (PROVINCES as readonly string[]).includes(v), "Invalid province"),
  ]).optional(),
  phone: z.union([
    z.literal(""),
    z.string().regex(/^\+?[\d\s\-()+]{7,20}$/, "Invalid phone number"),
  ]).optional(),
  about: z.union([z.literal(""), z.string().max(500)]).optional(),
  jobTitle: z.union([z.literal(""), z.string().max(100)]).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireUserForRequest(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return Response.json({ error: "Invalid employee ID" }, { status: 400 });
  }

  const isSelf = id === auth.userId;
  if (!isSelf && !auth.access.isHr) {
    return Response.json({ error: "Not authorized to edit this profile" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid data" },
      { status: 400 },
    );
  }

  const data = parsed.data;

  // HR cannot set the about/introduction field — only the employee themselves or Admin can.
  if (data.about !== undefined && !isSelf && !auth.access.isAdmin) {
    return Response.json(
      { error: "HR cannot edit the introduction field" },
      { status: 403 },
    );
  }

  // jobTitle can only be set by HR/Admin, not by the employee for their own record.
  if (data.jobTitle !== undefined && isSelf && !auth.access.isHr) {
    return Response.json(
      { error: "Cannot set job title on your own profile" },
      { status: 403 },
    );
  }

  const patch: EmployeePatch = {};
  if (data.displayName !== undefined) patch.displayName = data.displayName || null;
  if (data.birthDate !== undefined) patch.birthDate = data.birthDate || null;
  if (data.hometown !== undefined) patch.hometown = data.hometown || null;
  if (data.phone !== undefined) patch.phone = data.phone || null;
  if (data.about !== undefined) patch.about = data.about || null;
  if (data.jobTitle !== undefined) patch.jobTitle = data.jobTitle || null;

  const result = await withTransaction((tx) =>
    updateEmployeeRecord(tx, id, auth.userId, patch),
  );

  if (result === "not_found") {
    return Response.json({ error: "Employee not found" }, { status: 404 });
  }

  revalidatePath("/admin/employees");
  revalidatePath("/employees/details");

  return Response.json({ ok: true });
}
