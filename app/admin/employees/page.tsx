import type { Metadata } from "next";

import { EmployeesPreview } from "./employees-preview";

export const metadata: Metadata = { title: "Employees | Smart Hire" };

export default function EmployeesPage() {
  return <EmployeesPreview />;
}
