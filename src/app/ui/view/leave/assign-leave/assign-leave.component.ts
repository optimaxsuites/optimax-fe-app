import { Component, OnInit } from '@angular/core';
import { MessageService } from 'primeng/api';
import { LeaveApiService } from '../../../service/leave-api.service';
import { forkJoin } from 'rxjs';
import { catchError, map, of } from 'rxjs';

@Component({
  selector: 'app-assign-leave',
  templateUrl: './assign-leave.component.html',
  styleUrl: './assign-leave.component.scss',
  providers: [MessageService],
})
export class AssignLeaveComponent implements OnInit {
  constructor(
    private messageService: MessageService,
    private leaveApi: LeaveApiService,
  ) {}

  employees: any[] = [];
  leaveTypes: any[] = [];
  selectedEmployee: any[] = [];
  selectedLeaveType: any = null;
  fromDate = '';
  toDate = '';
  comment = '';
  submitting = false;

  ngOnInit(): void {
    forkJoin({
      employees: this.leaveApi.getEmployees().pipe(catchError(() => of([]))),
      leaveTypes: this.leaveApi.getLeaveTypes().pipe(catchError(() => of([]))),
    }).subscribe(({ employees, leaveTypes }) => {
      const emps = Array.isArray(employees) ? employees : (employees as any)?.content ?? [];
      this.employees = emps.map((e: any) => ({
        fullname: `${e.firstName ?? ''} ${e.lastName ?? ''}`.trim(),
        userId: e.user?.userId ?? e.user?.id ?? null,
        employeeId: e.id,
      }));

      const types = Array.isArray(leaveTypes) ? leaveTypes : (leaveTypes as any)?.content ?? [];
      this.leaveTypes = types;
    });
  }

  assignLeave() {
    if (!this.selectedEmployee?.length || !this.fromDate || !this.toDate || !this.selectedLeaveType) {
      this.messageService.add({ severity: 'error', summary: 'Leave', detail: 'Please ensure all required fields are filled', key: 'tl', life: 3000 });
      return;
    }

    const from = new Date(`${this.fromDate}T12:00:00`);
    const to = new Date(`${this.toDate}T12:00:00`);
    if (to.getTime() < from.getTime()) {
      this.messageService.add({ severity: 'error', summary: 'Leave', detail: 'The end date cannot be before the start date', key: 'tl', life: 3000 });
      return;
    }
    // Inclusive of both ends, like the leave request screen (24th–28th is 5 days, not 4).
    const totalDays = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;

    // Leave records are keyed by the employee's user account; without one the record can't be linked.
    const noAccount = this.selectedEmployee.filter(emp => emp.userId == null);
    if (noAccount.length) {
      this.messageService.add({ severity: 'warn', summary: 'Leave', detail: `Skipped ${noAccount.map(e => e.fullname).join(', ')}: no user account linked to the employee record`, key: 'tl', life: 5000 });
    }
    const targets = this.selectedEmployee.filter(emp => emp.userId != null);
    if (!targets.length) return;

    const calls = targets.map(emp => {
      const payload = {
        createdBy: emp.userId,
        leaveTypeId: this.selectedLeaveType?.id ?? this.selectedLeaveType,
        // Same date-time format the other leave screens send; a bare yyyy-MM-dd isn't a date-time.
        startDate: `${this.fromDate}T12:00:00`,
        endDate: `${this.toDate}T12:00:00`,
        totalDays,
        planReason: this.comment || 'Admin assigned',
        status: 'APPROVED',
      };
      return this.leaveApi.createLeavePlanRecord(payload).pipe(map(r => r ?? {}), catchError(err => {
        console.error('Assign leave error for', emp.fullname, err);
        return of(null);
      }));
    });

    this.submitting = true;
    forkJoin(calls).subscribe({
      next: results => {
        this.submitting = false;
        const failed = results.filter(r => r === null).length;
        if (failed === 0) {
          this.messageService.add({ severity: 'success', summary: 'Leave', detail: `Leave assigned to ${results.length} employee(s) successfully`, key: 'tl', life: 3000 });
        } else {
          this.messageService.add({ severity: 'warn', summary: 'Leave', detail: `${results.length - failed} succeeded, ${failed} failed`, key: 'tl', life: 4000 });
        }
        this.selectedEmployee = [];
        this.fromDate = '';
        this.toDate = '';
        this.comment = '';
        this.selectedLeaveType = null;
      },
      error: () => {
        this.submitting = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to assign leave', key: 'tl', life: 3000 });
      },
    });
  }
}
