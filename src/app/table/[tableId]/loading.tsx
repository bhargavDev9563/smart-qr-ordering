export default function TableMenuLoading() {
  return (
    <main className="min-h-screen bg-background pb-32">
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/90 px-4 py-4">
        <div className="mx-auto h-8 max-w-2xl animate-pulse rounded-lg bg-surface" />
      </header>
      <div className="mx-auto max-w-2xl space-y-3 px-4 pt-6">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
    </main>
  );
}
