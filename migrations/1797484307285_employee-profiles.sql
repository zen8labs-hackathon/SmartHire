-- Up Migration
ALTER TABLE users
  ADD COLUMN first_company_sign_in_at timestamptz;
CREATE TABLE employee_profiles (
  user_id uuid PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  employment_type text CHECK (employment_type IN ('full_time', 'intern')),
  birth_date date,
  about text,
  phone text,
  avatar_key text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Down Migration
DROP TABLE employee_profiles;
ALTER TABLE users
  DROP COLUMN first_company_sign_in_at;
