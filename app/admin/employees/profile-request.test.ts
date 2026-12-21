import { afterEach, describe, expect, it, vi } from "vitest";

import { isEmptyProfile, requestProfile } from "./profile-request";

const signal = new AbortController().signal;
const empty = { chapterHead: false };

afterEach(() => vi.unstubAllGlobals());

describe("View Profile", () => {
  it("retries the same employee without reusing the failed response", async () => {
    const profile = { ...empty, phone: "0901234567", about: "Recruiting" };
    const fetcher = vi.fn()
      .mockRejectedValueOnce(new TypeError("Offline"))
      .mockResolvedValueOnce(Response.json(profile));
    vi.stubGlobal("fetch", fetcher);
    expect(await requestProfile("one", signal)).toEqual({ status: "error" });
    expect(await requestProfile("one", signal)).toEqual({ status: "ready", details: profile });
    expect(fetcher.mock.calls).toEqual(Array(2).fill([
      "/api/admin/employees/one", { signal, cache: "no-store" },
    ]));
  });

  it("does not offer retry for an unavailable employee", async () => {
    vi.stubGlobal("fetch", async () => new Response(null, { status: 404 }));
    expect(await requestProfile("one", signal)).toEqual({ status: "unavailable" });
  });

  it.each([401, 403, 429, 500, 503])("allows retry for HTTP %i", async (status) => {
    vi.stubGlobal("fetch", async () => new Response(null, { status }));
    expect(await requestProfile("one", signal)).toEqual({ status: "error" });
  });

  it.each(["not JSON", "null", "{}", '{"chapterHead":true,"birthDate":"bad"}'])(
    "does not treat invalid data as an empty profile (%s)", async (body) => {
      vi.stubGlobal("fetch", async () => new Response(body));
      expect(await requestProfile("one", signal)).toEqual({ status: "error" });
    },
  );

  it("keeps an empty employee profile available, including a chapter head", async () => {
    vi.stubGlobal("fetch", async () => Response.json(empty));
    expect(await requestProfile("one", signal)).toEqual({ status: "ready", details: empty });
    expect(isEmptyProfile(empty)).toBe(true);
    expect(isEmptyProfile({ chapterHead: true, phone: "", about: "  " })).toBe(true);
  });

  it.each([
    { phone: "+84 123" }, { birthDate: "2000-01-01" },
    { about: "Recruiting" }, { avatar: "/avatar" },
  ])("recognizes a partial profile %o", (fields) => {
    expect(isEmptyProfile({ ...empty, ...fields })).toBe(false);
  });
});
