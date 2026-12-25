"use client";
import { useSyncExternalStore } from "react";
import { Choice } from "./client";

const read = () => { try { return localStorage.getItem("movara-theme") ?? "systeem"; } catch { return "systeem"; } };
const sub = (f: () => void) => { addEventListener("movara-theme", f); return () => removeEventListener("movara-theme", f); };
export function ThemeChoice() {
  const v = useSyncExternalStore(sub, read, () => "systeem");
  return <Choice label="Thema" value={v} onChange={(t) => { try { if (t === "systeem") localStorage.removeItem("movara-theme"); else localStorage.setItem("movara-theme", t); } catch { /* geen opslag */ } dispatchEvent(new Event("movara-theme")); }} options={[{ value: "systeem", label: "Systeem" }, { value: "light", label: "Licht" }, { value: "dark", label: "Donker" }]} />;
}
