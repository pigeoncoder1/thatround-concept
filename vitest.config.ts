/**
 * Test setup the builder copies into each prototype root, with test/ next to it.
 * Add to package.json: "scripts": { "test": "vitest run" } and devDependency "vitest".
 * Run from the repo root: npm --prefix prototypes/<slug> run test
 */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // Match tsconfig "paths": "@/*" → "./*". Use "./src/" if the app has a src directory.
      { find: /^@\//, replacement: here("./") },
      // `server-only` throws outside React Server Components; tests run in plain Node.
      { find: /^server-only$/, replacement: here("./test/server-only-stub.ts") },
    ],
  },
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    restoreMocks: true,
    unstubEnvs: true,
  },
});
