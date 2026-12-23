"use client";

import { Button } from "@/components/ui";

export default function EmployeesError({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto max-w-6xl p-6" role="alert">
      <p className="mb-3">Không tải được hồ sơ nhân viên.</p>
      <Button onClick={() => retry()}>Thử lại</Button>
    </main>
  );
}
