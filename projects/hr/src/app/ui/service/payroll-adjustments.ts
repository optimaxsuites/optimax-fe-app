/*
 * Checks before adding a one-off pay adjustment (ad-hoc, payroll correction) for an employee and month.
 * Plain functions, shared by the Ad-hoc and Payroll Correction screens so both apply the same rules:
 *
 *  - Locked month: once a month's payroll run is approved (or paid), adjustments for that month would
 *    never be paid. They must go into a later month instead.
 *  - Duplicate: the same employee already has an adjustment for that month with the same direction,
 *    amount and reason. Saving it again would pay or deduct twice.
 *  - Bigger than pay: a deduction larger than the employee's net pay for the month would leave nothing
 *    (or less than nothing) to pay. Allowed only when the admin confirms it.
 */

export type AdjustmentOperation = 'ADDITION' | 'DEDUCTION';

export interface AdjustmentCandidate {
  employeeId: number | string;
  operationType: AdjustmentOperation;
  amount: number;
  periodMonth: number;
  periodYear: number;
  reason: string;
}

const LOCKED_STATUSES = ['APPROVED', 'COMPLETED', 'PAID', 'DISBURSED', 'CLOSED'];

const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const norm = (v: any) => String(v ?? '').trim().toLowerCase();

export function adjustmentEmployeeId(record: any): string {
  return String(record?.employee?.id ?? record?.employeeId ?? '');
}

/** A run's approval status, upper-cased: the approval instance's when there is one. */
export function runStatus(run: any): string {
  return String(run?.payrollApprovalInstance?.status || run?.status || '').toUpperCase();
}

/** The payroll run for a month (1–12) and year, if one has been generated. */
export function findRun(runs: any[], month: number, year: number): any | null {
  return (runs || []).find(r => num(r?.month) === num(month) && num(r?.year) === num(year)) ?? null;
}

/** True when the month's payroll run is approved or paid, so a new adjustment for it would not be paid. */
export function isMonthLocked(runs: any[], month: number, year: number): boolean {
  const run = findRun(runs, month, year);
  return !!run && LOCKED_STATUSES.includes(runStatus(run));
}

/** True when `existing` already holds this adjustment: same employee, month, direction, amount and reason. */
export function isDuplicateAdjustment(existing: any[], c: AdjustmentCandidate): boolean {
  return (existing || []).some(r =>
    adjustmentEmployeeId(r) === String(c.employeeId)
    && num(r?.periodMonth) === num(c.periodMonth)
    && num(r?.periodYear) === num(c.periodYear)
    && String(r?.operationType || '').toUpperCase() === c.operationType
    && Math.abs(num(r?.amount) - num(c.amount)) < 0.005
    && norm(r?.reason) === norm(c.reason)
  );
}

/**
 * The employee's net pay to compare a deduction against: that month's run if it has been generated,
 * otherwise their most recent run. Null when the employee has never been in a run.
 */
export function referenceNetPay(runs: any[], employeeId: number | string, month: number, year: number): number | null {
  const rowOf = (run: any) => (run?.employees || []).find((row: any) =>
    String(row?.employee?.id ?? row?.employeeId ?? '') === String(employeeId));
  const sameMonth = rowOf(findRun(runs, month, year));
  if (sameMonth) return num(sameMonth.netPayable);
  const latest = [...(runs || [])]
    .sort((a, b) => (num(b?.year) - num(a?.year)) || (num(b?.month) - num(a?.month)))
    .map(rowOf)
    .find(Boolean);
  return latest ? num(latest.netPayable) : null;
}

/**
 * This month's deductions already recorded for the employee in `existing` (pending ones included),
 * so several fines in one month are compared against pay together, not one at a time.
 */
export function pendingDeductions(existing: any[], employeeId: number | string, month: number, year: number): number {
  return (existing || [])
    .filter(r => adjustmentEmployeeId(r) === String(employeeId)
      && num(r?.periodMonth) === num(month) && num(r?.periodYear) === num(year)
      && String(r?.operationType || '').toUpperCase() === 'DEDUCTION'
      && !r?.applied)
    .reduce((t, r) => t + num(r?.amount), 0);
}
