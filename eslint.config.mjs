import hooks from "eslint-plugin-react-hooks";
import ts from "typescript-eslint";

export default ts.config({ ignores: ["dist/**", "web/public/**", "drizzle/**", "data-repo/verslag.mjs"] }, ts.configs.recommended, hooks.configs.flat["recommended-latest"],
  { rules: { "@typescript-eslint/no-unused-vars": ["error", { args: "after-used", argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }] } });
