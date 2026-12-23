import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProfileRole } from "@/lib/db/users";
import { getMyProfileDetails } from "./actions";

const { auth, query, getUser, listChapters } = vi.hoisted(() => ({
  auth: vi.fn(),
  query: vi.fn(),
  getUser: vi.fn(),
  listChapters: vi.fn(),
}));

vi.mock("@/lib/admin/request-auth", () => ({ getRequestAuth: auth }));
vi.mock("@/lib/db/config/client", () => ({ getPool: () => ({ query }) }));
vi.mock("@/lib/db/users", () => ({ getPublicUserById: getUser }));
vi.mock("@/lib/db/chapters", () => ({ listChapters }));

function signIn(role: ProfileRole, chapterIds: string[] = [], headedChapterIds: string[] = []) {
  auth.mockResolvedValue({
    user: { id: "viewer" },
    access: { role, chapterIds, headedChapterIds },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  getUser.mockResolvedValue({ username: "test_user" });
  listChapters.mockResolvedValue([
    { id: "backend", name: "Backend" },
    { id: "design", name: "Design" },
  ]);
  query.mockResolvedValue({ rows: [] });
});

describe("Profile Settings identity", () => {
  it.each([
    ["admin", "Admin"],
    ["hr", "HR"],
    ["recruiter", "Recruiter"],
    ["none", "Employees"],
  ] as const)("displays %s using the View Profile label", async (role, label) => {
    signIn(role);
    expect(await getMyProfileDetails()).toMatchObject({
      role: label,
      username: "test_user",
      headedChapterNames: [],
    });
  });

  it("excludes a regular member's chapter", async () => {
    signIn("recruiter", ["design"]);
    expect((await getMyProfileDetails())?.headedChapterNames).toEqual([]);
  });

  it("keeps the account role when the user heads a chapter", async () => {
    signIn("recruiter", ["backend"], ["backend"]);
    expect(await getMyProfileDetails()).toMatchObject({
      role: "Recruiter",
      headedChapterNames: ["Backend"],
    });
  });

  it("shows only the headed chapter for older mixed memberships", async () => {
    signIn("hr", ["backend", "design"], ["design"]);
    expect(await getMyProfileDetails()).toMatchObject({
      role: "HR",
      headedChapterNames: ["Design"],
    });
  });

  it("keeps username, avatar and personal details for the signed-in user", async () => {
    signIn("admin");
    const personal = { birthDate: "1996-03-24", hometown: "Hue", about: "About me", phone: "0123456789" };
    query.mockResolvedValue({ rows: [{ ...personal, avatarKey: "photos/example.webp" }] });
    expect(await getMyProfileDetails()).toMatchObject({
      username: "test_user",
      avatar: "/api/admin/employees/viewer/avatar?v=example.webp",
      employeeProfile: personal,
    });
    expect(query).toHaveBeenCalledWith(expect.any(String), ["viewer"]);
  });

  it.each([null, { id: "viewer" }])("returns no details without access for %j", async (user) => {
    auth.mockResolvedValue({ user, access: null });
    expect(await getMyProfileDetails()).toBeNull();
    expect(query).not.toHaveBeenCalled();
    expect(getUser).not.toHaveBeenCalled();
    expect(listChapters).not.toHaveBeenCalled();
  });
});
