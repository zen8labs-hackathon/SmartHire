import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RequestAuth } from "@/lib/admin/request-auth";
import type { ProfileRole } from "@/lib/db/users";

import { saveEmploymentType } from "./actions";

const { getRequestAuth, getPool, query, revalidatePath, logApiError } =
  vi.hoisted(() => ({
    getRequestAuth: vi.fn<() => Promise<RequestAuth>>(),
    getPool: vi.fn(),
    query: vi.fn(),
    revalidatePath: vi.fn(),
    logApiError: vi.fn(),
  }));

vi.mock("@/lib/admin/request-auth", () => ({ getRequestAuth }));
vi.mock("@/lib/db/config/client", () => ({ getPool }));
vi.mock("@/lib/logger", () => ({ logApiError }));
vi.mock("next/cache", () => ({ revalidatePath }));

const employeeId = "a1111111-1111-4111-8111-111111111111";

function useRole(role: ProfileRole, headedChapterIds: string[] = []) {
  const user = {
    id: "a2222222-2222-4222-8222-222222222222",
    email: "viewer@example.test",
  };
  getRequestAuth.mockResolvedValue({
    user,
    access: {
      userId: user.id,
      email: user.email,
      username: "viewer",
      role,
      isAdmin: role === "admin",
      isHr: role === "admin" || role === "hr",
      isStaff: role !== "none",
      chapterIds: headedChapterIds,
      headedChapterIds,
    },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  getPool.mockReturnValue({ query });
  query.mockResolvedValue({ rows: [{ user_id: employeeId }] });
  useRole("hr");
});

describe("saveEmploymentType", () => {
  it("rejects unauthenticated callers before accessing the database", async () => {
    getRequestAuth.mockResolvedValue({ user: null, access: null });
    expect(await saveEmploymentType(employeeId, "intern")).toHaveProperty("error");
    expect(getPool).not.toHaveBeenCalled();
  });

  it.each([
    { label: "Employees", role: "none", headedChapterIds: [] },
    { label: "Recruiter", role: "recruiter", headedChapterIds: [] },
    { label: "Chapter Head", role: "recruiter", headedChapterIds: ["chapter-1"] },
  ] as const)("rejects a $label before accessing the database", async (viewer) => {
    useRole(viewer.role, [...viewer.headedChapterIds]);
    expect(await saveEmploymentType(employeeId, "intern")).toEqual({
      error: "You’re not authorized to manage employment types.",
    });
    expect(getPool).not.toHaveBeenCalled();
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it.each(["", "invalid", "11111111-1111-1111-1111-111111111111"])(
    "rejects an invalid employee ID %s before accessing the database",
    async (id) => {
      expect(await saveEmploymentType(id, "intern")).toEqual({
        error: "Invalid employee ID.",
      });
      expect(getPool).not.toHaveBeenCalled();
    },
  );

  it.each(["part_time", "Full-time", "INTERN", " "])(
    "rejects the unsupported employment type %j",
    async (value) => {
      expect(await saveEmploymentType(employeeId, value)).toEqual({
        error: "Choose a valid employment type.",
      });
      expect(getPool).not.toHaveBeenCalled();
    },
  );

  it.each([
    { role: "hr", value: "full_time", stored: "full_time" },
    { role: "admin", value: "intern", stored: "intern" },
    { role: "hr", value: "", stored: null },
  ] as const)("allows $role to save $value and refreshes Employees", async (entry) => {
    useRole(entry.role);
    expect(await saveEmploymentType(employeeId, entry.value)).toEqual({
      message: "Employment type saved.",
    });
    expect(query).toHaveBeenCalledExactlyOnceWith(expect.any(String), [
      employeeId,
      entry.stored,
    ]);
    expect(revalidatePath.mock.calls).toEqual([
      ["/admin/employees"],
    ]);
  });

  it("reports an ineligible or missing account without revalidating", async () => {
    query.mockResolvedValue({ rows: [] });
    expect(await saveEmploymentType(employeeId, "intern")).toEqual({
      error: "This user is no longer in the Employees list.",
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("reports database errors without leaking details or revalidating", async () => {
    const dbError = new Error("Database unavailable");
    query.mockRejectedValue(dbError);
    expect(await saveEmploymentType(employeeId, "intern")).toEqual({
      error: "Could not save the employment type. Please try again.",
    });
    expect(logApiError).toHaveBeenCalledWith(
      "Failed to save employee employment type",
      dbError,
    );
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
