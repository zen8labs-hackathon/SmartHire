import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { getEmployeeSlide } from "@/lib/db/employee-details";
import { getDevelopmentSlide } from "@/lib/db/employee-samples";
import { SlideDeck } from "./slide-deck";

export const metadata: Metadata = { title: "Employee Details | Smart Hire" };

const query = z.object({
  chapter: z.string().default(""),
  employmentType: z.string().default(""),
  role: z.string().default(""),
  id: z.uuid().optional(),
});

export default async function EmployeeDetailsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user } = await getRequestAuth();
  if (!user) redirect("/login?next=/employees/details");
  const parsed = query.safeParse(await searchParams);
  if (!parsed.success) notFound();
  const { id, ...filters } = parsed.data;
  // PowerPoint has no Chapter, Employment Type or Role. Respect filtered links.
  const unfiltered = !filters.chapter && !filters.employmentType && !filters.role;
  const local = process.env.NODE_ENV === "development" && unfiltered
    ? await getDevelopmentSlide(id)
    : null;
  const slide = local ?? await getEmployeeSlide(user.id, filters, id);
  if (!slide) notFound();
  return <SlideDeck {...slide} />;
}
