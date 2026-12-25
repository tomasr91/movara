import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [...next, ...ts, { ignores: ["dist/**", "dist-demo/**", "web/public/**", ".next/**", "drizzle/**", "next-env.d.ts"] }];
export default config;
