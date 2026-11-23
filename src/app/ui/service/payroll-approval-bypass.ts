/*
 * TEMPORARY: payroll approval is switched off while the backend approval workflow is being fixed.
 *
 * With PAYROLL_APPROVAL_BYPASS = true, a generated payroll run can go straight to the next steps
 * (bank file, disbursement, statutory schedules, emailing payslips, recording loan and coop
 * repayments, posting to Finance) without being approved first. This applies to everyone once it is
 * deployed.
 *
 * Nothing about approval is deleted: the server still holds each run's real approval status, the
 * Approve button and approval history still show, and a run nobody approved can still be regenerated
 * or deleted to correct it.
 *
 * To turn approval back on: set PAYROLL_APPROVAL_BYPASS to false and deploy. To remove this for good,
 * delete this file and its uses (search for isRunReleased and PAYROLL_APPROVAL_BYPASS).
 */
export const PAYROLL_APPROVAL_BYPASS = true;

const APPROVED_STATUSES = ['APPROVED', 'COMPLETED', 'PAID'];

function status(run: any): string {
  return String(run?.payrollApprovalInstance?.status || run?.status || '').toUpperCase();
}

/** The run is really approved on the server. */
export function isRunApproved(run: any): boolean {
  return APPROVED_STATUSES.includes(status(run));
}

/**
 * The run can go on to payment steps: approved, or (while approval is switched off) any generated run
 * with employees in it that an approver hasn't rejected.
 */
export function isRunReleased(run: any): boolean {
  if (isRunApproved(run)) return true;
  if (!PAYROLL_APPROVAL_BYPASS) return false;
  return (run?.employees?.length ?? 0) > 0 && status(run) !== 'REJECTED';
}
