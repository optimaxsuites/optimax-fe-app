import { Component, OnInit } from '@angular/core';
import { CommerceConfigService } from '../../../service/commerce-config.service';

@Component({
  selector: 'app-inventory-config',
  templateUrl: './inventory-config.component.html',
  styleUrl: './inventory-config.component.scss',
})
export class InventoryConfigComponent implements OnInit {
  private readonly MODULE = 'INVENTORY';

  defaultReorderPoint: number = 10;
  defaultSafetyStock: number = 5;
  trackBatchAndExpiry: boolean = false;
  lowStockAlertPercent: number = 20;
  allowNegativeStock: boolean = false;

  loading = false;
  saving = false;
  saved = false;
  error = '';

  constructor(private configService: CommerceConfigService) {}

  ngOnInit(): void {
    this.loading = true;
    this.configService.getConfig(this.MODULE).subscribe({
      next: (cfg) => {
        if (cfg['defaultReorderPoint'] !== undefined)  this.defaultReorderPoint  = cfg['defaultReorderPoint'];
        if (cfg['defaultSafetyStock'] !== undefined)   this.defaultSafetyStock   = cfg['defaultSafetyStock'];
        if (cfg['trackBatchAndExpiry'] !== undefined)  this.trackBatchAndExpiry  = cfg['trackBatchAndExpiry'];
        if (cfg['lowStockAlertPercent'] !== undefined) this.lowStockAlertPercent = cfg['lowStockAlertPercent'];
        if (cfg['allowNegativeStock'] !== undefined)   this.allowNegativeStock   = cfg['allowNegativeStock'];
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  save(): void {
    this.saving = true;
    this.error = '';
    this.configService.saveConfig(this.MODULE, {
      defaultReorderPoint: this.defaultReorderPoint,
      defaultSafetyStock: this.defaultSafetyStock,
      trackBatchAndExpiry: this.trackBatchAndExpiry,
      lowStockAlertPercent: this.lowStockAlertPercent,
      allowNegativeStock: this.allowNegativeStock,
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
