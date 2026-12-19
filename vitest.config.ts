import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tes/**/*.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text", "lcov"],
      thresholds: { lines: 85, functions: 85, branches: 85, statements: 85 },
    },
  },
});
