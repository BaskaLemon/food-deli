import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

const config: Config = {
  // API route handlers run on the server, so Node is the default environment.
  // Browser-only modules opt into jsdom with a `@jest-environment jsdom` docblock.
  testEnvironment: "node",
  testMatch: ["<rootDir>/tests/unit/**/*.test.ts"],
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/$1" },
  setupFiles: ["<rootDir>/tests/unit/setup-env.ts"],
  collectCoverageFrom: ["lib/**/*.ts", "app/api/**/*.ts", "!lib/prisma.ts", "!lib/mailer.ts"],
  coverageProvider: "v8",
};

export default createJestConfig(config);
