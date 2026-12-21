export const MAX_AVATAR_BYTES = 750 * 1024;

export function employeeAvatarUrl(
  userId: string,
  avatarKey: string | null,
): string | undefined {
  if (!avatarKey) return undefined;

  const version = avatarKey.split("/").at(-1) ?? "";
  return `/api/admin/employees/${userId}/avatar?v=${encodeURIComponent(version)}`;
}
