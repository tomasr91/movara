/** Routevorm zonder kaartdienst, zodat je locaties je database niet verlaten. */
export function RouteMap({ points, color }: { points: [number, number][]; color: string }) {
  const lat = points.map((p) => p[0]), lon = points.map((p) => p[1]), minLat = Math.min(...lat), maxLat = Math.max(...lat), minLon = Math.min(...lon), maxLon = Math.max(...lon), k = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
  const w = (maxLon - minLon) * k || 1e-6, h = maxLat - minLat || 1e-6, f = 300 / Math.max(w, h), W = w * f + 24, H = h * f + 24;
  const xy = points.map(([a, o]) => [12 + (o - minLon) * k * f, 12 + (maxLat - a) * f]);
  return (
    <div className="grid place-items-center rounded-2xl border bg-card p-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="max-h-80 w-full" role="img" aria-label="Vorm van de route, noorden is boven">
        <polyline points={xy.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ")} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <circle cx={xy[0][0]} cy={xy[0][1]} r="6" fill="var(--card)" stroke={color} strokeWidth="3" /><circle cx={xy.at(-1)![0]} cy={xy.at(-1)![1]} r="5" fill="var(--fg)" />
      </svg>
      <p className="mt-2 text-2xs text-fg-3">Open rondje is de start, zwart is de finish. Noorden is boven.</p>
    </div>
  );
}
