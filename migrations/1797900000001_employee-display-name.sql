-- Up Migration
ALTER TABLE employee_profiles ADD COLUMN display_name text;

-- Down Migration
ALTER TABLE employee_profiles DROP COLUMN display_name;
