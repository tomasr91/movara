import { APP_ID } from "../app-id";
/** Alleen gebruikt voor de demo-stand: die onthoudt dit toestel zelf. */
const key = (n: string) => `${APP_ID}:${n}`;
export const cookies = async () => ({
  get: (name: string) => { const value = localStorage.getItem(key(name)); return value === null ? undefined : { name, value }; },
  set: (name: string, value: string) => { localStorage.setItem(key(name), value); },
  delete: (name: string) => { localStorage.removeItem(key(name)); },
});
