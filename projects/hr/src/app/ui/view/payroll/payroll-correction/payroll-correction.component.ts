import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subscription, catchError, forkJoin, of } from 'rxjs';
import { PayrollService } from '../../../service/payroll.service';
import {
  AdjustmentOperation, isDuplicateAdjustment, isMonthLocked, pendingDeductions, runStatus,
} from '../../../service/payroll-adjustments';

/**
 * One employee's correction. A correction is an ad-hoc adjustment for the run's month: an addition or
 * a deduction with a reason, saved to the server like any ad-hoc. Payroll applies it when that month's
 * run is generated again. Nothing here edits the run's figures or approves it.
 */
interface CorrectionEntry {
  employeeId: any;
  name: string;
  gross: number;
  deductions: number;
  net: number;
  operationType: AdjustmentOperation;
  amount: number | null;
  note: string;
}

@Component({
  selector: 'app-payroll-correction',
  templateUrl: './payroll-correction.component.html',
  styleUrls: ['./payroll-correction.component.scss'],
})
export class PayrollCorrectionComponent implements OnInit, OnDestroy {
  loading = false;
  saving = false;
  runs: any[] = [];
  selectedRunId: number | null = null;
  selectedRun: any = null;
  entries: CorrectionEntry[] = [];
  /** Ad-hoc records already on the server, for the duplicate and over-pay checks. */
  adjustments: any[] = [];
  searchTerm = '';
  showConfirm = false;
  confirmOverPay = false;
  toastMsg = ''; toastType: 'success' | 'error' | 'info' = 'info'; showToast = false;
  private subs = new Subscription();
  readonly monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  readonly currentUserId = Number(sessionStorage.getItem('userid') || localStorage.getItem('userid') || 0);

  constructor(private payrollService: PayrollService) {}

  ngOnInit(): void { this.loadRuns(); }
  ngOnDestroy(): void { this.subs.unsubscribe(); }

  loadRuns(): void {
    this.loading = true;
    this.subs.add(
      forkJoin({
        runs: this.payrollService.getPayrollGenerationResponses(1, 200).pipe(catchError(() => of([]))),
        adjustments: this.payrollService.getEmployeePayrollBonuses({ page: 1, size: 500, sourceType: 'AD_HOC' }).pipe(catchError(() => of([]))),
      }).subscribe({
        next: ({ runs, adjustments }: any) => {
          this.runs = (Array.isArray(runs) ? runs : (runs?.content ?? []))
            .sort((a: any, b: any) => (+b.year - +a.year) || (+b.month - +a.month));
          this.adjustments = Array.isArray(adjustments) ? adjustments : (adjustments?.content ?? []);
          this.loading = false;
          if (this.selectedRunId) this.selectRun(this.selectedRunId);
        },
        error: () => { this.loading = false; }
      })
    );
  }

  selectRun(runId: number): void {
    this.selectedRunId = runId;
    this.selectedRun = this.runs.find(r => r.id === runId) ?? null;
    // Every employee in the run: corrections can be needed for anyone who is being paid.
    this.entries = (this.selectedRun?.employees ?? []).map((e: any, i: number) => ({
      employeeId: e.employee?.id ?? e.employeeId,
      name: `${e.employee?.firstName ?? e.firstName ?? ''} ${e.employee?.lastName ?? e.lastName ?? ''}`.trim() || `Employee ${i + 1}`,
      gross: +(e.grossPay ?? 0),
      deductions: +(e.totalDeductions ?? 0),
      net: +(e.netPayable ?? 0),
      operationType: 'DEDUCTION' as AdjustmentOperation,
      amount: null,
      note: '',
    })).filter((e: CorrectionEntry) => e.employeeId !== undefined && e.employeeId !== null);
  }

  runLabel(run: any): string {
    return `${this.monthNames[(+run.month - 1)]} ${run.year} — ${(run.employees ?? []).length} employees — ${runStatus(run) || 'DRAFT'}`;
  }

  get periodLabel(): string {
    return this.selectedRun ? `${this.monthNames[+this.selectedRun.month - 1]} ${this.selectedRun.year}` : '';
  }

  /** The run is approved or paid: a correction for its month would never be paid. */
  get locked(): boolean {
    return !!this.selectedRun && isMonthLocked(this.runs, +this.selectedRun.month, +this.selectedRun.year);
  }

  get filteredEntries(): CorrectionEntry[] {
    const q = this.searchTerm.toLowerCase().trim();
    return q ? this.entries.filter(e => e.name.toLowerCase().includes(q)) : this.entries;
  }

  isFilled(e: CorrectionEntry): boolean { return (Number(e.amount) || 0) > 0 && !!e.note.trim(); }
  get filled(): CorrectionEntry[] { return this.entries.filter(e => this.isFilled(e)); }
  get dirtyCount(): number { return this.entries.filter(e => (Number(e.amount) || 0) > 0 || e.note.trim()).length; }

  private candidate(e: CorrectionEntry) {
    return {
      employeeId: e.employeeId, operationType: e.operationType, amount: Number(e.amount) || 0,
      periodMonth: +this.selectedRun.month, periodYear: +this.selectedRun.year, reason: this.reasonOf(e),
    };
  }

  private reasonOf(e: CorrectionEntry): string { return `Payroll correction: ${e.note.trim()}`; }

  isDuplicate(e: CorrectionEntry): boolean {
    return this.isFilled(e) && isDuplicateAdjustment(this.adjustments, this.candidate(e));
  }

  /** Net pay after this correction, before PAYE and pension are worked out again on the new gross. */
  newNet(e: CorrectionEntry): number {
    const amount = Number(e.amount) || 0;
    return e.operationType === 'DEDUCTION' ? e.net - amount : e.net + amount;
  }

  /** The correction plus any other unapplied deductions this month would leave nothing to pay. */
  isOverPay(e: CorrectionEntry): boolean {
    if (!this.isFilled(e) || e.operationType !== 'DEDUCTION') return false;
    const others = pendingDeductions(this.adjustments, e.employeeId, +this.selectedRun.month, +this.selectedRun.year);
    return (Number(e.amount) || 0) + others > e.net;
  }

  get toSave(): CorrectionEntry[] { return this.filled.filter(e => !this.isDuplicate(e)); }
  get overPayCount(): number { return this.toSave.filter(e => this.isOverPay(e)).length; }
  get incompleteCount(): number { return this.dirtyCount - this.filled.length; }

  resetEntry(e: CorrectionEntry): void { e.amount = null; e.note = ''; e.operationType = 'DEDUCTION'; }
  resetAll(): void { this.entries.forEach(e => this.resetEntry(e)); }

  fmt(v: number): string {
    return '₦' + Number(v).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  openConfirm(): void {
    if (this.locked) { this.showAlert(`${this.periodLabel} payroll is already approved. Add corrections to a later month on the Ad-hoc screen.`, 'error'); return; }
    if (!this.toSave.length) { this.showAlert('No new corrections to save: each needs an amount and a reason.', 'info'); return; }
    this.confirmOverPay = false;
    this.showConfirm = true;
  }

  /** Saves each correction as an ad-hoc for the run's month. Ones that already saved are never re-sent. */
  saveCorrections(): void {
    if (this.locked || this.saving) return;
    if (this.overPayCount && !this.confirmOverPay) return;
    const batch = this.toSave;
    if (!batch.length) return;
    this.saving = true;

    const requests = batch.map(e => {
      const c = this.candidate(e);
      const payload = {
        ...c, sourceType: 'AD_HOC',
        description: `Correction to the ${this.periodLabel} payroll run. Net pay on the run was ${this.fmt(e.net)}.`,
        createdById: this.currentUserId, applied: false,
      };
      return this.payrollService.postEmployeePayrollBonus(payload).pipe(
        catchError(() => of(null)),
      );
    });

    forkJoin(requests).subscribe(results => {
      const saved = batch.filter((_, i) => results[i] !== null);
      const failed = batch.filter((_, i) => results[i] === null);
      saved.forEach((e, i) => {
        this.adjustments = [...this.adjustments, { ...this.candidate(e), sourceType: 'AD_HOC', applied: false }];
        this.resetEntry(e);
      });
      this.saving = false;
      this.showConfirm = false;
      if (failed.length) {
        this.showAlert(`${saved.length} saved, ${failed.length} failed (${failed.map(e => e.name).join(', ')}). Save again to retry just those.`, 'error');
      } else {
        this.showAlert(`${saved.length} correction(s) saved for ${this.periodLabel}. Generate ${this.periodLabel} payroll again before approving so they're applied.`, 'success');
      }
    });
  }

  private showAlert(msg: string, type: 'success' | 'error' | 'info'): void {
    this.toastMsg = msg; this.toastType = type; this.showToast = true;
    setTimeout(() => { this.showToast = false; }, 6000);
  }
}
