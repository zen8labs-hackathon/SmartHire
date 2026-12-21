// Both queries check the current users row, including for pre-created HR/Admin
// accounts. The target's company sign-in requirement remains independent.
export const employeeViewerAccessSql = `(
  viewer.first_company_sign_in_at IS NOT NULL
  OR viewer.role IN ('admin', 'hr')
)`;
