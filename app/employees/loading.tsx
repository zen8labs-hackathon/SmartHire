export default function Loading() {
  return (
    <main className="mx-auto max-w-6xl p-6" aria-busy="true" aria-label="Đang tải">
      <div className="bg-surface-subtle aspect-video animate-pulse rounded-lg" />
    </main>
  );
}
