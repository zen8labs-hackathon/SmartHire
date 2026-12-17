import { z } from "zod";

import { requireUserForRequest } from "@/lib/admin/require-staff-request";
import { getPool } from "@/lib/db/config/client";
import { createSignedDownloadUrl } from "@/lib/storage/s3";

type ProfileRow = {
  birth_date: string | null;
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
       AND u.first_company_sign_in_at IS NOT NULL
       AND EXISTS (
         SELECT 1
         FROM users viewer
         WHERE viewer.id = $2
           AND viewer.deleted_at IS NULL
           AND viewer.first_company_sign_in_at IS NOT NULL
      )`,
    [id, auth.userId],
  );

  if (!profile) {
    return Response.json({ error: "Profile unavailable" }, { status: 404 });
  }

  const avatar = profile.avatar_key
    ? await createSignedDownloadUrl(profile.avatar_key)
    : undefined;

  return Response.json(
    {
      birthDate: profile.birth_date ?? undefined,
      about: profile.about ?? undefined,
      phone: profile.phone ?? undefined,
      chapterHead: profile.chapter_head,
      avatar,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
