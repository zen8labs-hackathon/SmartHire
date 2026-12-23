import { useEffect, type InputHTMLAttributes, type ReactNode } from "react";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-caption">
      <span className="text-muted">{label}</span>
      {children}
      {hint ? <span className="text-muted">{hint}</span> : null}
    </label>
  );
}

export const inputClass = "w-full rounded-md border bg-transparent px-3 py-2 text-sm disabled:opacity-60";

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={inputClass} />;
}

export function GroupCard({ title, dirty, saving, error, onSave, readOnly, children }: {
  title: string; dirty: boolean; saving: boolean; error: string | null; onSave: () => void; readOnly?: boolean; children: ReactNode;
}) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <form
      className="sh-card flex flex-col gap-4 p-5"
      onSubmit={(e) => { e.preventDefault(); onSave(); }}
    >
      <h2 className="text-base font-semibold">{title}</h2>
      <fieldset disabled={readOnly || saving} className="grid gap-4 md:grid-cols-2">{children}</fieldset>
      {error ? <p role="alert" className="text-caption text-danger">{error}</p> : null}
      {readOnly ? null : (
        <div className="flex justify-end">
          <button type="submit" disabled={!dirty || saving} className="rounded-md border px-4 py-2 text-sm font-medium disabled:opacity-50">
            {saving ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      )}
    </form>
  );
}
