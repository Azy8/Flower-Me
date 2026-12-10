/** Blooming-flower loading indicator; transparent so it sits on whatever background the page has. */
export function Loading() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <div role="status" className="flex h-16 items-center gap-3">
        {[0, 0.4, 0.8].map((delay) => (
          <span key={delay} aria-hidden="true" className="animate-bloom inline-block text-4xl" style={{ animationDelay: `${delay}s` }}>
            🌸
          </span>
        ))}
        <span className="sr-only">ກຳລັງໂຫຼດ…</span>
      </div>
    </main>
  );
}
