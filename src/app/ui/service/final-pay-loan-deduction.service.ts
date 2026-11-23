/*
 * When someone leaves, whatever they still owe on loans comes out of their final pay. The payroll run
 * only takes the regular monthly repayment, so the rest of each balance is added as an ad-hoc
 * deduction in the month of their last working day:
 *
 *   final-pay deduction (per loan) = balance still owed − this month's regular repayment
 *
 * Never more than the employee can be paid: capped at their latest net pay less the month's regular
 * loan deductions and other pending deductions. Anything above that is reported for HR to recover.
 * Not added when that month's payroll is already approved, and never twice for the same loan and month.
 *
 * When the run is approved, "Record Loan & Coop Repayments" records these deductions against the loan
 * (payroll-repayment-posting.service.ts), so the loan is closed off.
 */
import { Injectable } from '@angular/core';
import { forkJoin, from, Observable, of } from 'rxjs';
import { catchError, concatMap, map, switchMap, toArray } from 'rxjs/operators';
import { PayrollService } from './payroll.service';
import { PayrollLoanDeductionService } from './payroll-loan-deduction.service';
import { isMonthLocked, pendingDeductions, referenceNetPay } from './payroll-adjustments';
import { PayrollObligation } from './payroll-obligations';

/** Reason text that marks a final-pay loan deduction; the description carries the loan id. */
export const FINAL_PAY_REASON_PREFIX = 'Final pay: outstanding loan ';

export function finalPayDescription(item: Pick<PayrollObligation, 'kind' | 'reference' | 'sourceId'>): string {
  const kind = item.kind === 'COOPERATIVE_LOAN' ? 'cooperative' : 'advance';
  return `Outstanding balance of ${item.reference} (${kind} loan #${item.sourceId}), deducted from final pay`;
}

/** The loan a final-pay deduction is for, from its description, or null. */
export function parseFinalPayLoan(adjustment: any): { kind: 'ADVANCE_LOAN' | 'COOPERATIVE_LOAN'; loanId: number; reference: string } | null {
  if (!String(adjustment?.reason || '').startsWith(FINAL_PAY_REASON_PREFIX)) return null;
  const m = String(adjustment?.description || '').match(/^Outstanding balance of (.+) \((advance|cooperative) loan #(\d+)\)/);
  if (!m) return null;
  return { reference: m[1], kind: m[2] === 'cooperative' ? 'COOPERATIVE_LOAN' : 'ADVANCE_LOAN', loanId: Number(m[3]) };
}

export interface FinalPayResult {
  month: number;
  year: number;
  /** Deductions added now. */
  added: { reference: string; amount: number }[];
  /** Already added earlier for this month. */
  existing: number;
  /** Owed but not deducted because final pay can't cover it: HR must recover it another way. */
  uncovered: number;
  /** Why nothing could be added, when that's the case. */
  blockedReason: string;
}

const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const money = (v: number) => Math.round(v * 100) / 100;
const asList = (v: any): any[] => (Array.isArray(v) ? v : (v?.content ?? []));

@Injectable({ providedIn: 'root' })
export class FinalPayLoanDeductionService {
  constructor(
    private payrollService: PayrollService,
    private obligations: PayrollLoanDeductionService,
  ) {}

  /**
   * Adds the final-pay loan deductions for `employeeId` in the month of `lastWorkingDay` (yyyy-MM-dd;
   * this month when empty).
   */
  addFinalPayDeductions(employeeId: number | string, lastWorkingDay: string | null | undefined, createdById: number | null): Observable<FinalPayResult> {
    const match = String(lastWorkingDay || '').match(/^(\d{4})-(\d{1,2})/);
    const now = new Date();
    const year = match ? Number(match[1]) : now.getFullYear();
    const month = match ? Number(match[2]) : now.getMonth() + 1;
    const result: FinalPayResult = { month, year, added: [], existing: 0, uncovered: 0, blockedReason: '' };
    const id = String(employeeId);

    return forkJoin({
      runs: this.payrollService.getPayrollGenerationResponses(1, 200).pipe(map(asList), catchError(() => of(null))),
      adjustments: this.payrollService.getEmployeePayrollBonuses({ page: 1, size: 1000, sourceType: 'AD_HOC' }).pipe(map(asList), catchError(() => of(null))),
      owed: this.obligations.getPayrollObligations(month, year).pipe(map(m => m.get(id))),
    }).pipe(
      switchMap(({ runs, adjustments, owed }) => {
        if (runs === null || adjustments === null) {
          return of({ ...result, blockedReason: 'Payroll runs or adjustments could not be loaded, so nothing was added. Try again.' });
        }
        const loans = (owed?.items || []).filter(i =>
          (i.kind === 'ADVANCE_LOAN' || i.kind === 'COOPERATIVE_LOAN') && i.sourceId && num(i.outstanding) - num(i.thisMonth) > 0.005);
        if (!loans.length) return of(result);
        if (isMonthLocked(runs, month, year)) {
          const total = money(loans.reduce((t, i) => t + num(i.outstanding) - num(i.thisMonth), 0));
          return of({ ...result, uncovered: total, blockedReason: `Payroll for ${month}/${year} is already approved, so the outstanding loans can't come out of final pay.` });
        }

        const already = (adjustments || []).filter(a =>
          String(a?.employee?.id ?? a?.employeeId) === id && num(a?.periodMonth) === month && num(a?.periodYear) === year
          && parseFinalPayLoan(a));
        const alreadyLoanIds = new Set(already.map(a => parseFinalPayLoan(a)!.loanId));
        result.existing = already.length;

        // What final pay can still absorb: latest net pay, less this month's regular loan and coop
        // deductions (they come out too) and other pending deductions. Unknown net pay: no cap.
        const net = referenceNetPay(runs, id, month, year);
        let available = net === null ? Infinity
          : Math.max(0, net - num(owed?.total) - pendingDeductions(adjustments, id, month, year));

        const toAdd: { item: PayrollObligation; amount: number }[] = [];
        for (const item of loans) {
          if (alreadyLoanIds.has(item.sourceId!)) continue;
          const due = money(num(item.outstanding) - num(item.thisMonth));
          const amount = money(Math.min(due, available));
          result.uncovered = money(result.uncovered + (due - amount));
          if (amount <= 0) continue;
          available -= amount;
          toAdd.push({ item, amount });
        }
        if (!toAdd.length) return of(result);

        return from(toAdd).pipe(
          concatMap(({ item, amount }) => this.payrollService.postEmployeePayrollBonus({
            employeeId: Number(employeeId) || employeeId,
            amount,
            operationType: 'DEDUCTION',
            sourceType: 'AD_HOC',
            periodMonth: month,
            periodYear: year,
            reason: `${FINAL_PAY_REASON_PREFIX}${item.reference}`,
            description: finalPayDescription(item),
            createdById,
            applied: false,
          }).pipe(
            map(() => ({ reference: item.reference, amount })),
            catchError(() => {
              result.uncovered = money(result.uncovered + amount);
              return of(null);
            }),
          )),
          toArray(),
          map(added => ({ ...result, added: added.filter(Boolean) as { reference: string; amount: number }[] })),
        );
      }),
    );
  }
}
