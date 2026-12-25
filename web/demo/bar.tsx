export const APP_URL = "https://tomasr91.github.io/movara/";
export function DemoBar() {
  return <div className="flex items-center justify-between gap-3 bg-fg px-4 py-2 text-sm text-bg sm:px-6"><span><strong className="font-semibold">Demo-gegevens.</strong> <span className="opacity-80 max-sm:hidden">Alles is verzonnen en na sluiten begint de demo opnieuw.</span></span><a href={APP_URL} target="_blank" rel="noreferrer" className="shrink-0 py-1 font-medium underline underline-offset-4">Naar de echte app</a></div>;
}
