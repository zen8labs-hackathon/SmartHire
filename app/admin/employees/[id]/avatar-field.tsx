"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { useToast } from "@/components/admin/toast-provider";
import { Button } from "@/components/ui";
import { employeeAvatarUrl } from "@/lib/employee-avatar";

import { uploadEmployeeAvatar } from "../actions";
import { EmployeeAvatar } from "../employee-profile";

const SIZE = 800;

// Center-crop to a square and re-encode, so the upload stays under the size cap.
async function toSquareJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d")!;
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode"))), "image/jpeg", 0.85),
  );
}

export function AvatarField({ id, name, avatarKey }: { id: string; name: string; avatarKey: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();

  async function upload(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Chỉ nhận ảnh JPEG, PNG hoặc WebP.");
      return;
    }
    setBusy(true);
    try {
      const data = new FormData();
      data.set("avatar", await toSquareJpeg(file), "avatar.jpg");
      const result = await uploadEmployeeAvatar(id, data);
      if (result.status === "ok") {
        toast.success(result.message);
        router.refresh();
      } else toast.error(result.message);
    } catch {
      toast.error("Không tải được ảnh. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-4">
      <EmployeeAvatar
        person={{ username: name, avatar: (avatarKey ? employeeAvatarUrl(id, avatarKey) : null) ?? undefined }}
        size={72}
      />
      <Button type="button" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
        {busy ? "Đang tải…" : "Đổi ảnh"}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
          event.target.value = "";
        }}
      />
    </div>
  );
}
