import { Component, OnInit } from '@angular/core';
import { CommerceConfigService } from '../../../service/commerce-config.service';

@Component({
  selector: 'app-logistics-config',
  templateUrl: './logistics-config.component.html',
  styleUrl: './logistics-config.component.scss',
})
export class LogisticsConfigComponent implements OnInit {
  private readonly MODULE = 'LOGISTICS';

  maxStopsPerRoute: number = 15;
  maxDeliveriesPerRiderPerDay: number = 20;
  deliveryTimeWindowHours: number = 8;
  failedDeliveryRetryAttempts: number = 2;
  autoReassignOnInactivity: boolean = false;

  loading = false;
  saving = false;
  saved = false;
  error = '';

  constructor(private configService: CommerceConfigService) {}

  ngOnInit(): void {
    this.loading = true;
    this.configService.getConfig(this.MODULE).subscribe({
      next: (cfg) => {
        if (cfg['maxStopsPerRoute'] !== undefined)              this.maxStopsPerRoute              = cfg['maxStopsPerRoute'];
        if (cfg['maxDeliveriesPerRiderPerDay'] !== undefined)   this.maxDeliveriesPerRiderPerDay   = cfg['maxDeliveriesPerRiderPerDay'];
        if (cfg['deliveryTimeWindowHours'] !== undefined)       this.deliveryTimeWindowHours       = cfg['deliveryTimeWindowHours'];
        if (cfg['failedDeliveryRetryAttempts'] !== undefined)   this.failedDeliveryRetryAttempts   = cfg['failedDeliveryRetryAttempts'];
        if (cfg['autoReassignOnInactivity'] !== undefined)      this.autoReassignOnInactivity      = cfg['autoReassignOnInactivity'];
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  save(): void {
    this.saving = true;
    this.error = '';
    this.configService.saveConfig(this.MODULE, {
      maxStopsPerRoute: this.maxStopsPerRoute,
      maxDeliveriesPerRiderPerDay: this.maxDeliveriesPerRiderPerDay,
      deliveryTimeWindowHours: this.deliveryTimeWindowHours,
      failedDeliveryRetryAttempts: this.failedDeliveryRetryAttempts,
      autoReassignOnInactivity: this.autoReassignOnInactivity,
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
