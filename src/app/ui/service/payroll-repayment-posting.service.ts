/*
 * Records what an approved payroll run took from salaries for loans and cooperatives, so loan balances
 * go down and contributions show as paid. Without this, nothing recorded the payroll deduction against
 * the loan: balances never fell and loans never showed as repaid.
 *
 * Uses the same calls an admin's "Record Payment" / "Post Contribution" use:
 *  - Advance loans:      POST /advancePaymentRecords (PAYROLL_DEDUCTION, COMPLETED); an existing PENDING
 *                        payroll record for the month is confirmed instead of adding a second one.
 *  - Cooperative loans:  CooperativeService.recordRepayment (applies it to the schedule, PUTs the loan).
 *  - Contributions:      CooperativeService.recordGroupContribution (POST /cooperativeContributionHistories).
 *
 * Safe to run more than once for the same month:
 *  - an employee is only posted when the run's loan + cooperative deduction equals what they owe, so
 *    nothing is recorded that the run didn't take;
 *  - a loan with a payroll reference for that month already (from this posting, the payment modal or
 *    the backend), or a contribution already posted for that month, is skipped.
 */
import { Injectable } from '@angular/core';
import { from, Observable, of } from 'rxjs';
import { catchError, concatMap, map, switchMap, toArray } from 'rxjs/operators';
import { AdvancePaymentRecordService } from './loan/loan-payment-record.service';
import { CooperativeService } from './loan/cooperative-loan/cooperative.service';
import { CooperativeLoanApiService } from './loan/cooperative-loan/cooperative-loan-api.service';
import { EmployeeObligations, PayrollObligation } from './payroll-obligations';
import { isPayrollDeductionReferenceFor, payrollDeductionReference, payrollFinalDeductionReference } from '../view/loan-management/repayment-methods';

export type PostingOutcome = 'RECORDED' | 'ALREADY_RECORDED' | 'SKIPPED_MISMATCH' | 'FAILED';

export interface PostingResult {
  employeeId: string;
  employeeName: string;
  kind: PayrollObligation['kind'] | 'ALL';
  reference: string;
  amount: number;
  outcome: PostingOutcome;
  note: string;
}

export interface PostingRow {
  employeeId: string;
  employeeName: string;
  /** deductions.advances + deductions.cooperatives on the run row. */
  runAmount: number;
  obligations?: EmployeeObligations;
  /** A leaver's outstanding loan balances taken from final pay (final-pay-loan-deduction.service.ts). */
  finalPay?: FinalPayPosting[];
}

export interface FinalPayPosting {
  kind: 'ADVANCE_LOAN' | 'COOPERATIVE_LOAN';
  loanId: number;
  reference: string;
  amount: number;
  /** The ad-hoc deduction is in this run (applied, or listed on the row's deductions). */
  inRun: boolean;
}

const MISMATCH_TOLERANCE = 0.5;
const num = (v: any) => (Number.isFinite(Number(v)) ? Number(v) : 0);

@Injectable({ providedIn: 'root' })
export class PayrollRepaymentPostingService {
  constructor(
    private advancePayments: AdvancePaymentRecordService,
    private cooperativeService: CooperativeService,
    private cooperativeApi: CooperativeLoanApiService,
  ) {}

  /** Posts every matching employee's repayments for the run's month (1–12) and year, one call at a time. */
  postRun(rows: PostingRow[], month: number, year: number): Observable<PostingResult[]> {
    // Paid on the last day of the payroll month, at midday so no timezone moves it into another month.
    const paidDate = new Date(year, month, 0, 12, 0, 0);
    const paidAt = paidDate.toISOString();
    const monthKey = `${year}-${String(month).padStart(2, '0')}`;

    const results: PostingResult[] = [];
    const tasks: Array<{ row: PostingRow; item: PayrollObligation }> = [];

    const finalTasks: Array<{ row: PostingRow; fp: FinalPayPosting }> = [];
    for (const row of rows) {
      for (const fp of row.finalPay || []) {
        if (fp.inRun) finalTasks.push({ row, fp });
        else results.push({
          employeeId: row.employeeId, employeeName: row.employeeName, kind: fp.kind, reference: fp.reference,
          amount: fp.amount, outcome: 'SKIPPED_MISMATCH',
          note: 'Final-pay loan deduction is not in this run yet: regenerate the month before approving.',
        });
      }
      const items = (row.obligations?.items || []).filter(i => i.status === 'DEDUCT' && i.thisMonth > 0);
      if (!items.length) continue;
      const owed = row.obligations?.total ?? 0;
      if (Math.abs(owed - row.runAmount) > MISMATCH_TOLERANCE) {
        results.push({
          employeeId: row.employeeId, employeeName: row.employeeName, kind: 'ALL', reference: '',
          amount: row.runAmount, outcome: 'SKIPPED_MISMATCH',
          note: `Run deducted ${row.runAmount.toFixed(2)} but ${owed.toFixed(2)} is owed: check and record manually.`,
        });
        continue;
      }
      items.forEach(item => tasks.push({ row, item }));
    }

    if (!tasks.length && !finalTasks.length) return of(results);

    // Existing contributions, to skip months already posted. If they can't be read, contributions are
    // not posted at all rather than risking a second posting.
    const hasContributions = tasks.some(t => t.item.kind === 'COOPERATIVE_CONTRIBUTION');
    const existingContributions$: Observable<any[] | null> = hasContributions
      ? this.cooperativeApi.getAllContributionHistories().pipe(
          switchMap(list => this.cooperativeService.loadContributionEntries().pipe(map(() => list), catchError(() => of(list)))),
          catchError(() => of(null)),
        )
      : of([]);

    return existingContributions$.pipe(
      switchMap(existingContributions => from([
        ...tasks.map(t => () => this.postOne(t.row, t.item, paidDate, paidAt, monthKey, existingContributions)),
        // Final-pay balances after the month's regular repayments, so those apply to the installment first.
        ...finalTasks.map(t => () => this.postFinalPay(t.row, t.fp, paidDate, paidAt, monthKey)),
      ]).pipe(
        concatMap(run => run()),
        toArray(),
      )),
      map(posted => [...results, ...posted]),
    );
  }

  /** Records a leaver's outstanding loan balance that the run took from final pay. */
  private postFinalPay(row: PostingRow, fp: FinalPayPosting, paidDate: Date, paidAt: string, monthKey: string): Observable<PostingResult> {
    const done = (outcome: PostingOutcome, note = ''): PostingResult => ({
      employeeId: row.employeeId, employeeName: row.employeeName, kind: fp.kind, reference: fp.reference, amount: fp.amount, outcome, note,
    });
    const failed = (err: any, what: string) => of(done('FAILED', `${what}: ${err?.error?.message || err?.message || 'request failed'}`));
    const reference = payrollFinalDeductionReference(fp.reference, paidDate);

    if (fp.kind === 'ADVANCE_LOAN') {
      return this.advancePayments.getPaymentRecordsByLoanId(fp.loanId).pipe(
        switchMap(records => (records || []).some(r => r?.paymentReference === reference)
          ? of(done('ALREADY_RECORDED', 'Final-pay repayment already recorded.'))
          : this.advancePayments.createPaymentRecord({
              loanId: fp.loanId, paymentType: 'PRINCIPAL_REPAYMENT', installmentNumber: 0, amount: fp.amount,
              paymentMethod: 'PAYROLL_DEDUCTION', paymentReference: reference, paidFromAccount: 'PAYROLL', paidAt,
              status: 'COMPLETED', notes: `Outstanding balance taken from final pay in the ${monthKey} payroll run`,
            }).pipe(map(() => done('RECORDED', 'Final pay')), catchError(err => failed(err, 'Could not record the final-pay repayment')))),
        catchError(err => failed(err, 'Could not check existing repayments')),
      );
    }
    return this.cooperativeService.loadLoanById(fp.loanId).pipe(
      switchMap(loan => {
        if (!loan) return of(done('FAILED', 'Could not load the loan.'));
        if ((loan.paymentHistory || []).some((p: any) => (p?.paymentReference || p?.referenceNumber) === reference)) {
          return of(done('ALREADY_RECORDED', 'Final-pay repayment already recorded.'));
        }
        return this.cooperativeService.recordRepayment(fp.loanId, {
          amount: fp.amount, modeofPayment: 'PAYROLL_DEDUCTION', paidDate: paidAt, paymentType: 'PRINCIPAL_REPAYMENT',
          paymentReference: reference, paidFromAccount: 'PAYROLL',
        }).pipe(
          map(r => r ? done('RECORDED', 'Final pay') : done('FAILED', `Loan is ${loan.status || 'not active'}, so the repayment wasn't applied.`)),
          catchError(err => failed(err, 'Could not record the final-pay repayment')),
        );
      }),
      catchError(err => failed(err, 'Could not load the loan')),
    );
  }

  private postOne(row: PostingRow, item: PayrollObligation, paidDate: Date, paidAt: string,
                  monthKey: string, existingContributions: any[] | null): Observable<PostingResult> {
    const base = { employeeId: row.employeeId, employeeName: row.employeeName, kind: item.kind, reference: item.reference, amount: item.thisMonth };
    const done = (outcome: PostingOutcome, note = ''): PostingResult => ({ ...base, outcome, note });
    const failed = (err: any, what: string) => of(done('FAILED', `${what}: ${err?.error?.message || err?.message || 'request failed'}`));

    if (!item.sourceId) return of(done('FAILED', 'No loan or membership id on the record.'));

    switch (item.kind) {
      case 'ADVANCE_LOAN': {
        const reference = payrollDeductionReference(item.reference, item.installmentNo, paidDate);
        return this.advancePayments.getPaymentRecordsByLoanId(item.sourceId).pipe(
          switchMap(records => {
            const forMonth = (records || []).filter(r => isPayrollDeductionReferenceFor(r?.paymentReference, item.reference, paidDate));
            if (forMonth.some(r => String(r?.status).toUpperCase() === 'COMPLETED')) {
              return of(done('ALREADY_RECORDED', 'A payroll repayment for this month is already recorded.'));
            }
            const pending = forMonth.find(r => String(r?.status).toUpperCase() === 'PENDING' && r?.id);
            if (pending) {
              return this.advancePayments.confirmPayment(pending.id!, pending.paymentReference).pipe(
                map(() => done('RECORDED', 'Confirmed the scheduled payroll deduction.')),
                catchError(err => failed(err, 'Could not confirm the scheduled deduction')),
              );
            }
            return this.advancePayments.createPaymentRecord({
              loanId: item.sourceId!,
              paymentType: 'PRINCIPAL_REPAYMENT',
              installmentNumber: item.installmentNo || 0,
              amount: item.thisMonth,
              paymentMethod: 'PAYROLL_DEDUCTION',
              paymentReference: reference,
              paidFromAccount: 'PAYROLL',
              paidAt,
              status: 'COMPLETED',
              notes: `Deducted in the ${monthKey} payroll run`,
            }).pipe(
              map(() => done('RECORDED')),
              catchError(err => failed(err, 'Could not record the repayment')),
            );
          }),
          catchError(err => failed(err, 'Could not check existing repayments')),
        );
      }

      case 'COOPERATIVE_LOAN': {
        const reference = payrollDeductionReference(item.reference, item.installmentNo, paidDate);
        return this.cooperativeService.loadLoanById(item.sourceId).pipe(
          switchMap(loan => {
            if (!loan) return of(done('FAILED', 'Could not load the loan.'));
            const already = (loan.paymentHistory || []).some((p: any) =>
              isPayrollDeductionReferenceFor(p?.paymentReference || p?.referenceNumber, item.reference, paidDate));
            if (already) return of(done('ALREADY_RECORDED', 'A payroll repayment for this month is already recorded.'));
            return this.cooperativeService.recordRepayment(item.sourceId!, {
              amount: item.thisMonth,
              modeofPayment: 'PAYROLL_DEDUCTION',
              paidDate: paidAt,
              paymentType: 'PRINCIPAL_REPAYMENT',
              paymentReference: reference,
              paidFromAccount: 'PAYROLL',
            }).pipe(
              map(r => r ? done('RECORDED') : done('FAILED', `Loan is ${loan.status || 'not active'}, so the repayment wasn't applied.`)),
              catchError(err => failed(err, 'Could not record the repayment')),
            );
          }),
          catchError(err => failed(err, 'Could not load the loan')),
        );
      }

      case 'COOPERATIVE_CONTRIBUTION': {
        if (existingContributions === null) {
          return of(done('FAILED', 'Could not read posted contributions, so none were posted (to avoid posting twice).'));
        }
        const already = existingContributions.some(c =>
          num(c?.membershipId) === item.sourceId && String(c?.contributionMonth || '').slice(0, 7) === monthKey);
        if (already) return of(done('ALREADY_RECORDED', `Contribution for ${monthKey} is already posted.`));
        return this.cooperativeService.recordGroupContribution(item.sourceId, {
          amount: item.thisMonth,
          contributionMonth: monthKey,
          contributedAt: paidAt,
          paymentMethod: 'PAYROLL_DEDUCTION',
        }).pipe(
          map(entry => entry ? done('RECORDED') : done('FAILED', 'Membership is not active, or this month is already posted.')),
          catchError(err => failed(err, 'Could not post the contribution')),
        );
      }
    }
    return of(done('FAILED', 'Unknown deduction type.'));
  }
}
