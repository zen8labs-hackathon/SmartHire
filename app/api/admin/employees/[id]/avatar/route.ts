import { z } from "zod";
import { requireUserForRequest } from "@/lib/admin/require-staff-request";
import { getPool } from "@/lib/db/config/client";
import { logApiError } from "@/lib/logger";
import { downloadObject } from "@/lib/storage/s3";

import { employeeViewerAccessSql } from "../viewer-access";

const cacheHeaders = { "Cache-Control": "private, no-store" };

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireUserForRequest(request);
  if (!auth.ok) return auth.response;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return new Response(null, { status: 400, headers: cacheHeaders });
  }

  try {
    const {
      rows: [profile],
    } = await getPool().query<{ avatar_key: string }>(
      `SELECT ep.avatar_key
       FROM employee_profiles ep
       JOIN users target ON target.id = ep.user_id
       JOIN users viewer ON viewer.id = $2 AND viewer.deleted_at IS NULL
       WHERE target.id = $1
         AND target.deleted_at IS NULL
         AND ep.avatar_key IS NOT NULL
         AND (
           target.id = viewer.id
           OR viewer.role IN ('admin','hr')
           OR (
             ep.employment_status <> 'left' AND ${employeeViewerAccessSql}
           )
         )`,
      [id, auth.userId],
    );

    if (!profile) {
      return new Response(null, { status: 404, headers: cacheHeaders });
    }

    const bytes = await downloadObject(profile.avatar_key);

    return new Response(new Uint8Array(bytes), {
      headers: {
        ...cacheHeaders,
        "Content-Type": "image/webp",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logApiError("Failed to load employee avatar", error);
    return new Response(null, { status: 500, headers: cacheHeaders });
  }
}
