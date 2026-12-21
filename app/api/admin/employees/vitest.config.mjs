// EMPLOYEES_TEST_DATABASE_URL=... npm test -- --config app/api/admin/employees/vitest.config.mjs
import { resolve } from "node:path";

const config = {
  resolve: { alias: { "@": resolve(process.cwd()) } },
  test: { include: ["app/api/admin/employees/**/*.integration.ts"] },
};

export default config;
