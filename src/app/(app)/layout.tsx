import { Shell } from "@/components/nav";
import { getContext } from "@/server/context";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  return <Shell isDemo={(await getContext()).isDemo}>{children}</Shell>;
}
