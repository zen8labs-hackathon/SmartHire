-- Up Migration

ALTER TABLE employee_profiles
  ADD COLUMN hometown text,
  ADD COLUMN job_title text,
  ADD COLUMN birth_year integer CHECK (birth_year BETWEEN 1900 AND 2100),
  ADD COLUMN joined_on date,
  ADD COLUMN left_on date,
  ADD COLUMN employment_status text NOT NULL DEFAULT 'working'
    CHECK (employment_status IN ('working', 'on_leave', 'left'));

-- Every account that has signed in with the company account gets an HR record.
INSERT INTO employee_profiles (user_id)
SELECT id FROM users
WHERE first_company_sign_in_at IS NOT NULL AND deleted_at IS NULL
ON CONFLICT (user_id) DO NOTHING;

ALTER TABLE employee_profiles DROP COLUMN employment_type;

CREATE TABLE employee_profile_changes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  subject_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  editor_id uuid REFERENCES users (id) ON DELETE SET NULL,
  field text NOT NULL,
  old_value text,
  new_value text,
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX employee_profile_changes_subject_idx
  ON employee_profile_changes (subject_id, changed_at DESC);

-- Down Migration

DROP TABLE employee_profile_changes;

ALTER TABLE employee_profiles
  ADD COLUMN employment_type text CHECK (employment_type IN ('full_time', 'intern')),
  DROP COLUMN hometown,
  DROP COLUMN job_title,
  DROP COLUMN birth_year,
  DROP COLUMN joined_on,
  DROP COLUMN left_on,
  DROP COLUMN employment_status;
