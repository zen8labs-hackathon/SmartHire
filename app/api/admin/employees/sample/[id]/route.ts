import { requireUserForRequest } from "@/lib/admin/require-staff-request";
import { getDevelopmentAvatar } from "@/lib/db/employee-samples";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 404 });
  const auth = await requireUserForRequest(request);
  if (!auth.ok) return auth.response;
  const image = await getDevelopmentAvatar((await params).id);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": image[0] === 0x89 ? "image/png" : "image/jpeg",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
