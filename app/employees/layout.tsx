import type { ReactNode } from "react";
import { getMyAccountIdentity } from "@/app/account/actions";
import { DashboardLayout } from "@/components/admin/shell/dashboard-layout";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { getPool } from "@/lib/db/config/client";
import { ProfileCompleteModal } from "./profile-complete-modal";

type RequiredFields = {
  displayName: string | null;
  birthDate: string | null;
  phone: string | null;
  hometown: string | null;
};

async function getRequiredFields(userId: string): Promise<RequiredFields | null> {
  const { rows } = await getPool().query<RequiredFields>(
    `SELECT display_name AS "displayName",
            to_char(birth_date, 'YYYY-MM-DD') AS "birthDate",
            phone, hometown
     FROM employee_profiles
     WHERE user_id = $1`,
    [userId],
  );
  return rows[0] ?? null;
}

function needsCompletion(fields: RequiredFields | null): boolean {
  if (!fields) return true;
  return !fields.displayName || !fields.birthDate || !fields.phone || !fields.hometown;
}

export default async function EmployeesLayout({ children }: { children: ReactNode }) {
  const { user, access } = await getRequestAuth();

  if (!user) {
    return <>{children}</>;
  }

  const fields = await getRequiredFields(user.id);
  const incomplete = needsCompletion(fields);

  return (
    <DashboardLayout
      {...await getMyAccountIdentity()}
      userEmail={user.email ?? ""}
      isHr={access?.isHr === true}
      chapterIds={access?.chapterIds ?? []}
      isChapterHead={(access?.headedChapterIds ?? []).length > 0}
    >
      {children}
      {incomplete && <ProfileCompleteModal initial={fields ?? { displayName: null, birthDate: null, phone: null, hometown: null }} />}
    </DashboardLayout>
  );
}
