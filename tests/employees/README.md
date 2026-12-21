# Employees tests

Run from the repository root after installing the application's dependencies.

## Browser

Install Google Chrome and use Node 22 or later. The test dependencies are local
to this folder. No SmartHire server or database is needed.

```sh
npm ci --prefix tests/employees
npm test --prefix tests/employees
```

Each scenario runs on Table and Card. The suite bundles the real directory,
controls and styles in memory. The viewer, data, action response, Next.js
refresh and toast delivery are simulated. The browser never sends a real
deletion. Use the integration suite below for actual database effects.

## PostgreSQL

Point EMPLOYEES_TEST_DATABASE_URL at a **test database** with schema creation
privileges. The suite requires PostgreSQL 13 or newer.

```sh
EMPLOYEES_TEST_DATABASE_URL=postgresql://localhost/smarthire_test npm test -- --config app/api/admin/employees/vitest.config.mjs
```

The deletion tests run the real directory query, server action and transactions
in a unique schema removed after the run. Two independent connections can
confirm a deletion concurrently. Sign-in after deletion uses the application
callback with a simulated company identity provider. Next.js cache invalidation
is checked through a spy. The same command includes profile and avatar access tests.

Employee Details uses a separate test schema. The suite runs the SQL migration
up, down and up again against a populated profile. It checks the existing
Profile Settings and View Profile reads, signed sessions, role and ownership
rules, and the use of the owner’s avatar and display name. Browser coverage
includes opening the filtered deck from both layouts, read-only access even
with stale permission flags, missing data, year-only samples, broken images,
wheel, touch and keyboard navigation, mobile layout and long profiles.
No sample file or employee data is required for these tests.
