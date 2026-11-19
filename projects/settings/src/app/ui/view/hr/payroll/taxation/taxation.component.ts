import { Component, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, Validators, FormArray } from '@angular/forms';
import { PayrollService } from '../../../../service/payroll.service';
import { SalaryService } from '../../../../service/salary.service';

@Component({
  selector: 'app-taxation',
  templateUrl: './taxation.component.html',
  styleUrls: ['./taxation.component.scss']
})
export class TaxationComponent implements OnInit {
  form!: FormGroup;
  loading: boolean = false;
  allowanceTypes: any[] = [];

   bonusTaxMethods = [
    { label: 'Standard', value: 'STANDARD' },
    { label: 'Separate', value: 'SEPARATE' }
  ];

  private localStorageKey = 'payrollStatutorySettings';

  constructor(private fb: FormBuilder, private payrollService: PayrollService, private salaryService: SalaryService) {}

  ngOnInit(): void {
    // const saved = localStorage.getItem(this.localStorageKey);
    // const initial = saved ? JSON.parse(saved) : {};
    this.loading = true;

    this.initializeForm({});

    this.payrollService.getTaxConfigById().subscribe({
      next: res => {
        this.loading = false;
        const data = res || {};
        this.form.patchValue(this.stripUndefined(this.mapBackendToForm(data)), { emitEvent: false });

        // For bands (FormArray)
        this.setBands(data.taxBands);
        this.applySectionStates();
      },
      error: err => {   
        this.loading = false;
        console.error('Error fetching statutory settings:', err);
      }

    })
  
    this.salaryService.getAllAllowanceTypes().subscribe({
      next: res => this.allowanceTypes = res,
      error: err => console.error('Error fetching allowance types:', err)
    })

   

    this.setupToggleListeners();
    this.applySectionStates();
  }

  initializeForm(initial: any) {
 this.form = this.fb.group({

      // PAYE
      paye: this.fb.group({
        id: [initial.paye?.id ?? null],
        enabled: [initial.paye?.enabled ?? true],
        annualization: [initial.paye?.annualization ?? true],
        bonusTaxMethod: [initial.paye?.bonusTaxMethod ?? 'STANDARD'],
        reliefs: this.fb.group({
          id: [initial.paye?.reliefs?.id ?? null],
          enableCRA: [initial.paye?.reliefs?.enableCRA ?? false],
          fixedAmount: [initial.paye?.reliefs?.fixedAmount ?? 200000],
          percentOfIncome: [initial.paye?.reliefs?.percentOfIncome ?? 20],
          minimumRelief: [initial.paye?.reliefs?.minimumRelief ?? 0],
          applyAnnually: [initial.paye?.reliefs?.applyAnnually ?? true]
        }),
        bands: this.fb.array(
          (initial.paye?.bands && initial.paye.bands.length > 0) 
            ? initial.paye.bands.map((b: any) => this.createBand(b))
            : [this.createBand()]
        )
      }),

      // Pension
      pension: this.fb.group({
        id: [initial.pension?.id ?? null],
        enabled: [initial.pension?.enabled ?? false],
        employeeRate: [initial.pension?.employeeRate ?? 8, Validators.required],
        employerRate: [initial.pension?.employerRate ?? 10, Validators.required],
        base: [initial.pension?.base ?? [], Validators.required]
      }),

      // NHF
      nhf: this.fb.group({
        id: [initial.nhf?.id ?? null],
        enabled: [initial.nhf?.enabled ?? false],
        employeeRate: [initial.nhf?.employeeRate ?? 2.5, Validators.required],
        base: [initial.nhf?.base ?? [], Validators.required]
      }),

      // Health Insurance
      health: this.fb.group({
        id: [initial.health?.id ?? null],
        enabled: [initial.health?.enabled ?? false],
        employeeRate: [initial.health?.employeeRate ?? 0],
        employerRate: [initial.health?.employerRate ?? 0],
        type: [initial.health?.type ?? 'PERCENTAGE']
      }),

      // Employer-only statutory
      employerContributions: this.fb.group({
        id: [initial.employerContributions?.id ?? null],
        nsitfRate: [initial.employerContributions?.nsitfRate ?? 1],
        itfRate: [initial.employerContributions?.itfRate ?? 1]
      })

    });
  }

  // PAYE bands
  get bands(): FormArray {
    return this.form.get('paye.bands') as FormArray;
  }

  setBands(bands: any[] | null | undefined): void {
  // Keep the default empty band when the server has none, so the form still has a row to fill in.
  if (!Array.isArray(bands) || bands.length === 0) return;

  const arr = this.form.get('paye.bands') as FormArray;

  arr.clear();

  bands.forEach(b =>
    arr.push(this.createBand({
      id: b.id,
      min: b.minIncome,
      max: b.maxIncome,
      rate: b.ratePercent
    }))
  );
}

mapBackendToForm(data: any) {

  return {

    paye: {
      id: data.id,
      enabled: data.payeEnabled,
      annualization: data.annualizationEnabled,
      bonusTaxMethod: data.bonusTaxMethod,
      reliefs: {
        id: data.taxRelief?.id,
        enableCRA: data.taxRelief?.enableCra,
        fixedAmount: data.taxRelief?.fixedAmount,
        percentOfIncome: data.taxRelief?.percentOfIncome,
        minimumRelief: data.taxRelief?.minimumRelief,
        applyAnnually: data.taxRelief?.applyAnnually
      }
    },

    pension: {
      id: data.pensionConfig?.id,
      enabled: data.pensionConfig?.enabled,
      employeeRate: data.pensionConfig?.employeeRate,
      employerRate: data.pensionConfig?.employerRate,
      base: data.pensionConfig?.contributionBase
    },

    nhf: {
      id: data.nhfConfig?.id,
      enabled: data.nhfConfig?.enabled,
      employeeRate: data.nhfConfig?.employeeRate,
      base: data.nhfConfig?.contributionBase
    },

    health: {
      id: data.healthInsuranceConfig?.id,
      enabled: data.healthInsuranceConfig?.enabled,
      employeeRate: data.healthInsuranceConfig?.employeeRate,
      employerRate: data.healthInsuranceConfig?.employerRate,
      type: data.healthInsuranceConfig?.type
    },

    employerContributions: {
      id: data.employerStatutoryConfig?.id,
      nsitfRate: data.employerStatutoryConfig?.nsitfRate,
      itfRate: data.employerStatutoryConfig?.itfRate
    }

  };


}

  /** Drops keys the server left out, so patchValue keeps the form defaults instead of blanking them. */
  private stripUndefined(obj: any): any {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
    const out: any = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue;
      out[k] = this.stripUndefined(v);
    }
    return out;
  }

  /** ng-select compares option objects by reference; saved bases come back as new objects, so match on id. */
  compareById = (a: any, b: any): boolean =>
    a === b || (a?.id != null && b?.id != null && a.id === b.id);

  createBand(data?: any): FormGroup {
    return this.fb.group({
      id: [data?.id ?? null],
      min: [data?.min ?? 0, Validators.required],
      max: [data?.max ?? 0, Validators.required],
      rate: [data?.rate ?? 0, Validators.required]
    });
  }

  addBand(): void {
    this.bands.push(this.createBand());
  }

  removeBand(index: number): void {
    this.bands.removeAt(index);
  }

  // save(): void {
  //   if (this.form.invalid) return;

  //   const settings = this.form.value;
  //   console.log('Statutory Settings (saved locally):', settings);

  //   // Save to localStorage
  //   localStorage.setItem(this.localStorageKey, JSON.stringify(settings));

  //   alert('Statutory & Taxation settings saved locally.');
  // }

//   save(): void {
//   if (this.form.invalid) return;

//   const f = this.form.value;

//   // ---------- 1️⃣ PAYE CONFIG ----------
//   const payeConfig = {
//     enabled: f.paye.enabled,
//     annualization: f.paye.annualization,
//     bonusTaxMethod: f.paye.bonusTaxMethod?.toUpperCase()
//   };

//   this.payrollService.postTaxConfig(payeConfig).subscribe({
//     next: () => {

//       // ---------- 2️⃣ RELIEFS ----------
//       if (f.paye.reliefs.enableCRA) {
//         const reliefPayload = {
//           enableCra: f.paye.reliefs.enableCRA,
//           fixedAmount: f.paye.reliefs.fixedAmount,
//           percentOfIncome: f.paye.reliefs.percentOfIncome,
//           minimumRelief: f.paye.reliefs.minimumRelief,
//           applyAnnually: f.paye.reliefs.applyAnnually
//         };

//         this.payrollService.postTaxRelief(reliefPayload).subscribe();
//       }

//       // ---------- 3️⃣ TAX BANDS ----------
//       f.paye.bands.forEach((band: any) => {
//         const bandPayload = {
//           minIncome: band.min,
//           maxIncome: band.max,
//           ratePercent: band.rate
//         };

//         this.payrollService.postTaxBand(bandPayload).subscribe();
//       });

//     },
//     error: err => console.error('PAYE config save failed', err)
//   });

//   // ---------- 4️⃣ PENSION ----------
//   if (f.pension.enabled) {
//     this.payrollService.postPensionConfig({
//       enabled: f.pension.enabled,
//       employeeRate: f.pension.employeeRate,
//       employerRate: f.pension.employerRate,
//       contributionBase: f.pension.base
//     }).subscribe();
//   }

//   // ---------- 5️⃣ NHF ----------
//   if (f.nhf.enabled) {
//     this.payrollService.postNhfConfig({
//       enabled: f.nhf.enabled,
//       employeeRate: f.nhf.employeeRate,
//       contributionBase: f.nhf.base
//     }).subscribe();
//   }

//   // ---------- 6️⃣ HEALTH ----------
//   if (f.health.enabled) {
//     this.payrollService.postHealthInsuranceConfig({
//       employeeRate: f.health.employeeRate,
//       employerRate: f.health.employerRate,
//       type: f.health.type
//     }).subscribe();
//   }

//   // ---------- 7️⃣ EMPLOYER STATUTORY ----------
//   this.payrollService.postEmployerStatutory({
//     nsitfRate: f.employerContributions.nsitfRate,
//     itfRate: f.employerContributions.itfRate
//   }).subscribe();

//   alert('Statutory settings saved to backend.');
// }

save(): void {
  this.applySectionStates();
  if (this.form.invalid) {
    this.form.markAllAsTouched();
    alert('Some required fields are missing. Check the rates and contribution bases of every enabled section.');
    return;
  }

  // getRawValue keeps the ids and values of sections that are switched off.
  const f = this.form.getRawValue();

  const payload = {

    // ===== PAYE =====
    id: f.paye.id,
    payeEnabled: f.paye.enabled,
    annualizationEnabled: f.paye.annualization,
    bonusTaxMethod: f.paye.bonusTaxMethod?.toUpperCase(),

    taxRelief: {
      id: f.paye.reliefs.id,
      enableCra: f.paye.reliefs.enableCRA,
      fixedAmount: f.paye.reliefs.fixedAmount,
      percentOfIncome: f.paye.reliefs.percentOfIncome,
      minimumRelief: f.paye.reliefs.minimumRelief,
      applyAnnually: f.paye.reliefs.applyAnnually
    },

    taxBands: f.paye.bands.map((b: any) => ({
      id: b.id,
      minIncome: b.min,
      maxIncome: b.max,
      ratePercent: b.rate
    })),

    // ===== PENSION =====
    pensionConfig: {
      id: f.pension.id,
      enabled: f.pension.enabled,
      employeeRate: f.pension.employeeRate,
      employerRate: f.pension.employerRate,
      contributionBase: f.pension.base
    },

    // ===== NHF =====
    nhfConfig: {
      id: f.nhf.id,
      enabled: f.nhf.enabled,
      employeeRate: f.nhf.employeeRate,
      contributionBase: f.nhf.base
    },

    // ===== HEALTH =====
    healthInsuranceConfig: {
      id: f.health.id,
      enabled: f.health.enabled,
      employeeRate: f.health.employeeRate,
      employerRate: f.health.employerRate,
      type: f.health.type
    },

    // ===== EMPLOYER STATUTORY =====
    employerStatutoryConfig: {
      id: f.employerContributions.id,
      nsitfRate: f.employerContributions.nsitfRate,
      itfRate: f.employerContributions.itfRate
    }

  };

  this.payrollService.postTaxConfig(payload)
    .subscribe({
      next: (saved: any) => {
        // Keep the ids the server assigned so the next save updates these rows instead of adding new ones.
        if (saved && typeof saved === 'object') {
          this.form.patchValue(this.stripUndefined(this.mapBackendToForm(saved)), { emitEvent: false });
          this.setBands(saved.taxBands);
          this.applySectionStates();
        }
        alert('Statutory settings saved successfully');
      },
      error: err => {
        console.error('Save failed', err);
        alert(`Statutory settings were not saved: ${err?.error?.message || err?.message || 'the server refused the change'}.`);
      }
    });
}

  /**
   * Fields of a switched-off section are hidden in the template but still carried Validators.required,
   * which left the whole form invalid and made Save do nothing. Disable them while the section is off.
   */
  private applySectionStates(): void {
    const sections: Array<[string, string]> = [
      ['pension', 'pension.enabled'],
      ['nhf', 'nhf.enabled'],
      ['health', 'health.enabled'],
    ];
    for (const [group, flag] of sections) {
      const on = !!this.form.get(flag)?.value;
      const g = this.form.get(group) as FormGroup;
      Object.keys(g.controls).forEach(name => {
        if (name === 'enabled' || name === 'id') return;
        const c = g.get(name)!;
        if (on && c.disabled) c.enable({ emitEvent: false });
        if (!on && c.enabled) c.disable({ emitEvent: false });
      });
    }
  }

  private setupToggleListeners() {
    // PAYE Toggle
    this.form.get('paye.enabled')?.valueChanges.subscribe(enabled => {
      if (!enabled) {
        this.form.get('paye')?.patchValue({
          annualization: false,
          bonusTaxMethod: 'STANDARD',
          reliefs: { enableCRA: false }
        }, { emitEvent: false });
      }
    });

    // CRA Reliefs Toggle
    this.form.get('paye.reliefs.enableCRA')?.valueChanges.subscribe(enabled => {
      if (!enabled) {
        this.form.get('paye.reliefs')?.patchValue({
          fixedAmount: null,
          percentOfIncome: null,
          minimumRelief: null,
          applyAnnually: false
        }, { emitEvent: false });
      }
    });

    // Pension Toggle
    this.form.get('pension.enabled')?.valueChanges.subscribe(enabled => {
      setTimeout(() => this.applySectionStates());
      if (!enabled) {
        this.form.get('pension')?.patchValue({
          employeeRate: null,
          employerRate: null,
          base: null
        }, { emitEvent: false });
      }
    });

    // NHF Toggle
    this.form.get('nhf.enabled')?.valueChanges.subscribe(enabled => {
      setTimeout(() => this.applySectionStates());
      if (!enabled) {
        this.form.get('nhf')?.patchValue({
          employeeRate: null,
          base: null
        }, { emitEvent: false });
      }
    });

    // Health Toggle
    this.form.get('health.enabled')?.valueChanges.subscribe(enabled => {
      setTimeout(() => this.applySectionStates());
      if (!enabled) {
        this.form.get('health')?.patchValue({
          employeeRate: null,
          employerRate: null
        }, { emitEvent: false });
      }
    });
  }
}