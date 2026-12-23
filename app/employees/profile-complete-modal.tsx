"use client";

import { useId, useRef, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { PROVINCES } from "@/lib/provinces";
import { signOut } from "@/app/auth/actions";
import { updateRequiredProfile } from "./actions";

export type ProfileCompleteModalProps = {
  initial: {
    displayName: string | null;
    birthDate: string | null;
    phone: string | null;
    hometown: string | null;
  };
};

function isoToDisplay(iso: string | null): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return "";
  return `${d}/${m}/${y}`;
}

function displayToIso(display: string): string | null {
  const match = display.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const [, d, m, y] = match;
  const pad = (n: string) => n.padStart(2, "0");
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function ProfileCompleteModal({ initial }: ProfileCompleteModalProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  const [displayName, setDisplayName] = useState(initial.displayName ?? "");
  const [birthDate, setBirthDate] = useState(isoToDisplay(initial.birthDate));
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [hometown, setHometown] = useState(initial.hometown ?? "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const router = useRouter();

  useEffect(() => {
    const first = ref.current?.querySelector<HTMLElement>("input, select");
    first?.focus();
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const iso = displayToIso(birthDate.trim());
    if (!iso) {
      setError("Nhập ngày sinh theo định dạng DD/MM/YYYY.");
      return;
    }

    const fd = new FormData();
    fd.set("displayName", displayName.trim());
    fd.set("birthDate", iso);
    fd.set("phone", phone.trim());
    fd.set("hometown", hometown);

    setLoading(true);
    try {
      const result = await updateRequiredProfile(fd);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    await signOut();
  }

  return (
    <div className="sh-backdrop" style={{ zIndex: 9999 }}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="sh-dialog"
        style={{ width: 480, maxWidth: "calc(100vw - 32px)" }}
      >
        <div className="sh-dialog__head">
          <div>
            <h2 id={titleId} className="sh-dialog__title">Hoàn thiện hồ sơ</h2>
            <div className="sh-dialog__desc">
              Bổ sung thông tin để tiếp tục sử dụng SmartHire.
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="sh-dialog__body" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {error && (
              <div role="alert" className="sh-banner sh-banner--danger" style={{ marginBottom: 0 }}>
                {error}
              </div>
            )}

            <div className="sh-field">
              <label className="sh-field__label" htmlFor="rc-name">Họ tên</label>
              <div className="sh-input">
                <input
                  id="rc-name"
                  name="displayName"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                  disabled={loading}
                  autoComplete="name"
                />
              </div>
            </div>

            <div className="sh-field">
              <label className="sh-field__label" htmlFor="rc-dob">Ngày sinh</label>
              <div className="sh-input">
                <input
                  id="rc-dob"
                  name="birthDate"
                  type="text"
                  placeholder="DD/MM/YYYY"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  required
                  disabled={loading}
                  inputMode="numeric"
                />
              </div>
              <span className="sh-field__hint">Đồng nghiệp chỉ thấy năm sinh</span>
            </div>

            <div className="sh-field">
              <label className="sh-field__label" htmlFor="rc-phone">Số điện thoại</label>
              <div className="sh-input">
                <input
                  id="rc-phone"
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  disabled={loading}
                  autoComplete="tel"
                />
              </div>
            </div>

            <div className="sh-field">
              <label className="sh-field__label" htmlFor="rc-hometown">Quê quán</label>
              <div className="sh-input">
                <select
                  id="rc-hometown"
                  name="hometown"
                  value={hometown}
                  onChange={(e) => setHometown(e.target.value)}
                  required
                  disabled={loading}
                >
                  <option value="">— Chọn tỉnh/thành phố —</option>
                  {PROVINCES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="sh-dialog__foot">
            <button
              type="button"
              className="sh-btn sh-btn--secondary"
              onClick={handleSignOut}
              disabled={loading || signingOut}
              aria-busy={signingOut || undefined}
            >
              Đăng xuất
            </button>
            <button
              type="submit"
              className="sh-btn sh-btn--primary"
              disabled={loading || signingOut}
              aria-busy={loading || undefined}
            >
              Lưu và tiếp tục
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
