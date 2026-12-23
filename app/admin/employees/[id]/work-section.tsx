"use client";

import type { EmployeeRecord } from "@/lib/employee-records";
import { Field, GroupCard, TextInput, inputClass } from "./fields";
import { useGroup } from "./use-group";

type ChapterRole = "head" | "member";

export function WorkSection({
  record,
  chapters,
  readOnly,
}: {
  record: EmployeeRecord;
  chapters: { id: string; name: string }[];
  readOnly?: boolean;
}) {
  const { values, set, dirty, error, saving, save } = useGroup(
    record.id,
    "work",
    {
      email: record.email,
      jobTitle: record.jobTitle ?? "",
      joinedOn: record.joinedOn ?? "",
      chapters: record.chapters.map((c) => ({ chapterId: c.id, role: c.role })),
    },
    record.updatedAt,
  );

  const roleOf = (id: string) => values.chapters.find((c) => c.chapterId === id)?.role ?? "";
  const setRole = (id: string, role: ChapterRole | "") => {
    const rest = values.chapters.filter((c) => c.chapterId !== id);
    set("chapters", role ? [...rest, { chapterId: id, role }] : rest);
  };

  return (
    <GroupCard title="Công việc" dirty={dirty} saving={saving} error={error} onSave={save} readOnly={readOnly}>
      <Field label="Email công ty" hint={record.hasSignedIn ? "Đã khoá vì nhân sự đã đăng nhập SSO" : undefined}>
        <TextInput type="email" required disabled={record.hasSignedIn} value={values.email} onChange={(e) => set("email", e.target.value)} />
      </Field>
      <Field label="Chức danh">
        <TextInput maxLength={100} value={values.jobTitle} onChange={(e) => set("jobTitle", e.target.value)} />
      </Field>
      <Field label="Ngày vào công ty">
        <TextInput type="date" required value={values.joinedOn} onChange={(e) => set("joinedOn", e.target.value)} />
      </Field>
      <div className="md:col-span-2">
        <p className="mb-2 text-caption text-muted">Team / chapter</p>
        <ul className="grid gap-2 md:grid-cols-2">
          {chapters.map((chapter) => (
            <li key={chapter.id} className="flex items-center justify-between gap-3">
              <span>{chapter.name}</span>
              <select
                aria-label={`Vai trò trong ${chapter.name}`}
                className={`${inputClass} !w-40`}
                value={roleOf(chapter.id)}
                onChange={(e) => setRole(chapter.id, e.target.value as ChapterRole | "")}
              >
                <option value="">Không tham gia</option>
                <option value="member">Thành viên</option>
                <option value="head">Lead</option>
              </select>
            </li>
          ))}
        </ul>
      </div>
    </GroupCard>
  );
}
