"use client";

import { useState } from "react";
import type { EmployeeRecord } from "@/lib/employee-records";
import { PROVINCES } from "@/lib/provinces";
import { AvatarField } from "./avatar-field";
import { Field, GroupCard, TextInput, inputClass } from "./fields";
import { useGroup } from "./use-group";

const OTHER = "__other__";

export function PersonalSection({ record, aboutReadOnly }: { record: EmployeeRecord; aboutReadOnly: boolean }) {
  const form = useGroup(
    record.id,
    "personal",
    {
      displayName: record.displayName ?? "",
      birthDate: record.birthDate ?? "",
      birthYear: record.birthYear ? String(record.birthYear) : "",
      hometown: record.hometown ?? "",
      phone: record.phone ?? "",
      about: record.about ?? "",
    },
    record.updatedAt,
  );
  const { values, set } = form;
  const listed = (PROVINCES as readonly string[]).includes(values.hometown);
  const [other, setOther] = useState(values.hometown !== "" && !listed);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <GroupCard title="Thông tin cá nhân" dirty={form.dirty} saving={form.saving} error={form.error} onSave={form.save}>
      <div className="md:col-span-2">
        <AvatarField id={record.id} name={record.displayName ?? record.email} avatarKey={record.avatarKey} />
      </div>
      <Field label="Họ và tên *">
        <TextInput value={values.displayName} maxLength={100} required onChange={(e) => set("displayName", e.target.value)} />
      </Field>
      <Field label="Số điện thoại">
        <TextInput type="tel" value={values.phone} maxLength={32} onChange={(e) => set("phone", e.target.value)} />
      </Field>
      <Field label="Ngày sinh" hint="Trang giới thiệu chỉ hiển thị năm sinh.">
        <TextInput type="date" value={values.birthDate} max={today} onChange={(e) => set("birthDate", e.target.value)} />
      </Field>
      <Field label="Năm sinh" hint="Chỉ cần khi không có ngày sinh.">
        <TextInput
          type="number"
          min={1900}
          max={Number(today.slice(0, 4))}
          disabled={values.birthDate !== ""}
          value={values.birthDate ? values.birthDate.slice(0, 4) : values.birthYear}
          onChange={(e) => set("birthYear", e.target.value)}
        />
      </Field>
      <Field label="Quê quán">
        <select
          className={inputClass}
          value={other ? OTHER : values.hometown}
          onChange={(e) => {
            const next = e.target.value;
            setOther(next === OTHER);
            set("hometown", next === OTHER ? "" : next);
          }}
        >
          <option value="">Chưa chọn</option>
          {PROVINCES.map((name) => (
            <option key={name} value={name}>{name}</option>
          ))}
          <option value={OTHER}>Khác</option>
        </select>
      </Field>
      {other && (
        <Field label="Quê quán khác">
          <TextInput value={values.hometown} maxLength={100} onChange={(e) => set("hometown", e.target.value)} />
        </Field>
      )}
      <div className="md:col-span-2">
        <Field label="Giới thiệu" hint={aboutReadOnly ? "Chỉ chính nhân viên được sửa phần giới thiệu." : `${values.about.length}/500`}>
          <textarea
            className={`${inputClass} min-h-24`}
            value={values.about}
            maxLength={500}
            readOnly={aboutReadOnly}
            onChange={(e) => set("about", e.target.value)}
          />
        </Field>
      </div>
    </GroupCard>
  );
}
