import { Component, OnInit, OnDestroy } from '@angular/core';
import { Subscription, forkJoin } from 'rxjs';
import { catchError, of } from 'rxjs';
import { PayrollService } from '../../../service/payroll.service';
import { EmployeeService } from '../../../service/employee.service';
import { isDuplicateAdjustment, isMonthLocked } from '../../../service/payroll-adjustments';

type BonusStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';
type BonusSource = 'BONUS' | 'COMMISSION' | 'INCENTIVE' | 'AWARD';

interface BonusEntry {
  id?: number;
  employeeId: number;
  employeeName: string;
  sourceType: BonusSource;
  amount: number;
  reason: string;
  status: BonusStatus;
  verdict?: string;
  createdAt?: string;
  applied?: boolean;
  /** Payroll month (1–12) and year it is paid in. */
  periodMonth?: number;
  periodYear?: number;
  /** The record as the server sent it, so an approval sends every field back unchanged. */
  raw?: any;
}

@Component({
  selector: 'app-bonus-disbursement',
  templateUrl: './bonus-disbursement.component.html',
  styleUrls: ['./bonus-disbursement.component.scss'],
})
export class BonusDisbursementComponent implements OnInit, OnDestroy {
  activeTab: 'pending' | 'approved' | 'rejected' | 'new' = 'pending';
  loading = false;
  submitting = false;
  bonuses: BonusEntry[] = [];
  employees: any[] = [];
  toastMsg = ''; toastType: 'success' | 'error' | 'info' = 'info'; showToast = false;

  // New bonus form
  form = {
    employeeId: null as number | null,
    sourceType: 'BONUS' as BonusSource,
    amount: null as number | null,
    reason: '',
    periodMonth: new Date().getMonth() + 1,
    periodYear: new Date().getFullYear(),
  };
  readonly monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  readonly years = [new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1];
  /** Payroll runs, to stop bonuses being added to a month that's already approved. */
  payrollRuns: any[] = [];

  // Approval panel
  approvingId: number | null = null;
  approvalComment = '';
  showApprovalPanel = false;
  approvalAction: 'approve' | 'reject' = 'approve';

  readonly sourceTypes: BonusSource[] = ['BONUS', 'COMMISSION', 'INCENTIVE', 'AWARD'];

  private subs = new Subscription();

  constructor(
    private payrollService: PayrollService,
    private employeeService: EmployeeService,
  ) {}

  ngOnInit(): void {
    this.subs.add(this.payrollService.getPayrollGenerationResponses(1, 200).pipe(catchError(() => of([]))).subscribe((res: any) => {
      this.payrollRuns = Array.isArray(res) ? res : (res?.content ?? []);
    }));
    this.loadData();
  }

  ngOnDestroy(): void { this.subs.unsubscribe(); }

  loadData(): void {
    this.loading = true;
    this.subs.add(
      forkJoin({
        bonuses: this.payrollService.getEmployeePayrollBonuses({ size: 500 }).pipe(catchError(() => of([]))),
        employees: this.employeeService.getAllEmployee().pipe(catchError(() => of([]))),
      }).subscribe({
        next: ({ bonuses, employees }) => {
          this.employees = (employees as any[]) ?? [];
          const rawBonuses: any[] = Array.isArray(bonuses) ? bonuses : (bonuses as any)?.content ?? [];
          // Ad-hocs and queries (fines, deductions) share this store; this screen handles bonuses only.
          const isBonus = (b: any) => this.sourceTypes.includes(String(b?.sourceType ?? 'BONUS').toUpperCase() as BonusSource);
          this.bonuses = rawBonuses.filter(isBonus).map(b => ({
            id: b.id,
            employeeId: b.employeeId ?? b.employee?.id,
            employeeName: b.employee
              ? `${b.employee.firstName ?? ''} ${b.employee.lastName ?? ''}`.trim()
              : this.resolveName(b.employeeId),
            sourceType: (b.sourceType ?? 'BONUS').toUpperCase() as BonusSource,
            amount: +(b.amount ?? 0),
            reason: b.reason ?? b.description ?? '',
            status: (b.status ?? 'PENDING').toUpperCase() as BonusStatus,
            verdict: b.verdict ?? '',
            createdAt: b.createdAt ?? '',
            applied: !!b.applied,
            periodMonth: b.periodMonth != null ? +b.periodMonth : undefined,
            periodYear: b.periodYear != null ? +b.periodYear : undefined,
            raw: b,
          }));
          this.loading = false;
        },
        error: () => { this.loading = false; }
      })
    );
  }

  private resolveName(empId: number): string {
    const e = this.employees.find((em: any) => em.id === empId);
    if (!e) return `Employee #${empId}`;
    return `${e.firstName ?? ''} ${e.lastName ?? ''}`.trim();
  }

  get pending(): BonusEntry[] { return this.bonuses.filter(b => b.status === 'PENDING'); }
  get approved(): BonusEntry[] { return this.bonuses.filter(b => b.status === 'APPROVED'); }
  get rejected(): BonusEntry[] { return this.bonuses.filter(b => b.status === 'REJECTED'); }

  fmt(v: number): string {
    return '₦' + Number(v).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /** Why the form can't be submitted: month already approved, or the same bonus already recorded. */
  get formProblem(): string {
    const f = this.form;
    const month = Number(f.periodMonth), year = Number(f.periodYear);
    if (isMonthLocked(this.payrollRuns, month, year)) {
      return `${this.monthNames[month - 1]} ${year} payroll is already approved, so this would never be paid. Choose a later month.`;
    }
    if (f.employeeId && f.amount && f.reason.trim() && isDuplicateAdjustment(this.bonuses.map(b => ({ ...(b.raw || {}), employeeId: b.employeeId, operationType: 'ADDITION', amount: b.amount, reason: b.reason, periodMonth: b.periodMonth, periodYear: b.periodYear })), {
      employeeId: f.employeeId, operationType: 'ADDITION', amount: Number(f.amount), periodMonth: month, periodYear: year, reason: f.reason,
    })) {
      return 'This employee already has this bonus for that month.';
    }
    return '';
  }

  periodLabel(b: BonusEntry): string {
    return b.periodMonth ? `${this.monthNames[b.periodMonth - 1].slice(0, 3)} ${b.periodYear ?? ''}`.trim() : 'No pay month';
  }

  totalApproved(): number { return this.approved.reduce((s, b) => s + b.amount, 0); }

  submitNew(): void {
    if (!this.form.employeeId || !this.form.amount || !this.form.reason.trim()) {
      this.showAlert('Fill all fields: employee, amount, and reason.', 'error'); return;
    }
    const problem = this.formProblem;
    if (problem) { this.showAlert(problem, 'error'); return; }
    this.submitting = true;
    // The pay month and operation type tell payroll which run pays it and that it adds to pay,
    // the same fields an ad-hoc carries (they share one store).
    const payload = {
      employeeId: this.form.employeeId,
      sourceType: this.form.sourceType,
      operationType: 'ADDITION',
      amount: this.form.amount,
      reason: this.form.reason,
      periodMonth: Number(this.form.periodMonth),
      periodYear: Number(this.form.periodYear),
      status: 'PENDING',
      applied: false,
    };
    this.payrollService.postEmployeePayrollBonus(payload).subscribe({
      next: (created: any) => {
        const emp = this.employees.find((e: any) => e.id === this.form.employeeId);
        this.bonuses.unshift({
          id: created.id,
          employeeId: this.form.employeeId!,
          employeeName: emp ? `${emp.firstName ?? ''} ${emp.lastName ?? ''}`.trim() : `Employee #${this.form.employeeId}`,
          sourceType: this.form.sourceType,
          amount: this.form.amount!,
          reason: this.form.reason,
          status: 'PENDING',
          periodMonth: payload.periodMonth,
          periodYear: payload.periodYear,
          raw: { ...payload, id: created?.id },
        });
        this.form = { ...this.form, employeeId: null, amount: null, reason: '' };
        this.submitting = false;
        this.activeTab = 'pending';
        this.showAlert('Bonus entry created and pending approval.', 'success');
      },
      error: () => { this.submitting = false; this.showAlert('Failed to create bonus entry. Try again.', 'error'); }
    });
  }

  openApproval(bonus: BonusEntry, action: 'approve' | 'reject'): void {
    this.approvingId = bonus.id ?? null;
    this.approvalAction = action;
    this.approvalComment = '';
    this.showApprovalPanel = true;
  }

  confirmApproval(): void {
    if (!this.approvingId) return;
    const bonus = this.bonuses.find(b => b.id === this.approvingId);
    if (!bonus) return;
    this.submitting = true;
    const newStatus: BonusStatus = this.approvalAction === 'approve' ? 'APPROVED' : 'REJECTED';
    // Send the full record back, not this screen's summary of it, so fields this screen doesn't show
    // (pay month, operation type…) aren't lost if the server replaces the whole record.
    const { raw, employeeName, ...summary } = bonus;
    const payload = { ...(raw ?? summary), employeeId: bonus.employeeId, status: newStatus, verdict: this.approvalComment };
    this.payrollService.updateEmployeePayrollBonus(this.approvingId, payload).subscribe({
      next: () => {
        bonus.status = newStatus;
        bonus.verdict = this.approvalComment;
        this.submitting = false;
        this.showApprovalPanel = false;
        this.showAlert(`Bonus ${newStatus.toLowerCase()} successfully.`, 'success');
        this.activeTab = this.approvalAction === 'approve' ? 'approved' : 'rejected';
      },
      error: () => { this.submitting = false; this.showAlert('Action failed. Try again.', 'error'); }
    });
  }

  private showAlert(msg: string, type: 'success' | 'error' | 'info'): void {
    this.toastMsg = msg; this.toastType = type; this.showToast = true;
    setTimeout(() => { this.showToast = false; }, 4000);
  }
}
