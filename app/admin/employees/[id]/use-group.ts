"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/admin/toast-provider";
import { saveEmployee } from "../actions";

/** Trạng thái và thao tác lưu của một nhóm trường; lỗi giữ nguyên dữ liệu đã nhập. */
export function useGroup<T>(id: string, group: "personal" | "work" | "status", initial: T, updatedAt: string) {
  const [values, setValues] = useState<T>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);

  const set = <K extends keyof T>(key: K, value: T[K]) => setValues((v) => ({ ...v, [key]: value }));

  const save = () =>
    start(async () => {
      setError(null);
      const result = await saveEmployee(id, group, values, updatedAt);
      if (result.status === "error") return setError(result.message);
      toast.success(result.message);
      router.refresh();
    });

  return { values, set, dirty, error, saving, save };
}
