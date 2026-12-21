"use client";

import { useState, useTransition, type FormEvent } from "react";

import { useToast } from "@/components/admin/toast-provider";
import { Button } from "@/components/ui";

import type { Employee } from "../employee-types";
import { saveEmploymentType } from "./actions";
import {
  EMPLOYMENT_TYPE_LABELS,
  EMPLOYMENT_TYPE_VALUES,
} from "./model";

export function EmploymentTypeForm({
  employeeId,
  username,
  employmentType,
}: {
  employeeId: string;
  username: string;
  employmentType: Employee["employmentType"];
}) {
  const saved = EMPLOYMENT_TYPE_VALUES.find(
    (value) => EMPLOYMENT_TYPE_LABELS[value] === employmentType,
  ) ?? "";
  const [draft, setDraft] = useState<string>(saved);
  const [saving, startTransition] = useTransition();
  const { error, success } = useToast();
  const changed = draft !== saved;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !changed) return;

    startTransition(async () => {
      try {
        const result = await saveEmploymentType(employeeId, draft);
        if ("error" in result) {
          error(result.error);
          return;
        }
        success(result.message);
      } catch {
        error("Could not save the employment type. Please try again.");
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mt-1 flex flex-wrap items-center gap-2">
      <span className="sh-input min-w-[130px] flex-1 text-body">
        <select
          aria-label={`Employment type for ${username}`}
          className="w-full"
          disabled={saving}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        >
          <option value="">Not specified</option>
          {EMPLOYMENT_TYPE_VALUES.map((value) => (
            <option key={value} value={value}>
              {EMPLOYMENT_TYPE_LABELS[value]}
            </option>
          ))}
        </select>
      </span>
      <Button
        type="submit"
        size="sm"
        aria-label={`Save employment type for ${username}`}
        disabled={!changed}
        loading={saving}
      >
        Save
      </Button>
    </form>
  );
}
