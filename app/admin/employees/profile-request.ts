import { z } from "zod";

const details = z.object({
  birthDate: z.iso.date().optional(),
  birthYear: z.number().int().optional(),
  hometown: z.string().optional(),
  phone: z.string().optional(),
  about: z.string().optional(),
  avatar: z.string().optional(),
  chapterHead: z.boolean(),
});

export type ProfileResult =
  | { status: "ready"; details: z.infer<typeof details> }
  | { status: "unavailable" | "error" | "loading" };

export async function requestProfile(id: string, signal: AbortSignal): Promise<ProfileResult> {
  try {
    const response = await fetch(`/api/admin/employees/${id}`, { signal, cache: "no-store" });
    if (response.status === 404) return { status: "unavailable" };
    if (!response.ok) return { status: "error" };
    const result = details.safeParse(await response.json());
    return result.success ? { status: "ready", details: result.data } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export function isEmptyProfile(profile: z.infer<typeof details>) {
  return !profile.avatar && !profile.birthDate && !profile.about?.trim() && !profile.phone?.trim();
}
