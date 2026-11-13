import { Component, Input } from '@angular/core';
import { Router } from '@angular/router';
import { v4 as uuidV4 } from 'uuid';

/**
 * "Back to Payroll" link for the pages the payroll dashboard's Quick Actions open (run, operations,
 * correction, disbursement, bonuses), so each one leads back to the dashboard.
 */
@Component({
  selector: 'app-payroll-back-link',
  standalone: true,
  template: `
    <button type="button" class="payroll-back-link" (click)="goBack()">
      <i class="fas fa-arrow-left"></i>
      <span>{{ label }}</span>
    </button>
  `,
  styles: [`
    :host { display: block; }
    .payroll-back-link {
      display: inline-flex; align-items: center; gap: 8px;
      margin: 0 0 12px; padding: 6px 12px;
      border: 1px solid #e2e8f0; border-radius: 8px;
      background: #fff; color: #334155;
      font-size: 13px; font-weight: 600; cursor: pointer;
      transition: background .15s, color .15s, border-color .15s;
    }
    .payroll-back-link:hover { background: #f1f5f9; color: #1e3a8a; border-color: #cbd5e1; }
    .payroll-back-link i { font-size: 12px; }
  `],
})
export class PayrollBackLinkComponent {
  @Input() label = 'Back to Payroll';

  constructor(private router: Router) {}

  goBack(): void {
    // Same URL as the sidebar's Payroll link (navigation-links.service.ts).
    this.router.navigateByUrl(`/admin/hr/payroll-dashboard/${uuidV4()}`);
  }
}
