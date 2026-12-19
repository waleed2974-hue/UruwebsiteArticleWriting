import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

const config = [
  { ignores: [".next/**", ".next-e2e/**", "node_modules/**", ".data/**", "next-env.d.ts", "test-results/**", "playwright-report/**", "drizzle/**"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];
export default config;
