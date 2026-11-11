import { Component, OnInit } from '@angular/core';
import { CommerceConfigService } from '../../../service/commerce-config.service';

@Component({
  selector: 'app-vendor-mgmt-config',
  templateUrl: './vendor-mgmt-config.component.html',
  styleUrl: './vendor-mgmt-config.component.scss',
})
export class VendorMgmtConfigComponent implements OnInit {
  private readonly MODULE = 'VENDOR_MANAGEMENT';

  requireCacDocument: boolean = false;
  requireTaxClearance: boolean = false;
  portalAccessDefault: boolean = false;
  autoSendPortalInvite: boolean = false;
  maxPaymentTermsDays: number = 30;

  loading = false;
  saving = false;
  saved = false;
  error = '';

  constructor(private configService: CommerceConfigService) {}

  ngOnInit(): void {
    this.loading = true;
    this.configService.getConfig(this.MODULE).subscribe({
      next: (cfg) => {
        if (cfg['requireCacDocument'] !== undefined)   this.requireCacDocument   = cfg['requireCacDocument'];
        if (cfg['requireTaxClearance'] !== undefined)  this.requireTaxClearance  = cfg['requireTaxClearance'];
        if (cfg['portalAccessDefault'] !== undefined)  this.portalAccessDefault  = cfg['portalAccessDefault'];
        if (cfg['autoSendPortalInvite'] !== undefined) this.autoSendPortalInvite = cfg['autoSendPortalInvite'];
        if (cfg['maxPaymentTermsDays'] !== undefined)  this.maxPaymentTermsDays  = cfg['maxPaymentTermsDays'];
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  save(): void {
    this.saving = true;
    this.error = '';
    this.configService.saveConfig(this.MODULE, {
      requireCacDocument: this.requireCacDocument,
      requireTaxClearance: this.requireTaxClearance,
      portalAccessDefault: this.portalAccessDefault,
      autoSendPortalInvite: this.autoSendPortalInvite,
      maxPaymentTermsDays: this.maxPaymentTermsDays,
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
