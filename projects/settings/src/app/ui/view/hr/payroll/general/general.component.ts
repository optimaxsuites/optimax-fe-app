import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators } from '@angular/forms';
import { PayrollService } from '../../../../service/payroll.service';

@Component({
  selector: 'app-general',
  templateUrl: './general.component.html',
  styleUrls: ['./general.component.scss']
})
export class GeneralComponent implements OnInit {
  form!: FormGroup;
  loading = false;
  saving = false;
  saved = false;

  frequencies = [
    { label: 'Monthly', value: 'MONTHLY' },
    { label: 'Bi-Weekly', value: 'BI_WEEKLY' },
    { label: 'Weekly', value: 'WEEKLY' }
  ];

  prorationRules = [
    { label: 'Calendar Days', value: 'CALENDAR_DAYS' },
    { label: 'Working Days', value: 'WORKING_DAYS' }
  ];

  roundingRules = [
    { label: 'None', value: 'NONE' },
    { label: 'Nearest Naira', value: 'NEAREST' },
    { label: 'Up', value: 'UP' },
    { label: 'Down', value: 'DOWN' }
  ];

  currencies = [
    { label: 'NGN', value: 'NGN' },
    { label: 'USD', value: 'USD' },
    { label: 'EUR', value: 'EUR' }
  ];

  salaryInputMode: 'monthly' | 'yearly' = 'monthly';
  private recordId: number | null = null;
  /** The full record as loaded, so saving keeps fields this form doesn't show (HR's deduction toggles, allowance defaults). */
  private record: any = {};

  constructor(private fb: FormBuilder, private payrollService: PayrollService) {}

  ngOnInit(): void {
    this.loading = true;
    this.initializeForm({});

    // Same lookup as HR's own payroll settings panel: record id 1, else the oldest one. Reading only /1
    // made this screen create a second record whenever id 1 was missing, so the two screens drifted apart.
    this.payrollService.getGeneralSettings(1, 50).subscribe({
      next: (res) => {
        const list: any[] = Array.isArray(res) ? res : (res?.content ?? (res && typeof res === 'object' ? [res] : []));
        const settings = list.find(r => Number(r?.id) === 1)
          ?? [...list].sort((a, b) => (Number(a?.id) || 0) - (Number(b?.id) || 0))[0]
          ?? {};
        this.record = settings;
        this.recordId = settings.id ?? null;
        // HR's panel stores the same values as payDay / lockDay / workingDaysPerMonth.
        this.form.patchValue({
          ...settings,
          paymentDay: settings.paymentDay ?? settings.payDay ?? this.form.value.paymentDay,
          cutoffDay: settings.cutoffDay ?? settings.lockDay ?? this.form.value.cutoffDay,
          workingDaysPerPeriod: settings.workingDaysPerPeriod ?? settings.workingDaysPerMonth ?? this.form.value.workingDaysPerPeriod,
        });
        this.salaryInputMode = (settings.salaryInputMode as 'monthly' | 'yearly') || 'monthly';
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  initializeForm(initial: any) {
    this.form = this.fb.group({
      id: [initial.id || null],
      payrollFrequency: [initial.payrollFrequency || 'MONTHLY', Validators.required],
      payPeriodStartDay: [initial.payPeriodStartDay || 1, [Validators.required, Validators.min(1), Validators.max(31)]],
      paymentDay: [initial.paymentDay || 25, [Validators.required, Validators.min(1), Validators.max(31)]],
      cutoffDay: [initial.cutoffDay || 20, [Validators.required, Validators.min(1), Validators.max(31)]],
      currency: [initial.currency || 'NGN', Validators.required],
      fiscalYearStartMonth: [initial.fiscalYearStartMonth || 1, Validators.required],
      workingDaysPerPeriod: [initial.workingDaysPerPeriod || 22, Validators.required],
      hoursPerDay: [initial.hoursPerDay || 8, Validators.required],
      prorationRule: [initial.prorationRule || 'CALENDAR_DAYS', Validators.required],
      overtimeEnabled: [initial.overtimeEnabled ?? true],
      roundingRule: [initial.roundingRule || 'NEAREST'],
      payslipPrefix: [initial.payslipPrefix || 'PSL']
    });
  }

  save(): void {
    if (this.form.invalid) return;

    const v = this.form.value;
    const payload = {
      ...(this.record || {}),
      ...v,
      id: this.recordId ?? v.id ?? null,
      salaryInputMode: this.salaryInputMode,
      // Keep HR's field names in step so both settings screens show the same pay cycle.
      payDay: v.paymentDay,
      lockDay: v.cutoffDay,
      workingDaysPerMonth: v.workingDaysPerPeriod,
    };
    this.saving = true;
    this.saved = false;

    const request$ = this.recordId
      ? this.payrollService.updateGeneralSettings(this.recordId, payload)
      : this.payrollService.postGeneralSettings(payload);

    request$.subscribe({
      next: (res) => {
        this.recordId = res?.id ?? this.recordId;
        this.record = res && typeof res === 'object' ? res : payload;
        this.saving = false;
        this.saved = true;
        setTimeout(() => this.saved = false, 3000);
      },
      error: () => {
        this.saving = false;
        alert('Failed to save settings. Please try again.');
      }
    });
  }
}
