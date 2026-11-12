import { Component, OnInit } from '@angular/core';
import { CommerceConfigService } from '../../../service/commerce-config.service';

@Component({
  selector: 'app-sales-config',
  templateUrl: './sales-config.component.html',
  styleUrl: './sales-config.component.scss',
})
export class SalesConfigComponent implements OnInit {
  private readonly MODULE = 'SALES';

  quoteValidityDays: number = 30;
  invoiceDueDays: number = 14;
  quoteNumberPrefix: string = 'QT';
  invoiceNumberPrefix: string = 'INV';
  defaultVatRate: number = 7.5;
  allowPartialPayments: boolean = false;

  loading = false;
  saving = false;
  saved = false;
  error = '';

  constructor(private configService: CommerceConfigService) {}

  ngOnInit(): void {
    this.loading = true;
    this.configService.getConfig(this.MODULE).subscribe({
      next: (cfg) => {
        if (cfg['quoteValidityDays'] !== undefined)   this.quoteValidityDays   = cfg['quoteValidityDays'];
        if (cfg['invoiceDueDays'] !== undefined)      this.invoiceDueDays      = cfg['invoiceDueDays'];
        if (cfg['quoteNumberPrefix'] !== undefined)   this.quoteNumberPrefix   = cfg['quoteNumberPrefix'];
        if (cfg['invoiceNumberPrefix'] !== undefined) this.invoiceNumberPrefix = cfg['invoiceNumberPrefix'];
        if (cfg['defaultVatRate'] !== undefined)      this.defaultVatRate      = cfg['defaultVatRate'];
        if (cfg['allowPartialPayments'] !== undefined) this.allowPartialPayments = cfg['allowPartialPayments'];
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  save(): void {
    this.saving = true;
    this.error = '';
    this.configService.saveConfig(this.MODULE, {
      quoteValidityDays: this.quoteValidityDays,
      invoiceDueDays: this.invoiceDueDays,
      quoteNumberPrefix: this.quoteNumberPrefix,
      invoiceNumberPrefix: this.invoiceNumberPrefix,
      defaultVatRate: this.defaultVatRate,
      allowPartialPayments: this.allowPartialPayments,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.saved = true;
        setTimeout(() => { this.saved = false; }, 2500);
      },
      error: () => {
        this.saving = false;
        this.error = 'Failed to save. Please try again.';
      },
    });
  }
}
