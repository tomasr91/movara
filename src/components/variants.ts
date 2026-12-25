/** Kleine typeveilige variantenhelper, zelfde idee als class-variance-authority. */
export function cva<T extends Record<string, Record<string, string>>>(base: string, variants: T, defaults: { [K in keyof T]: keyof T[K] }) {
  return (props: { [K in keyof T]?: keyof T[K] } = {}) => [base, ...Object.keys(variants).map((k) => variants[k][(props[k] ?? defaults[k]) as string])].join(" ");
}
