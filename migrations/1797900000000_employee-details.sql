-- Up Migration
ALTER TABLE employee_profiles
  ADD COLUMN full_name varchar(120),
  ADD COLUMN profile_photo_key text;

-- Down Migration
ALTER TABLE employee_profiles
  DROP COLUMN profile_photo_key,
  DROP COLUMN full_name;
