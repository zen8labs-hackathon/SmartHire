import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { getEmployeeSlide } from "@/lib/db/employee-details";
import { getDevelopmentSlide } from "@/lib/db/employee-samples";
import { SlideDeck } from "./slide-deck";

export const metadata: Metadata = { title: "Hồ sơ nhân viên | Smart Hire", robots: { index: false, follow: false } };

const query = z.object({
  chapter: z.string().default(""),
  role: z.string().default(""),
  id: z.uuid().optional(),
});

export default async function EmployeeDetailsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, access } = await getRequestAuth();
  if (!user) redirect("/login?next=/employees/details");
  const parsed = query.safeParse(await searchParams);
  if (!parsed.success) notFound();
  const { id, ...filters } = parsed.data;
  // PowerPoint has no Chapter or Role. Respect filtered links.
  const unfiltered = !filters.chapter && !filters.role;
  const local = process.env.NODE_ENV === "development" && unfiltered
    ? await getDevelopmentSlide(id)
    : null;
  const slide = local ?? await getEmployeeSlide(user.id, filters, id);
  if (!slide) {
    // The landing page itself must not 404 when there is nothing to show.
    if (id || !unfiltered) notFound();
    return (
      <main className="mx-auto max-w-6xl p-6">
        <p className="mb-3">Chưa có hồ sơ nào để hiển thị, hoặc bạn chưa có quyền xem. Vui lòng liên hệ HR.</p>
        {access?.isHr && <Link className="underline" href="/admin/employees">Đi tới trang quản trị</Link>}
      </main>
    );
  }
  return <SlideDeck {...slide} />;
}
