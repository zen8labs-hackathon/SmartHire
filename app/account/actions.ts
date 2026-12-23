"use server";

import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";

import { getRequestAuth } from "@/lib/admin/request-auth";
import { hashPassword } from "@/lib/auth/password";
import { getPool, withTransaction } from "@/lib/db/config/client";
import { listChapters } from "@/lib/db/chapters";
import { revokeAllRefreshTokensForUser } from "@/lib/db/refresh-tokens";
import { getPublicUserById, updateUser, type ProfileRole } from "@/lib/db/users";
import { employeeAvatarUrl, MAX_AVATAR_BYTES } from "@/lib/employee-avatar";
import { logEmployeeChange } from "@/lib/db/employee-records";
import { PROVINCES } from "@/lib/provinces";
import { logApiError } from "@/lib/logger";
import { deleteObject, uploadObject } from "@/lib/storage/s3";

const roleLabels = {
  admin: "Admin",
  hr: "HR",
  recruiter: "Recruiter",
  none: "Employees",
} satisfies Record<ProfileRole, string>;

export type MyProfileFormState = { error?: string; message?: string } | null;

export type MyProfileDetails = {
  username: string;
  displayName: string;
  role: string;
  headedChapterNames: string[];
  avatar?: string;
  employeeProfile: {
    birthDate: string | null;
    hometown: string | null;
    about: string | null;
    phone: string | null;
  };
};

/** For the "My Account" modal -- the signed-in user's own profile summary. */
export async function getMyProfileDetails(): Promise<MyProfileDetails | null> {
  const { user, access } = await getRequestAuth();
  if (!user || !access) return null;

  const db = getPool();
  const [current, chapters, employeeProfileResult] =
    await Promise.all([
      getPublicUserById(db, user.id),
      listChapters(db),
      db.query<
        MyProfileDetails["employeeProfile"] & { avatarKey: string | null; displayName: string | null }
      >(
        `SELECT to_char(birth_date, 'YYYY-MM-DD') AS "birthDate",
            hometown, about, phone, avatar_key AS "avatarKey", display_name AS "displayName"
     FROM employee_profiles
     WHERE user_id = $1`,
        [user.id],
      ),
    ]);
  const profile = employeeProfileResult.rows[0];
  const headedChapterNames = chapters
    .filter((chapter) => access.headedChapterIds.includes(chapter.id))
    .map((chapter) => chapter.name);

  return {
    username: current?.username ?? "",
    displayName: profile?.displayName ?? current?.username ?? "",
    role: roleLabels[access.role],
    headedChapterNames,
    avatar: employeeAvatarUrl(user.id, profile?.avatarKey ?? null),
    employeeProfile: {
      birthDate: profile?.birthDate ?? null,
      hometown: profile?.hometown ?? null,
      about: profile?.about ?? null,
      phone: profile?.phone ?? null,
    },
  };
}

export async function getMyAccountIdentity(): Promise<{ avatar?: string; displayName?: string }> {
  const { user } = await getRequestAuth();
  if (!user) return {};

  try {
    const { rows } = await getPool().query<{ avatar_key: string | null; display_name: string | null }>(
      "SELECT avatar_key, display_name FROM employee_profiles WHERE user_id = $1",
      [user.id],
    );
    return {
      avatar: employeeAvatarUrl(user.id, rows[0]?.avatar_key ?? null),
      displayName: rows[0]?.display_name ?? undefined,
    };
  } catch (error) {
    logApiError("Failed to load account identity", error);
    return {};
  }
}

export async function getMyAvatar(): Promise<string | undefined> {
  return (await getMyAccountIdentity()).avatar;
}

export async function removeMyAvatar(
  displayedAvatar: string,
): Promise<{ error: string } | { avatar: undefined; message: string }> {
  const { user } = await getRequestAuth();
  if (!user) return { error: "Not authenticated." };

  try {
    const key = await withTransaction(async (db) => {
      const { rows } = await db.query<{ avatar_key: string | null }>(
        "SELECT avatar_key FROM employee_profiles WHERE user_id = $1 FOR UPDATE",
        [user.id],
      );
      const current = rows[0]?.avatar_key;
      if (!current) return null;
      // A different tab may already have replaced the displayed photo.
      if (employeeAvatarUrl(user.id, current) !== displayedAvatar) return false;
      await db.query(
        "UPDATE employee_profiles SET avatar_key = NULL, updated_at = now() WHERE user_id = $1",
        [user.id],
      );
      return current;
    });

    if (key === false) {
      return { error: "Your avatar changed. Reopen Profile Settings and try again." };
    }
    // Only clean up an owned object after the profile update has committed.
    if (key?.startsWith(`employee-avatars/${user.id}/`)) {
      try {
        await deleteObject(key);
      } catch (error) {
        logApiError("Failed to clean up removed avatar", error);
      }
    }
    return { avatar: undefined, message: "Avatar removed." };
  } catch (error) {
    logApiError("Failed to remove employee avatar", error);
    return { error: "Could not remove your avatar. Please try again." };
  }
}

export async function updateMyAvatar(
  formData: FormData,
): Promise<{ error: string } | { avatar: string; message: string }> {
  const { user } = await getRequestAuth();
  if (!user) return { error: "Not authenticated." };

  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a photo first." };
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return { error: "Choose a photo up to 750 KB." };
  }

  let bytes: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), {
      limitInputPixels: 16_000_000,
    });
    const { format } = await image.metadata();

    if (format !== "jpeg" && format !== "png" && format !== "webp") {
      return { error: "Choose a JPEG, PNG, or WebP image." };
    }

    bytes = await image
      .rotate()
      .resize(800, 800, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();
  } catch {
    return {
      error: "This photo could not be processed. Choose another image.",
    };
  }

  const avatarKey = `employee-avatars/${user.id}/${randomUUID()}.webp`;

  try {
    await uploadObject(avatarKey, bytes, "image/webp");

    await getPool().query(
      `INSERT INTO employee_profiles (user_id, avatar_key)
       VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE
       SET avatar_key = EXCLUDED.avatar_key, updated_at = now()`,
      [user.id, avatarKey],
    );
  } catch (error) {
    logApiError("Failed to save employee avatar", error);
    return { error: "Could not save your avatar. Please try again." };
  }

  return {
    avatar: employeeAvatarUrl(user.id, avatarKey)!,
    message: "Avatar updated successfully!",
  };
}

// Display names are labels. The unique users.username is still used by recruiting workflows.
export async function updateMyDisplayName(
  name: string,
): Promise<{ displayName: string } | { error: string }> {
  const { user, access } = await getRequestAuth();
  if (!user || !access) return { error: "Not authenticated." };
  if (typeof name !== "string") return { error: "Enter a display name." };

  const displayName = name.trim();
  try {
    await getPool().query(
      `INSERT INTO employee_profiles (user_id, display_name)
       VALUES ($1, $2)
       ON CONFLICT (user_id) DO UPDATE SET
         display_name = EXCLUDED.display_name, updated_at = now()`,
      [user.id, displayName || null],
    );
    return { displayName: displayName || access.username };
  } catch (error) {
    logApiError("Failed to save display name", error);
    return { error: "Could not save your display name. Please try again." };
  }
}

/**
 * Self-service password change. Revokes every outstanding refresh token
 * (other-device sessions won't survive their next refresh); the caller's
 * *own* access token, if any, still rides out its own short TTL like any
 * other revoke -- see `ACCESS_TOKEN_TTL_SECONDS`.
 */
export async function updateMyPassword(
  newPassword: string,
): Promise<MyProfileFormState> {
  const { user } = await getRequestAuth();
  if (!user) return { error: "Not authenticated." };

  if (newPassword.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const passwordHash = await hashPassword(newPassword);
  const db = getPool();
  await updateUser(db, user.id, { passwordHash });
  await revokeAllRefreshTokensForUser(db, user.id);

  return { message: "Password changed successfully!" };
}

type ProfileRow = MyProfileDetails["employeeProfile"] & { birthYear: number | null };

const PROFILE_COLUMNS = `to_char(birth_date, 'YYYY-MM-DD') AS "birthDate",
  birth_year AS "birthYear", hometown, about, phone`;

const employeeProfileSchema = z.object({
  birthDate: z.union([z.literal(""), z.iso.date()]),
  hometown: z
    .string()
    .refine(
      (value) => value === "" || (PROVINCES as readonly string[]).includes(value),
      "Choose a valid hometown.",
    ),
  about: z.string().trim().max(500),
  phone: z
    .string()
    .trim()
    .max(32)
    .refine(
      (value) =>
        value === "" || (/^\+?[\d ()-]+$/.test(value) && /\d/.test(value)),
      "Enter a valid phone number.",
    ),
});

export async function updateMyEmployeeProfile(formData: FormData): Promise<
  | { error: string }
  | {
      message: string;
      employeeProfile: MyProfileDetails["employeeProfile"];
    }
> {
  const { user } = await getRequestAuth();
  if (!user) return { error: "Not authenticated." };

  const parsed = employeeProfileSchema.safeParse({
    birthDate: formData.get("birthDate"),
    hometown: formData.get("hometown") ?? "",
    about: formData.get("about"),
    phone: formData.get("phone"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid profile." };
  }

  const { birthDate, hometown, about, phone } = parsed.data;
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date());

  if (birthDate && (birthDate.startsWith("0000") || birthDate > today)) {
    return { error: "Enter a valid birth date that is today or earlier." };
  }

  const employeeProfile = await withTransaction(async (db) => {
    const {
      rows: [before],
    } = await db.query<ProfileRow>(
      `SELECT ${PROFILE_COLUMNS} FROM employee_profiles
       WHERE user_id = $1 FOR UPDATE`,
      [user.id],
    );
    // An empty birth date keeps the birth year that HR recorded.
    const {
      rows: [after],
    } = await db.query<ProfileRow>(
      `INSERT INTO employee_profiles (user_id, birth_date, birth_year, hometown, about, phone)
       VALUES ($1, $2::date, extract(year FROM $2::date)::int, $3, $4, $5)
       ON CONFLICT (user_id) DO UPDATE SET
         birth_date = EXCLUDED.birth_date,
         birth_year = COALESCE(EXCLUDED.birth_year, employee_profiles.birth_year),
         hometown = EXCLUDED.hometown,
         about = EXCLUDED.about,
         phone = EXCLUDED.phone,
         updated_at = now()
       RETURNING ${PROFILE_COLUMNS}`,
      [user.id, birthDate || null, hometown || null, about || null, phone || null],
    );
    for (const field of ["birthDate", "birthYear", "hometown", "about", "phone"] as const) {
      await logEmployeeChange(db, user.id, user.id, field, before?.[field] ?? null, after[field]);
    }
    return {
      birthDate: after.birthDate,
      hometown: after.hometown,
      about: after.about,
      phone: after.phone,
    };
  });

  return { message: "Profile updated successfully!", employeeProfile };
}
