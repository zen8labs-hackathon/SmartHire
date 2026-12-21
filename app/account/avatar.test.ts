import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";

import { getMyAvatar, removeMyAvatar, updateMyAvatar } from "./actions";

const { auth, query, remove, upload, log } = vi.hoisted(() => ({
  auth: vi.fn(), query: vi.fn(), remove: vi.fn(), upload: vi.fn(), log: vi.fn(),
}));
vi.mock("@/lib/admin/request-auth", () => ({ getRequestAuth: auth }));
vi.mock("@/lib/db/config/client", () => ({
  getPool: () => ({ query }),
  withTransaction: (run: (tx: { query: typeof query }) => unknown) => run({ query }),
}));
vi.mock("@/lib/storage/s3", () => ({ deleteObject: remove, uploadObject: upload }));
vi.mock("@/lib/logger", () => ({ logApiError: log }));

const key = "employee-avatars/viewer/image.webp";
const url = "/api/admin/employees/viewer/avatar?v=image.webp";

beforeEach(() => {
  vi.resetAllMocks();
  auth.mockResolvedValue({ user: { id: "viewer" } });
  query.mockResolvedValue({ rows: [{ avatar_key: key }] });
});

describe("account avatar", () => {
  it("gets the saved avatar without opening Profile Settings", async () => {
    expect(await getMyAvatar()).toBe(url);
    expect(query).toHaveBeenCalledWith(expect.any(String), ["viewer"]);
  });

  it("keeps the shell available on a failed avatar lookup", async () => {
    query.mockRejectedValueOnce(new Error("lookup"));
    expect(await getMyAvatar()).toBeUndefined();
    expect(log).toHaveBeenCalled();
  });

  it("rejects unauthenticated changes", async () => {
    auth.mockResolvedValue({ user: null });
    expect(await getMyAvatar()).toBeUndefined();
    expect(await removeMyAvatar(url)).toHaveProperty("error");
    expect(await updateMyAvatar(new FormData())).toHaveProperty("error");
    expect(query).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it("clears only the current user's avatar and cleans up the stored photo", async () => {
    expect(await removeMyAvatar(url)).toEqual({ avatar: undefined, message: "Avatar removed." });
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining("FOR UPDATE"), ["viewer"]);
    expect(query).toHaveBeenNthCalledWith(2,
      "UPDATE employee_profiles SET avatar_key = NULL, updated_at = now() WHERE user_id = $1",
      ["viewer"],
    );
    expect(remove).toHaveBeenCalledWith(key);
  });

  it.each([{ rows: [] }, { rows: [{ avatar_key: null }] }])("handles an already empty profile %#", async ({ rows }) => {
    query.mockResolvedValue({ rows });
    expect(await getMyAvatar()).toBeUndefined();
    expect(await removeMyAvatar(url)).toHaveProperty("message");
    expect(remove).not.toHaveBeenCalled();
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("does not remove a replacement from a stale dialog", async () => {
    expect(await removeMyAvatar(url + "-different")).toHaveProperty("error");
    expect(query).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
  });

  it("never deletes a storage key outside the viewer's folder", async () => {
    query.mockResolvedValue({ rows: [{ avatar_key: "employee-avatars/other/image.webp" }] });
    await removeMyAvatar(url);
    expect(remove).not.toHaveBeenCalled();
  });

  it("keeps the file if the profile update fails", async () => {
    query.mockResolvedValueOnce({ rows: [{ avatar_key: key }] }).mockRejectedValueOnce(new Error("db"));
    expect(await removeMyAvatar(url)).toHaveProperty("error");
    expect(remove).not.toHaveBeenCalled();
  });

  it("logs cleanup failures after a successful removal", async () => {
    remove.mockRejectedValueOnce(new Error("storage"));
    expect(await removeMyAvatar(url)).toHaveProperty("message");
    expect(log).toHaveBeenCalled();
  });

  it("uses a new version on every upload", async () => {
    const bytes = await sharp({ create: { width: 5, height: 5, channels: 3, background: "red" } }).png().toBuffer();
    const form = new FormData();
    form.set("avatar", new File([new Uint8Array(bytes)], "photo.png", { type: "image/png" }));
    const first = await updateMyAvatar(form);
    const second = await updateMyAvatar(form);
    expect(first).toHaveProperty("avatar", expect.stringContaining("/viewer/avatar?v="));
    expect(second).toHaveProperty("avatar");
    expect(second).not.toEqual(first);
    expect(upload).toHaveBeenCalledTimes(2);
  });
});
