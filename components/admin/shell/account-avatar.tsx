"use client";

import Image from "next/image";
import { createContext, useContext, useState } from "react";

export const AccountIdentityContext = createContext<{ avatar?: string; displayName?: string }>({});

export function useAccountName(email: string) {
  return useContext(AccountIdentityContext).displayName ?? email.split("@")[0];
}

export function AccountAvatar({ initials }: { initials: string }) {
  const { avatar } = useContext(AccountIdentityContext);
  const [failed, setFailed] = useState<string>();
  if (!avatar || avatar === failed) return initials;

  return (
    <Image
      src={avatar}
      alt=""
      width={34}
      height={34}
      unoptimized
      className="h-full w-full rounded-full object-cover"
      onError={() => setFailed(avatar)}
    />
  );
}
