"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getRequestAuth } from "@/lib/admin/request-auth";
import { getPool } from "@/lib/db/config/client";
import { logApiError } from "@/lib/logger";

import { EMPLOYMENT_TYPE_VALUES } from "./model";

const employmentTypeSchema = z.union([
  z.enum(EMPLOYMENT_TYPE_VALUES),
  z.literal(""),
]);

export async function saveEmploymentType(
  employeeId: string,
  value: string,
): Promise<{ error: string } | { message: string }> {
  const { user, access } = await getRequestAuth();
  if (!user || !access?.isHr) {
    return { error: "You’re not authorized to manage employment types." };
  }

  if (!z.uuid().safeParse(employeeId).success) {
    return { error: "Invalid employee ID." };
  }

  const type = employmentTypeSchema.safeParse(value);
  if (!type.success) return { error: "Choose a valid employment type." };

  try {
    const { rows } = await getPool().query<{ user_id: string }>(
      `WITH eligible_employee AS (
         SELECT id
         FROM users
         WHERE id = $1
           AND deleted_at IS NULL
           AND first_company_sign_in_at IS NOT NULL
         FOR UPDATE
       )
       INSERT INTO employee_profiles (user_id, employment_type)
       SELECT id, $2 FROM eligible_employee
       ON CONFLICT (user_id) DO UPDATE
       SET employment_type = EXCLUDED.employment_type, updated_at = now()
       RETURNING user_id`,
      [employeeId, type.data || null],
    );

    if (rows.length === 0) {
      return { error: "This user is no longer in the Employees list." };
    }
  } catch (error) {
    logApiError("Failed to save employee employment type", error);
    return { error: "Could not save the employment type. Please try again." };
  }

  revalidatePath("/admin/employees");
  return { message: "Employment type saved." };
}
