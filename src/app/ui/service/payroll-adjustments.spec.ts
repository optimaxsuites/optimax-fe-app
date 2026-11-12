import { isDuplicateAdjustment, isMonthLocked, pendingDeductions, referenceNetPay } from './payroll-adjustments';

describe('payroll adjustment checks', () => {
  const runs = [
    { month: 10, year: 2026, payrollApprovalInstance: { status: 'APPROVED' }, employees: [{ employee: { id: 13 }, netPayable: 90000 }] },
    { month: 11, year: 2026, status: 'PENDING', employees: [{ employee: { id: 13 }, netPayable: 120000 }] },
  ];
  const fine = { employeeId: 13, operationType: 'DEDUCTION' as const, amount: 5000, periodMonth: 11, periodYear: 2026, reason: 'Late 3 days' };

  it('locks a month whose run is approved, not one still pending or not generated', () => {
    expect(isMonthLocked(runs, 10, 2026)).toBeTrue();
    expect(isMonthLocked(runs, 11, 2026)).toBeFalse();
    expect(isMonthLocked(runs, 12, 2026)).toBeFalse();
  });

  it('spots the same adjustment already recorded, ignoring case and spaces in the reason', () => {
    const existing = [{ employee: { id: 13 }, operationType: 'DEDUCTION', amount: 5000, periodMonth: 11, periodYear: 2026, reason: ' late 3 DAYS ' }];
    expect(isDuplicateAdjustment(existing, fine)).toBeTrue();
    expect(isDuplicateAdjustment(existing, { ...fine, periodMonth: 12 })).toBeFalse();
    expect(isDuplicateAdjustment(existing, { ...fine, operationType: 'ADDITION' })).toBeFalse();
  });

  it("compares against that month's net, else the latest run's", () => {
    expect(referenceNetPay(runs, 13, 11, 2026)).toBe(120000);
    expect(referenceNetPay(runs, 13, 12, 2026)).toBe(120000);
    expect(referenceNetPay(runs, 99, 11, 2026)).toBeNull();
  });

  it("adds up the month's unapplied deductions", () => {
    const existing = [
      { employeeId: 13, operationType: 'DEDUCTION', amount: 2000, periodMonth: 11, periodYear: 2026 },
      { employeeId: 13, operationType: 'DEDUCTION', amount: 3000, periodMonth: 11, periodYear: 2026, applied: true },
      { employeeId: 13, operationType: 'ADDITION', amount: 9000, periodMonth: 11, periodYear: 2026 },
    ];
    expect(pendingDeductions(existing, 13, 11, 2026)).toBe(2000);
  });
});
