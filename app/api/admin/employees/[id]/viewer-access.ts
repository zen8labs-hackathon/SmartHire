// The viewer is Admin/HR, or has an HR record that is not "left".
export const employeeViewerAccessSql = `(
  viewer.role IN ('admin', 'hr')
  OR EXISTS (
    SELECT 1 FROM employee_profiles viewer_profile
    WHERE viewer_profile.user_id = viewer.id AND viewer_profile.employment_status <> 'left'
  )
)`;
