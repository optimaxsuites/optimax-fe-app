import { Component, OnInit } from '@angular/core';
import { CommerceConfigService } from '../../../service/commerce-config.service';

@Component({
  selector: 'app-procurement-config',
  templateUrl: './procurement-config.component.html',
  styleUrl: './procurement-config.component.scss',
})
export class ProcurementConfigComponent implements OnInit {
  private readonly MODULE = 'PROCUREMENT';

  rfqClosingDays: number = 7;
  minVendorQuotes: number = 3;
  autoApproveBelowNgn: number = 0;
  lpoNumberPrefix: string = 'LPO';
  requireGrnBeforePayment: boolean = false;

  loading = false;
  saving = false;
  saved = false;
  error = '';

  constructor(private configService: CommerceConfigService) {}

  ngOnInit(): void {
    this.loading = true;
    this.configService.getConfig(this.MODULE).subscribe({
      next: (cfg) => {
        if (cfg['rfqClosingDays'] !== undefined)         this.rfqClosingDays         = cfg['rfqClosingDays'];
        if (cfg['minVendorQuotes'] !== undefined)        this.minVendorQuotes        = cfg['minVendorQuotes'];
        if (cfg['autoApproveBelowNgn'] !== undefined)    this.autoApproveBelowNgn    = cfg['autoApproveBelowNgn'];
        if (cfg['lpoNumberPrefix'] !== undefined)        this.lpoNumberPrefix        = cfg['lpoNumberPrefix'];
        if (cfg['requireGrnBeforePayment'] !== undefined) this.requireGrnBeforePayment = cfg['requireGrnBeforePayment'];
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  save(): void {
    this.saving = true;
    this.error = '';
    this.configService.saveConfig(this.MODULE, {
      rfqClosingDays: this.rfqClosingDays,
      minVendorQuotes: this.minVendorQuotes,
      autoApproveBelowNgn: this.autoApproveBelowNgn,
      lpoNumberPrefix: this.lpoNumberPrefix,
      requireGrnBeforePayment: this.requireGrnBeforePayment,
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
