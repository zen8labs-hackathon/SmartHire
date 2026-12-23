"use server";

import { z } from "zod";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { getPool, withTransaction } from "@/lib/db/config/client";
import { logEmployeeChange } from "@/lib/db/employee-records";
import { PROVINCES } from "@/lib/provinces";

const requiredProfileSchema = z.object({
  displayName: z.string().trim().min(1, "Nhập họ tên.").max(100),
  birthDate: z.iso.date({ error: "Nhập ngày sinh hợp lệ." }),
  phone: z
    .string()
    .trim()
    .min(1, "Nhập số điện thoại.")
    .max(32)
    .refine(
      (v) => /^\+?[\d ()-]+$/.test(v) && /\d/.test(v),
      "Số điện thoại không hợp lệ.",
    ),
  hometown: z
    .string()
    .refine((v) => (PROVINCES as readonly string[]).includes(v), "Chọn quê quán."),
});

export type RequiredProfileResult =
  | { error: string }
  | { ok: true };

export async function updateRequiredProfile(
  formData: FormData,
): Promise<RequiredProfileResult> {
  const { user } = await getRequestAuth();
  if (!user) return { error: "Chưa đăng nhập." };

  const parsed = requiredProfileSchema.safeParse({
    displayName: formData.get("displayName"),
    birthDate: formData.get("birthDate"),
    phone: formData.get("phone"),
    hometown: formData.get("hometown"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Thông tin không hợp lệ." };
  }

  const { displayName, birthDate, phone, hometown } = parsed.data;

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());

  if (birthDate > today || birthDate.startsWith("0000")) {
    return { error: "Ngày sinh phải trước hoặc bằng hôm nay." };
  }

  const birthYear = parseInt(birthDate.slice(0, 4), 10);
  const currentYear = new Date().getFullYear();
  if (currentYear - birthYear < 16 || currentYear - birthYear > 80) {
    return { error: "Tuổi phải từ 16 đến 80." };
  }

  await withTransaction(async (db) => {
    const {
      rows: [before],
    } = await db.query<{
      displayName: string | null;
      birthDate: string | null;
      phone: string | null;
      hometown: string | null;
    }>(
      `SELECT display_name AS "displayName",
              to_char(birth_date, 'YYYY-MM-DD') AS "birthDate",
              phone, hometown
       FROM employee_profiles
       WHERE user_id = $1 FOR UPDATE`,
      [user.id],
    );

    const {
      rows: [after],
    } = await db.query<{
      displayName: string;
      birthDate: string;
      phone: string;
      hometown: string;
    }>(
      `INSERT INTO employee_profiles (user_id, display_name, birth_date, birth_year, phone, hometown)
       VALUES ($1, $2, $3::date, extract(year FROM $3::date)::int, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         birth_date   = EXCLUDED.birth_date,
         birth_year   = COALESCE(EXCLUDED.birth_year, employee_profiles.birth_year),
         phone        = EXCLUDED.phone,
         hometown     = EXCLUDED.hometown,
         updated_at   = now()
       RETURNING display_name AS "displayName",
                 to_char(birth_date, 'YYYY-MM-DD') AS "birthDate",
                 phone, hometown`,
      [user.id, displayName, birthDate, phone, hometown],
    );

    for (const field of ["displayName", "birthDate", "phone", "hometown"] as const) {
      await logEmployeeChange(db, user.id, user.id, field, before?.[field] ?? null, after[field]);
    }
  });

  return { ok: true };
}
