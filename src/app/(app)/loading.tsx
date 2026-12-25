export default function Loading() {
  return (
    <div role="status" aria-label="Laden">
      <div className="mb-6 h-9 w-44 rounded-lg bg-raised" /><div className="h-44 rounded-2xl bg-raised" />
      <div className="mt-4 grid gap-4 sm:grid-cols-2"><div className="h-32 rounded-2xl bg-raised" /><div className="h-32 rounded-2xl bg-raised" /></div>
    </div>
  );
}
