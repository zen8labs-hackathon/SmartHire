"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import { z } from "zod";
import { getRequestAuth } from "@/lib/admin/request-auth";
import { isValidEmail, normalizeEmail } from "@/lib/auth/email";
import { findExistingChapterIds } from "@/lib/db/chapters";
import { getPool, withTransaction } from "@/lib/db/config/client";
import {
  createEmployeeAccount, ensureEmployeeProfile, findUserIdByEmail, getEmployeeRecord,
  logEmployeeChange, updateEmployeeRecord, type EmployeePatch,
} from "@/lib/db/employee-records";
import { isUniqueViolation } from "@/lib/db/query-helpers";
import { revokeAllRefreshTokensForUser } from "@/lib/db/refresh-tokens";
import { softDeleteUser } from "@/lib/db/users";
import { employeeAvatarUrl, MAX_AVATAR_BYTES } from "@/lib/employee-avatar";
import { EMPLOYMENT_STATUSES, type EmployeeRecord } from "@/lib/employee-records";
import { logApiError } from "@/lib/logger";
import { uploadObject } from "@/lib/storage/s3";

export type ActionResult = { status: "ok" | "error"; message: string; id?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DENIED: ActionResult = { status: "error", message: "Bạn không có quyền thực hiện thao tác này." };

async function requireHr() {
  const { user, access } = await getRequestAuth();
  return user && access?.isHr ? { user, access } : null;
}

function fail(message: string): ActionResult {
  return { status: "error", message };
}

function revalidate() {
  revalidatePath("/admin/employees", "layout");
  revalidatePath("/employees");
}

const today = () => new Date().toISOString().slice(0, 10);
const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} tối đa ${max} ký tự.`).transform((v) => v || null);
const optionalDate = z
  .union([z.literal(""), z.iso.date("Ngày không hợp lệ.")])
  .transform((v) => v || null);
const name = z.string().trim().min(1, "Vui lòng nhập họ tên.").max(100, "Họ tên tối đa 100 ký tự.");
const email = z.string().transform(normalizeEmail).refine(isValidEmail, "Email không hợp lệ.");

const personalSchema = z
  .object({
    displayName: name,
    birthDate: optionalDate.refine((v) => !v || v <= today(), "Ngày sinh không được ở tương lai."),
    birthYear: z
      .union([z.literal(""), z.coerce.number().int().min(1900).max(new Date().getFullYear())])
      .transform((v) => (v === "" ? null : v)),
    hometown: optionalText(100, "Quê quán"),
    phone: optionalText(32, "Số điện thoại").refine(
      (v) => !v || /^\+?[\d ()-]+$/.test(v),
      "Số điện thoại không hợp lệ.",
    ),
    about: optionalText(500, "Giới thiệu"),
  })
  .partial()
  .required({ displayName: true });

const workSchema = z.object({
  email,
  jobTitle: optionalText(100, "Chức danh"),
  joinedOn: optionalDate,
  chapters: z
    .array(z.object({ chapterId: z.string().regex(UUID_RE), role: z.enum(["head", "member"]) }))
    .max(20),
});

const statusSchema = z.object({ status: z.enum(EMPLOYMENT_STATUSES), leftOn: optionalDate });

/** Applies the permission and status rules that hold for every group of fields. */
async function buildPatch(
  group: "personal" | "work" | "status",
  values: unknown,
  actor: { userId: string; isAdmin: boolean },
  record: EmployeeRecord,
): Promise<EmployeePatch | string> {
  const schema = group === "personal" ? personalSchema : group === "work" ? workSchema : statusSchema;
  const parsed = schema.safeParse(values);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.";

  if (group === "personal") {
    const patch = parsed.data as EmployeePatch;
    if (patch.about !== undefined && !actor.isAdmin && record.id !== actor.userId) {
      if (patch.about !== (record.about || null)) return "HR không được sửa phần Giới thiệu của người khác.";
      delete patch.about;
    }
    // A full date always wins over a year typed on its own.
    if (patch.birthDate) patch.birthYear = Number(patch.birthDate.slice(0, 4));
    return patch;
  }

  if (group === "work") {
    const patch = parsed.data as z.infer<typeof workSchema>;
    if (patch.email !== record.email && record.hasSignedIn) {
      return "Không thể đổi email sau khi nhân sự đã đăng nhập bằng SSO.";
    }
    if (record.leftOn && patch.joinedOn && record.leftOn < patch.joinedOn) {
      return "Ngày vào không được sau ngày nghỉ việc.";
    }
    const ids = patch.chapters.map((c) => c.chapterId);
    const existing = await findExistingChapterIds(getPool(), ids);
    if (new Set(ids).size !== ids.length || existing.length !== ids.length) return "Chapter không hợp lệ.";
    return patch;
  }

  const { status, leftOn } = parsed.data as z.infer<typeof statusSchema>;
  if (record.role === "admin" && !actor.isAdmin) return "Chỉ Admin được đổi trạng thái tài khoản Admin.";
  if (status !== "left") return { status, leftOn: null };
  if (record.id === actor.userId) return "Bạn không thể tự chuyển mình sang Đã nghỉ.";
  if (!leftOn) return "Vui lòng nhập ngày nghỉ việc.";
  if (record.joinedOn && leftOn < record.joinedOn) return "Ngày nghỉ không được trước ngày vào.";
  return { status, leftOn };
}

export async function saveEmployee(
  id: string,
  group: "personal" | "work" | "status",
  values: unknown,
  expectedUpdatedAt?: string,
): Promise<ActionResult> {
  const auth = await requireHr();
  if (!auth) return DENIED;
  if (!UUID_RE.test(id) || !["personal", "work", "status"].includes(group)) return fail("Yêu cầu không hợp lệ.");

  try {
    const record = await getEmployeeRecord(getPool(), id);
    if (!record) return fail("Không tìm thấy hồ sơ.");
    const patch = await buildPatch(group, values, { userId: auth.user.id, isAdmin: auth.access.isAdmin }, record);
    if (typeof patch === "string") return fail(patch);

    const result = await withTransaction(async (tx) => {
      const outcome = await updateEmployeeRecord(tx, id, auth.user.id, patch, expectedUpdatedAt);
      if (outcome === "ok" && patch.status === "left") await revokeAllRefreshTokensForUser(tx, id);
      return outcome;
    });
    if (result === "not_found") return fail("Không tìm thấy hồ sơ.");
    if (result === "conflict") return fail("Hồ sơ vừa được người khác cập nhật. Hãy tải lại trang rồi sửa lại.");
    revalidate();
    return { status: "ok", message: "Đã lưu thay đổi." };
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Email này đã được dùng cho một tài khoản khác.");
    logApiError("Failed to save employee record", error);
    return fail("Không thể lưu. Vui lòng thử lại.");
  }
}

const createSchema = z.object({
  displayName: name,
  email,
  joinedOn: z.iso.date("Vui lòng nhập ngày vào công ty."),
  jobTitle: optionalText(100, "Chức danh").optional(),
  birthDate: optionalDate.optional(),
  hometown: optionalText(100, "Quê quán").optional(),
  phone: optionalText(32, "Số điện thoại")
    .refine((v) => !v || /^\+?[\d ()-]+$/.test(v), "Số điện thoại không hợp lệ.")
    .optional(),
  about: optionalText(500, "Giới thiệu").optional(),
  chapterId: z.string().optional(),
});

export async function createEmployee(input: unknown): Promise<ActionResult> {
  const auth = await requireHr();
  if (!auth) return DENIED;
  const parsed = createSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
  const { email: address, chapterId, about, ...fields } = parsed.data;
  if (chapterId && !UUID_RE.test(chapterId)) return fail("Chapter không hợp lệ.");
  const patch = {
    ...fields,
    ...(fields.birthDate ? { birthYear: Number(fields.birthDate.slice(0, 4)) } : {}),
    ...(auth.access.isAdmin ? { about } : {}),
    ...(chapterId ? { chapters: [{ chapterId, role: "member" as const }] } : {}),
  };

  try {
    if (chapterId && (await findExistingChapterIds(getPool(), [chapterId])).length !== 1) {
      return fail("Chapter không hợp lệ.");
    }
    const existing = await findUserIdByEmail(getPool(), address);
    if (existing) {
      return existing.deleted
        ? fail("Email này thuộc một tài khoản đã xoá. Hãy liên hệ Admin.")
        : { status: "error", message: "Email này đã có hồ sơ.", id: existing.id };
    }
    const id = await withTransaction(async (tx) => {
      const userId = await createEmployeeAccount(tx, address);
      await ensureEmployeeProfile(tx, userId);
      await updateEmployeeRecord(tx, userId, auth.user.id, patch);
      return userId;
    });
    revalidate();
    return { status: "ok", message: "Đã thêm nhân sự.", id };
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Email này đã được dùng cho một tài khoản khác.");
    logApiError("Failed to create employee record", error);
    return fail("Không thể thêm nhân sự. Vui lòng thử lại.");
  }
}

/** Removes a record that was created by mistake. Departures use the "left" status instead. */
export async function deleteEmployeeRecord(id: string): Promise<ActionResult> {
  const auth = await requireHr();
  if (!auth) return DENIED;
  if (!UUID_RE.test(id)) return fail("Yêu cầu không hợp lệ.");
  if (id === auth.user.id) return fail("Bạn không thể xoá hồ sơ của chính mình.");

  try {
    const result = await withTransaction(async (tx) => {
      const { rows } = await tx.query<{ role: string }>(
        "SELECT role FROM users WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
        [id],
      );
      if (!rows[0]) return "not_found";
      if (rows[0].role === "admin") return "admin";
      await softDeleteUser(tx, id);
      await revokeAllRefreshTokensForUser(tx, id);
      return "ok";
    });
    if (result === "not_found") return fail("Không tìm thấy hồ sơ.");
    if (result === "admin") return fail("Không thể xoá tài khoản Admin tại đây.");
    revalidate();
    revalidatePath("/admin/users");
    return { status: "ok", message: "Đã xoá hồ sơ." };
  } catch (error) {
    logApiError("Failed to delete employee record", error);
    return fail("Không thể xoá. Vui lòng thử lại.");
  }
}

const dialogSchema = z.object({
  displayName: name,
  birthDate: optionalDate,
  hometown: optionalText(100, "Quê quán"),
  phone: optionalText(32, "Số điện thoại").refine(
    (v) => !v || /^\+?[\d ()-]+$/.test(v),
    "Số điện thoại không hợp lệ.",
  ),
  about: optionalText(500, "Giới thiệu"),
  email: email,
  chapterId: z.string(),
  status: z.enum(["working", "left"]),
  leftOn: optionalDate,
});

export async function saveEmployeeDialog(
  id: string,
  input: unknown,
  expectedUpdatedAt?: string,
): Promise<ActionResult> {
  const auth = await requireHr();
  if (!auth) return DENIED;
  if (!UUID_RE.test(id)) return fail("Yêu cầu không hợp lệ.");

  const parsed = dialogSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.");
  const data = parsed.data;

  try {
    const record = await getEmployeeRecord(getPool(), id);
    if (!record) return fail("Không tìm thấy hồ sơ.");

    const isAdmin = auth.access.isAdmin;
    const isSelf = auth.user.id === id;

    if ((data.about ?? "") !== (record.about ?? "") && !isAdmin && !isSelf) {
      return fail("HR không được sửa phần Giới thiệu của người khác.");
    }
    if (data.email !== record.email && record.hasSignedIn) {
      return fail("Không thể đổi email sau khi nhân sự đã đăng nhập bằng SSO.");
    }
    if (record.role === "admin" && !isAdmin) {
      return fail("Chỉ Admin được đổi trạng thái tài khoản Admin.");
    }
    if (data.status === "left" && id === auth.user.id) {
      return fail("Bạn không thể tự chuyển mình sang Đã nghỉ.");
    }
    if (data.status === "left" && !data.leftOn) {
      return fail("Vui lòng nhập ngày nghỉ việc.");
    }
    if (data.status === "left" && record.joinedOn && data.leftOn && data.leftOn < record.joinedOn) {
      return fail("Ngày nghỉ không được trước ngày vào.");
    }

    let chapters: { chapterId: string; role: "head" | "member" }[] = [];
    if (data.chapterId) {
      if (!UUID_RE.test(data.chapterId)) return fail("Chapter không hợp lệ.");
      const existing = await findExistingChapterIds(getPool(), [data.chapterId]);
      if (existing.length !== 1) return fail("Chapter không hợp lệ.");
      const existingRole = record.chapters.find((c) => c.id === data.chapterId)?.role ?? "member";
      chapters = [{ chapterId: data.chapterId, role: existingRole }];
    }

    const patch: EmployeePatch = {
      displayName: data.displayName,
      birthDate: data.birthDate,
      hometown: data.hometown,
      phone: data.phone,
      email: data.email,
      chapters,
      status: data.status,
      leftOn: data.status === "left" ? data.leftOn : null,
    };
    if (isAdmin || isSelf) patch.about = data.about;
    if (patch.birthDate) {
      patch.birthYear = Number(patch.birthDate.slice(0, 4));
    } else {
      patch.birthYear = null;
    }

    const result = await withTransaction(async (tx) => {
      const outcome = await updateEmployeeRecord(tx, id, auth.user.id, patch, expectedUpdatedAt);
      if (outcome === "ok" && data.status === "left") await revokeAllRefreshTokensForUser(tx, id);
      return outcome;
    });
    if (result === "not_found") return fail("Không tìm thấy hồ sơ.");
    if (result === "conflict") return fail("Hồ sơ vừa được người khác cập nhật. Hãy tải lại trang rồi sửa lại.");
    revalidate();
    return { status: "ok", message: "Đã lưu thay đổi." };
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Email này đã được dùng cho một tài khoản khác.");
    logApiError("Failed to save employee dialog", error);
    return fail("Không thể lưu. Vui lòng thử lại.");
  }
}

export async function removeEmployeeAvatar(id: string): Promise<ActionResult> {
  const auth = await requireHr();
  if (!auth) return DENIED;
  if (!UUID_RE.test(id)) return fail("Yêu cầu không hợp lệ.");

  try {
    const record = await getEmployeeRecord(getPool(), id);
    if (!record) return fail("Không tìm thấy hồ sơ.");
    if (!record.avatarKey) return { status: "ok", message: "Không có ảnh để xoá." };
    await withTransaction(async (tx) => {
      await tx.query(
        "UPDATE employee_profiles SET avatar_key = NULL, updated_at = now() WHERE user_id = $1",
        [id],
      );
      await logEmployeeChange(tx, id, auth.user.id, "avatar", record.avatarKey, null);
    });
    revalidate();
    return { status: "ok", message: "Đã xoá ảnh." };
  } catch (error) {
    logApiError("Failed to remove employee avatar", error);
    return fail("Không thể xoá ảnh. Vui lòng thử lại.");
  }
}

export async function uploadEmployeeAvatar(id: string, formData: FormData): Promise<ActionResult> {
  const auth = await requireHr();
  if (!auth) return DENIED;
  const file = formData.get("avatar");
  if (!UUID_RE.test(id) || !(file instanceof File) || file.size === 0) return fail("Vui lòng chọn ảnh.");
  if (file.size > MAX_AVATAR_BYTES) return fail("Ảnh quá lớn (tối đa 750 KB).");

  let bytes: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 16_000_000 });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) return fail("Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
    bytes = await image.rotate().resize(800, 800, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
  } catch {
    return fail("Không đọc được ảnh này.");
  }

  try {
    const record = await getEmployeeRecord(getPool(), id);
    if (!record) return fail("Không tìm thấy hồ sơ.");
    const avatarKey = `employee-avatars/${id}/${randomUUID()}.webp`;
    await uploadObject(avatarKey, bytes, "image/webp");
    await withTransaction(async (tx) => {
      await tx.query(
        `INSERT INTO employee_profiles (user_id, avatar_key) VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE SET avatar_key = EXCLUDED.avatar_key, updated_at = now()`,
        [id, avatarKey],
      );
      await logEmployeeChange(tx, id, auth.user.id, "avatar", record.avatarKey, avatarKey);
    });
    revalidate();
    return { status: "ok", message: "Đã cập nhật ảnh.", id: employeeAvatarUrl(id, avatarKey) ?? undefined };
  } catch (error) {
    logApiError("Failed to upload employee avatar", error);
    return fail("Không thể tải ảnh lên. Vui lòng thử lại.");
  }
}
