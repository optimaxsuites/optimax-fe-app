/*
 * Whether an employee in an approved payroll run should be in this month's bank payment by default,
 * and why not. Used by Payroll Disbursement; HR can override any default except a net pay of zero or less.
 *
 *  - Net pay ₦0 or less: never paid (there is nothing to pay; the run needs correcting).
 *  - ACTIVE, PROBATION, ON_LEAVE: paid. Leave is paid leave; unpaid leave is deducted by ad-hoc.
 *  - SUSPENDED, JOINING, or no status: held until HR checks and includes them.
 *  - RESIGNED, TERMINATED: held, unless their offboarding record says their last working day is in or
 *    after this payroll month (then their final salary is due, so they are included with a warning).
 *  - Anyone with an offboarding record: its last working day and outstanding loans are shown, since
 *    the run pays a full month. Loan balances are added to final pay when offboarding is completed.
 */

export const PAID_STATUSES = ['ACTIVE', 'PROBATION', 'ON_LEAVE'];
const LEAVER_STATUSES = ['RESIGNED', 'TERMINATED'];

export interface PayEligibility {
  /** Never payable: HR can't include it. */
  blocked: boolean;
  /** Included in the payment unless HR changes it. */
  payByDefault: boolean;
  /** Why it is held or blocked; empty when it's paid normally. */
  reason: string;
  /** Things to check before paying, even when included (leaver details from offboarding). */
  warnings: string[];
}

const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const naira = (v: number) => `₦${v.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** 'YYYY-MM-DD' (or [y, m, d]) → { y, m } month, or null. */
function monthOf(value: any): { y: number; m: number; label: string } | null {
  let y: number, m: number, d: number;
  if (Array.isArray(value) && value.length >= 2) { [y, m, d = 1] = value.map(Number); }
  else {
    const match = String(value ?? '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (!match) return null;
    [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  }
  const label = new Date(y, m - 1, d || 1).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  return { y, m, label };
}

/**
 * @param status   current employment status (from the directory; the run row's when the directory has none)
 * @param netPay   the run row's net pay
 * @param month    payroll month 1–12
 * @param year     payroll year
 * @param offboarding the employee's offboarding record, if one exists
 */
export function payEligibility(status: string | null | undefined, netPay: number, month: number, year: number, offboarding?: any): PayEligibility {
  const warnings: string[] = [];
  const s = String(status ?? '').trim().toUpperCase();
  const lastDay = monthOf(offboarding?.lastWorkingDay);
  const owed = num(offboarding?.outstandingLoans);

  if (lastDay) {
    const before = lastDay.y < year || (lastDay.y === year && lastDay.m < month);
    const during = lastDay.y === year && lastDay.m === month;
    if (before) warnings.push(`Left on ${lastDay.label}, before this payroll month.`);
    else if (during) warnings.push(`Last working day ${lastDay.label}: the run pays a full month. Deduct the unworked days by ad-hoc if needed.`);
    else warnings.push(`Leaving on ${lastDay.label}.`);
  }
  if (owed > 0) warnings.push(`Offboarding records ${naira(owed)} in outstanding loans. Completing offboarding adds the remaining loan balances to final pay as "Final pay: outstanding loan" ad-hoc deductions; check they're in this run.`);

  if (num(netPay) <= 0) {
    return { blocked: true, payByDefault: false, reason: `Net pay is ${naira(num(netPay))}: nothing to pay. Correct the run first.`, warnings };
  }
  if (lastDay && (lastDay.y < year || (lastDay.y === year && lastDay.m < month))) {
    return { blocked: false, payByDefault: false, reason: 'Left before this month', warnings };
  }
  if (PAID_STATUSES.includes(s)) return { blocked: false, payByDefault: true, reason: '', warnings };
  if (LEAVER_STATUSES.includes(s)) {
    const finalMonth = !!lastDay && (lastDay.y > year || (lastDay.y === year && lastDay.m >= month));
    return finalMonth
      ? { blocked: false, payByDefault: true, reason: '', warnings: [`${s === 'RESIGNED' ? 'Resigned' : 'Terminated'}: final salary.`, ...warnings] }
      : { blocked: false, payByDefault: false, reason: `${s === 'RESIGNED' ? 'Resigned' : 'Terminated'}, no last working day recorded in offboarding`, warnings };
  }
  if (s === 'SUSPENDED') return { blocked: false, payByDefault: false, reason: 'Suspended: include only if the suspension is with pay', warnings };
  if (s === 'JOINING') return { blocked: false, payByDefault: false, reason: 'Still joining: include once their start date is confirmed', warnings };
  if (!s) return { blocked: false, payByDefault: false, reason: 'Employment status unknown: check before paying', warnings };
  return { blocked: false, payByDefault: false, reason: `Status ${s}: check before paying`, warnings };
}
