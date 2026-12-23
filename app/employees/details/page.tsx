import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getMyProfileDetails } from "@/app/account/actions";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { getEmployeeSlide } from "@/lib/db/employee-details";
import { getDevelopmentSlide } from "@/lib/db/employee-samples";
import { MyProfileDialog } from "./my-profile-dialog";
import { SlideDeck } from "./slide-deck";

export const metadata: Metadata = { title: "Hồ sơ nhân viên | Smart Hire", robots: { index: false, follow: false } };

const query = z.object({
  chapter: z.string().default(""),
  role: z.string().default(""),
  id: z.uuid().optional(),
  profile: z.literal("me").optional(),
});

export default async function EmployeeDetailsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user, access } = await getRequestAuth();
  if (!user) redirect("/login?next=/employees/details");
  const parsed = query.safeParse(await searchParams);
  if (!parsed.success) notFound();
  const { id, profile, ...filters } = parsed.data;

  // PowerPoint has no Chapter or Role. Respect filtered links.
  const unfiltered = !filters.chapter && !filters.role;
  const local = process.env.NODE_ENV === "development" && unfiltered
    ? await getDevelopmentSlide(id)
    : null;
  const slide = local ?? await getEmployeeSlide(user.id, filters, id);
  if (!slide) {
    if (id || !unfiltered) notFound();
    return (
      <main className="mx-auto max-w-6xl p-6">
        <p className="mb-3">Chưa có hồ sơ nào để hiển thị, hoặc bạn chưa có quyền xem. Vui lòng liên hệ HR.</p>
        {access?.isHr && <Link className="underline" href="/admin/employees">Đi tới trang quản trị</Link>}
      </main>
    );
  }

  // Build stable hrefs for opening/closing the "My profile" dialog.
  const baseParams = new URLSearchParams();
  if (filters.chapter) baseParams.set("chapter", filters.chapter);
  if (filters.role) baseParams.set("role", filters.role);
  if (id) baseParams.set("id", id);
  const baseSearch = baseParams.size ? "?" + baseParams.toString() : "";
  const closeHref = "/employees/details" + baseSearch;
  const myProfileHref = "/employees/details?" +
    new URLSearchParams({ ...Object.fromEntries(baseParams), profile: "me" }).toString();

  const profileData = profile === "me" ? await getMyProfileDetails() : null;

  return (
    <>
      <SlideDeck {...slide} viewerId={user.id} myProfileHref={myProfileHref} />
      {profile === "me" && profileData && (
        <MyProfileDialog profile={profileData} email={user.email} closeHref={closeHref} />
      )}
    </>
  );
}
