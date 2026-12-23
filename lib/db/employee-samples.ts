import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

// Local preview only. Never look up a real employee by a sample name or email.
const folder = join(process.cwd(), ".employee-samples");
const samples = z.array(z.object({
  id: z.uuid(),
  username: z.string(),
  email: z.string(),
  // The local export still carries a full date; only the year leaves this module.
  fields: z.object({ birthDate: z.string(), hometown: z.string().default(""), phone: z.string(), about: z.string() })
    .transform(({ birthDate, ...rest }) => ({ ...rest, birthYear: birthDate.match(/\d{4}/)?.[0] ?? "" })),
}));

// The page and image route authenticate the viewer before reading local files.
async function readDevelopmentProfiles() {
  if (process.env.NODE_ENV !== "development") return [];
  try {
    const json = await readFile(join(folder, "index.json"), "utf8");
    return samples.parse(JSON.parse(json));
  } catch {
    // An absent or incomplete local export must not break the real directory.
    return [];
  }
}

export async function hasDevelopmentProfiles() {
  return (await readDevelopmentProfiles()).length > 0;
}

export async function getDevelopmentSlide(id?: string) {
  const people = await readDevelopmentProfiles();
  const index = id === undefined ? 0 : people.findIndex(p => p.id === id);
  if (!people[index]) return null;
  const slides = people.map(({ id, username }) => ({
    id, username,
    avatar: "/api/admin/employees/sample/" + id,
    href: "/employees/details?id=" + id,
  }));
  const position = {
    index: index + 1, count: slides.length,
    previous: slides[index - 1]?.href, next: slides[index + 1]?.href,
  };
  return { person: { ...people[index], avatar: slides[index].avatar }, slides, position };
}

export async function getDevelopmentAvatar(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const people = await readDevelopmentProfiles();
  if (!people.some(person => person.id === id)) return null;
  return readFile(join(folder, id)).catch(() => null);
}
