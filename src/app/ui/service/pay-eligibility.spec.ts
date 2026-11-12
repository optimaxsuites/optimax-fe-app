import { payEligibility } from './pay-eligibility';

describe('payEligibility', () => {
  it('pays active, probation and on-leave staff', () => {
    for (const s of ['ACTIVE', 'PROBATION', 'ON_LEAVE']) expect(payEligibility(s, 100000, 11, 2026).payByDefault).toBeTrue();
  });

  it('never pays a net of zero or less, whatever the status', () => {
    const e = payEligibility('ACTIVE', -33169.46, 11, 2026);
    expect(e.blocked).toBeTrue();
    expect(e.payByDefault).toBeFalse();
  });

  it('holds suspended, joining and unknown-status staff for HR to decide', () => {
    for (const s of ['SUSPENDED', 'JOINING', '', null]) {
      const e = payEligibility(s as any, 100000, 11, 2026);
      expect(e.payByDefault).toBeFalse();
      expect(e.blocked).toBeFalse();
    }
  });

  it("pays a leaver's final month and flags the partial month and offboarding loans", () => {
    const e = payEligibility('RESIGNED', 100000, 11, 2026, { lastWorkingDay: '2026-11-12', outstandingLoans: '45000' });
    expect(e.payByDefault).toBeTrue();
    expect(e.warnings.join(' ')).toContain('pays a full month');
    expect(e.warnings.join(' ')).toContain('outstanding loans');
  });

  it('holds someone who left before the payroll month, even if still marked active', () => {
    expect(payEligibility('ACTIVE', 100000, 11, 2026, { lastWorkingDay: '2026-10-20' }).payByDefault).toBeFalse();
  });

  it('holds a leaver with no last working day recorded', () => {
    expect(payEligibility('TERMINATED', 100000, 11, 2026).payByDefault).toBeFalse();
  });
});
