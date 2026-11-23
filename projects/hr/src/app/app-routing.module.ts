import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AppHrComponent } from './app.component';
import { RecruitmentComponent } from './ui/view/recruitment/recruitment.component';
import { LeaveComponent } from './ui/view/leave/leave.component';
import { AttendanceComponent } from './ui/view/attendance/attendance.component';
import { EmployeeManagementComponent } from './ui/view/employee-management/employee-management.component';
import { PerformanceComponent } from './ui/view/performance/performance.component';
import { EmployeePayrollComponent } from './ui/view/payroll/employee-payroll/employee-payroll.component';
import { PayrollDashboardComponent } from './ui/view/payroll/payroll-dashboard/payroll-dashboard.component';
import { EmployeePayslipListComponent } from './ui/view/payroll/employee-payslip-list/employee-payslip-list.component';
import { PayrollDisbursementComponent } from './ui/view/payroll/payroll-disbursement/payroll-disbursement.component';
import { BonusDisbursementComponent } from './ui/view/payroll/bonus-disbursement/bonus-disbursement.component';
import { MygoalComponent } from './ui/view/performance/mygoal/mygoal.component';
import { AddEmployeeFormComponent } from './ui/view/employee-management/add-employee-form/add-employee-form.component';
import { GuarantorConfirmationComponent } from './ui/view/employee-management/guarantor-confirmation/guarantor-confirmation.component';
import { MasterComponent } from './master.component';
import { ProjectListComponent } from './ui/view/project/project-list/project-list.component';
import { ProjectComponent } from './ui/view/project/project.component';
import { SchedulingComponent } from './ui/view/scheduling/scheduling/scheduling.component';
import { LoanComponent } from './ui/view/loan-management/loan.component';
import { LoanDashboardComponent } from './ui/view/loan-management/loan-dashboard/loan-dashboard.component';
import { LoanApprovalUiComponent } from './ui/view/loan-management/loan-approval-ui/loan-approval-ui.component';
import { LoanDetailsComponent } from './ui/view/loan-management/loan-details/loan-details.component';
import { EmployeeLoanHistoryComponent } from './ui/view/loan-management/employee-loan-history/employee-loan-history.component';
import { EmployeeDashboardComponent } from './ui/view/loan-management/employee-loan-dashboard/employee-loan-dashboard.component';
import { LoanReportsComponent } from './ui/view/loan-management/loan-reports/loan-reports.component';
import { EmployeePaymentHistoryPageComponent } from './ui/view/loan-management/employee-payment-history-page/employee-payment-history-page.component';
import { LoanDisbursementUiComponent } from './ui/view/loan-management/loan-disbursement-ui/loan-disbursement-ui.component';
import { CooperativeDashboardComponent } from './ui/view/loan-management/cooperative-dashboard/cooperative-dashboard.component';
import { CooperativeLoansComponent } from './ui/view/loan-management/cooperative-loans/cooperative-loans.component';
import { CooperativeLoanDetailComponent } from './ui/view/loan-management/cooperative-loan-detail/cooperative-loan-detail.component';
import { CooperativeMembersComponent } from './ui/view/loan-management/cooperative-members/cooperative-members.component';
import { CooperativeMemberDetailComponent } from './ui/view/loan-management/cooperative-member-detail/cooperative-member-detail.component';
import { CooperativeMemberFormComponent } from './ui/view/loan-management/cooperative-member-form/cooperative-member-form.component';
import { CooperativeMemberLoanHistoryComponent } from './ui/view/loan-management/cooperative-member-loan-history/cooperative-member-loan-history.component';
// import { QueryComponent } from './ui/view/query/query.component';
import { EmployeeProfileDashboardComponent } from './ui/view/employee-dashboard/employee-profile-dashboard.component';
import { CooperativeMemberDashboardComponent } from './ui/view/loan-management/cooperative-member-dashboard/cooperative-member-dashboard.component';
import { CooperativeMemberLoansComponent } from './ui/view/loan-management/cooperative-member-loans/cooperative-member-loans.component';
import { CooperativeMemberGroupDashboardComponent } from './ui/view/loan-management/cooperative-member-group-dashboard/cooperative-member-group-dashboard.component';
import { CooperativeLoanGroupsComponent } from './ui/view/loan-management/cooperative-loan-groups/cooperative-loan-groups.component';
import { CooperativeGroupJoinHistoryComponent } from './ui/view/loan-management/cooperative-group-join-history/cooperative-group-join-history.component';
import { CooperativeGracePeriodRequestsManagementComponent } from './ui/view/loan-management/cooperative-grace-period-requests-management/cooperative-grace-period-requests-management.component';
import { LoanRequestFormComponent } from './ui/view/loan-management/loan-request-form/loan-request-form.component';
import { ShiftAssignmentComponent } from './ui/view/workschedule-shifts/shift-assignment/shift-assignment.component';
import { ShiftCalendarComponent } from './ui/view/workschedule-shifts/shift-calendar/shift-calendar.component';
import { ShiftFormComponent } from './ui/view/workschedule-shifts/shift-form/shift-form.component';
import { ShiftListComponent } from './ui/view/workschedule-shifts/shift-list/shift-list.component';
// import { PayrolExtrasComponent } from './ui/view/payrol-extras/payrol-extras.component';
import { LoanPurposeManagementComponent } from './ui/view/loan-management/loan-purpose-management/loan-purpose-management.component';
import { CooperativeLoanPurposeManagementComponent } from './ui/view/loan-management/cooperative-loan-purpose-management/cooperative-loan-purpose-management.component';
import { CooperativeLoanApprovalUiComponent } from './ui/view/loan-management/cooperative-loan-approval-ui/cooperative-loan-approval-ui.component';
import { CooperativeLoanDisbursementUiComponent } from './ui/view/loan-management/cooperative-loan-disbursement-ui/cooperative-loan-disbursement-ui.component';
import { CooperativeLoanReportsComponent } from './ui/view/loan-management/cooperative-loan-reports/cooperative-loan-reports.component';
import { PayrolExtrasComponent } from './ui/view/payrol-extras/payrol-extras.component';
import { ProfileChangeRequestsComponent } from './ui/view/profile-change-requests/profile-change-requests.component';
import { LoanGracePeriodRequestsManagementComponent } from './ui/view/loan-management/loan-grace-period-request-management/loan-grace-period-requests-management.component';
import { CooperativePatronageDistributionComponent } from './ui/view/loan-management/cooperative-patronage-distribution/cooperative-patronage-distribution.component';
import { ProductivityWorkspaceComponent } from './ui/view/productivity/productivity-workspace.component';
import { HrSettingsComponent } from './ui/view/settings/hr-settings.component';
import { UserProfileComponent } from './ui/view/user-profile/user-profile.component';
import { HrAnalyticsDashboardComponent } from './ui/view/analytics/hr-analytics-dashboard.component';
import { OvertimeManagementComponent } from './ui/view/overtime/overtime-management.component';
import { OrgChartComponent } from './ui/view/org-chart/org-chart.component';
import { HrReportsComponent } from './ui/view/hr-reports/hr-reports.component';
import { PreOnboardingFormComponent } from './ui/view/employee-management/pre-onboarding-form/pre-onboarding-form.component';
import { OffboardingFormComponent } from './ui/view/employee-management/offboarding-form/offboarding-form.component';
import { EmployeeUpdateFormComponent } from './ui/view/employee-management/employee-update-form/employee-update-form.component';
import { EmployeeOnboardingFormComponent } from './ui/view/employee-management/employee-onboarding-form/employee-onboarding-form.component';
import { PayrollCorrectionComponent } from './ui/view/payroll/payroll-correction/payroll-correction.component';
import { EmployeeHistoryComponent } from './ui/view/attendance/admin/employee-history/employee-history.component';

const DEFAULT_LOAN_ROUTE = 'loan/uu';
/** Where the app opens, and where unknown URLs land. Old loan-dashboard links still go to DEFAULT_LOAN_ROUTE. */
const DEFAULT_HOME_ROUTE = 'payroll/uu';

const routes: Routes = [
  // Attendance Routes - Specific paths must come BEFORE parameterized paths
  {
    path: 'attendance/employee-history',
    component: EmployeeHistoryComponent,
  },
  {
    path: 'admin/hr/attendance',
    redirectTo: 'admin/hr/attendance/uu',
    pathMatch: 'full',
  },
  {
    path: 'admin/hr/attendance/:uuid',
    component: AttendanceComponent,
  },
  {
    path: 'attendance/:uuid',
    component: AttendanceComponent,
  },

  // Onboarding Routes
  {
    path: 'user/onboarding/:id/:uuid',
    component: EmployeeOnboardingFormComponent,
  },

  // Guarantor Routes
  {
    path: 'guarantor/confirm/:token/:uuid',
    component: GuarantorConfirmationComponent,
  },

  {
    path: '',
    redirectTo: DEFAULT_HOME_ROUTE,
    pathMatch: 'full',
  },
  // {
  //   path: 'loan-dashboard',
  //   redirectTo: 'loan/uu',
  //   pathMatch: 'full'
  // },
  {
    path: 'loan-dashboard/:legacyId',
    redirectTo: DEFAULT_LOAN_ROUTE,
    pathMatch: 'full',
  },
  {
    path: 'admin/hr/loan-dashboard',
    redirectTo: DEFAULT_LOAN_ROUTE,
    pathMatch: 'full',
  },
  {
    path: 'admin/hr/loan-dashboard/:legacyId',
    redirectTo: DEFAULT_LOAN_ROUTE,
    pathMatch: 'full',
  },
  {
    path: 'admin/hr/loan-management/loan-dashboard',
    redirectTo: DEFAULT_LOAN_ROUTE,
    pathMatch: 'full',
  },
  {
    path: 'admin/hr/loan-management/loan-dashboard/:uuid',
    component: LoanDashboardComponent,
  },
  {
    path: 'guarantor/confirm/:token',
    component: GuarantorConfirmationComponent,
  },
  {
    path: 'me/:uuid',
    component: EmployeeProfileDashboardComponent,
  },
  {
    path: 'employee-dashboard/:uuid',
    component: EmployeeProfileDashboardComponent,
  },
  {
    path: 'loan/:uuid',
    component: LoanComponent,
  },
  {
    path: 'admin/hr/loan/:uuid',
    component: LoanComponent,
  },
  {
    path: 'loan-management/loan-dashboard/:uuid',
    component: LoanDashboardComponent,
  },
  {
    path: 'loan-management/request-for-loan/:uuid',
    component: LoanRequestFormComponent,
  },
  {
    path: 'admin/hr/loan-management/request-for-loan/:uuid',
    component: LoanRequestFormComponent,
  },
  {
    path: 'loan-management/loan-approval/:uuid',
    component: LoanApprovalUiComponent,
  },
  {
    path: 'admin/hr/loan-management/loan-approval/:uuid',
    component: LoanApprovalUiComponent,
  },
  {
    path: 'loan-management/loan-disbursement/:uuid',
    component: LoanDisbursementUiComponent,
  },
  {
    path: 'loan-management/loan-purposes/:uuid',
    component: LoanPurposeManagementComponent,
  },
  {
    path: 'admin/hr/loan-management/loan-purposes/:uuid',
    component: LoanPurposeManagementComponent,
  },
  {
    path: 'cooperative/loan-purposes/:uuid',
    component: CooperativeLoanPurposeManagementComponent,
  },
  {
    path: 'admin/hr/cooperative/loan-purposes/:uuid',
    component: CooperativeLoanPurposeManagementComponent,
  },
  {
    path: 'admin/hr/loan-management/loan-disbursement/:uuid',
    component: LoanDisbursementUiComponent,
  },

  {
    path: 'loan-management/grace-period-requests/:uuid',
    component: LoanGracePeriodRequestsManagementComponent,
  },
  {
    path: 'admin/hr/loan-management/grace-period-requests/:uuid',
    component: LoanGracePeriodRequestsManagementComponent,
  },
  // Added missing route for loan-grace-period-requests (with 'loan-' in path)
  {
    path: 'loan-management/loan-grace-period-requests/:uuid',
    component: LoanGracePeriodRequestsManagementComponent,
  },
  {
    path: 'admin/hr/loan-management/loan-grace-period-requests/:uuid',
    component: LoanGracePeriodRequestsManagementComponent,
  },

  // {
  //   path: 'loan-management.loan-details/:loanId',
  //   component: LoanDetailsComponent
  //  },
  {
    path: 'loan-management/loan-details/:loanId/:uuid',
    component: LoanDetailsComponent,
  },
  {
    path: 'admin/hr/loan-management/loan-details/:loanId/:uuid',
    component: LoanDetailsComponent,
  },
  {
    path: 'loan-management/cooperative-member-loan-history/:memberId/:uuid',
    component: CooperativeMemberLoanHistoryComponent,
  },
  {
    path: 'loan-management/employee-loan-history/:employeeId/:uuid',
    component: EmployeeLoanHistoryComponent,
  },
  {
    path: 'admin/hr/loan-management/cooperative-member-loan-history/:memberId/:uuid',
    component: CooperativeMemberLoanHistoryComponent,
  },
  {
    path: 'admin/hr/loan-management/employee-loan-history/:employeeId/:uuid',
    component: EmployeeLoanHistoryComponent,
  },
  {
    path: 'loan-management/payment-history/:uuid',
    component: EmployeePaymentHistoryPageComponent,
  },
  {
    path: 'admin/hr/loan-management/payment-history/:uuid',
    component: EmployeePaymentHistoryPageComponent,
  },
  {
    path: 'loan-management/reports/:uuid',
    component: LoanReportsComponent,
  },
  {
    path: 'admin/hr/loan-management/reports/:uuid',
    component: LoanReportsComponent,
  },
  {
    path: 'admin/hr/loan-management/loans/:uuid',
    component: LoanDashboardComponent,
  },
  // Cooperative Routes
  {
    path: 'cooperative/dashboard/:uuid',
    component: CooperativeDashboardComponent,
  },
  {
    path: 'admin/hr/cooperative/dashboard/:uuid',
    component: CooperativeDashboardComponent,
  },
  {
    path: 'cooperative/members/:uuid',
    component: CooperativeMembersComponent,
  },
  {
    path: 'cooperative/members/add/:uuid',
    component: CooperativeMemberFormComponent,
  },
  {
    path: 'cooperative/members/edit/:id/:uuid',
    component: CooperativeMemberFormComponent,
  },
  {
    path: 'cooperative/members/:id/:uuid',
    component: CooperativeMemberDetailComponent,
  },
  {
    path: 'admin/hr/cooperative/members/:uuid',
    component: CooperativeMembersComponent,
  },
  {
    path: 'admin/hr/cooperative/members/add/:uuid',
    component: CooperativeMemberFormComponent,
  },
  {
    path: 'admin/hr/cooperative/members/edit/:id/:uuid',
    component: CooperativeMemberFormComponent,
  },
  {
    path: 'admin/hr/cooperative/members/:id/:uuid',
    component: CooperativeMemberDetailComponent,
  },
  {
    path: 'cooperative/loans/:uuid',
    component: CooperativeLoansComponent,
  },
  {
    path: 'cooperative/loans/:id/:uuid',
    component: CooperativeLoanDetailComponent,
  },
  {
    path: 'admin/hr/cooperative/loans/:uuid',
    component: CooperativeLoansComponent,
  },
  {
    path: 'admin/hr/cooperative/loans/:id/:uuid',
    component: CooperativeLoanDetailComponent,
  },
  {
    path: 'cooperative/groups/:uuid',
    component: CooperativeLoanGroupsComponent,
  },
  {
    path: 'cooperative/patronage-distribution/:uuid',
    component: CooperativePatronageDistributionComponent,
  },
  {
    path: 'admin/hr/cooperative/patronage-distribution/:uuid',
    component: CooperativePatronageDistributionComponent,
  },
  {
    path: 'admin/hr/cooperative/groups/:uuid',
    component: CooperativeLoanGroupsComponent,
  },
  {
    path: 'cooperative/group-join-applications/:uuid',
    component: CooperativeGroupJoinHistoryComponent,
  },
  {
    path: 'admin/hr/cooperative/group-join-applications/:uuid',
    component: CooperativeGroupJoinHistoryComponent,
  },
  {
    path: 'cooperative/grace-period-requests/:uuid',
    component: CooperativeGracePeriodRequestsManagementComponent,
  },
  {
    path: 'admin/hr/cooperative/grace-period-requests/:uuid',
    component: CooperativeGracePeriodRequestsManagementComponent,
  },
  {
    path: 'cooperative/loan-approval/:uuid',
    component: CooperativeLoanApprovalUiComponent,
  },
  {
    path: 'admin/hr/cooperative/loan-approval/:uuid',
    component: CooperativeLoanApprovalUiComponent,
  },
  {
    path: 'cooperative/loan-disbursement/:uuid',
    component: CooperativeLoanDisbursementUiComponent,
  },
  {
    path: 'admin/hr/cooperative/loan-disbursement/:uuid',
    component: CooperativeLoanDisbursementUiComponent,
  },
  {
    path: 'cooperative/reports/:uuid',
    component: CooperativeLoanReportsComponent,
  },
  {
    path: 'admin/hr/cooperative/reports/:uuid',
    component: CooperativeLoanReportsComponent,
  },
  // Member routes
  {
    path: 'member/cooperative/dashboard/:uuid',
    component: CooperativeMemberDashboardComponent,
  },
  {
    path: 'member/cooperative/my-loans/:uuid',
    component: CooperativeMemberLoansComponent,
  },
  {
    path: 'member/cooperative/groups/:groupId/:uuid',
    component: CooperativeMemberGroupDashboardComponent,
  },
  {
    path: 'member/cooperative/loans/:id/:uuid',
    // The member's own loan (read-only, ownership-checked). This used to point at the member-detail
    // page, which read the loan id as a member id and showed someone else's profile.
    component: CooperativeLoanDetailComponent,
  },
  {
    path: 'admin/hr/member/cooperative/dashboard/:uuid',
    component: CooperativeMemberDashboardComponent,
  },
  {
    path: 'admin/hr/member/cooperative/my-loans/:uuid',
    component: CooperativeMemberLoansComponent,
  },
  {
    path: 'admin/hr/member/cooperative/groups/:groupId/:uuid',
    component: CooperativeMemberGroupDashboardComponent,
  },
  {
    path: 'admin/hr/member/cooperative/loans/:id/:uuid',
    // The member's own loan (read-only, ownership-checked). This used to point at the member-detail
    // page, which read the loan id as a member id and showed someone else's profile.
    component: CooperativeLoanDetailComponent,
  },
  {
    path: 'leave/:uuid',
    component: LeaveComponent,
  },
  // {
  //   path: 'employee-management/:uuid',
  //   component: EmployeeManagementComponent,
  // },
  {
    path: 'recruitment/:uuid',
    component: RecruitmentComponent,
  },

  {
    path: 'performance/:uuid',
    component: ProductivityWorkspaceComponent,
  },
  {
    path: 'productivity/:uuid',
    component: ProductivityWorkspaceComponent,
  },
  {
    path: 'employee-management/:uuid',
    component: EmployeeManagementComponent,
  },
  {
    path: 'payroll-dashboard/:uuid',
    component: PayrollDashboardComponent,
  },
  {
    path: 'payroll/:uuid',
    component: EmployeePayrollComponent,
  },
  {
    path: 'payroll-operations/:uuid',
    component: PayrolExtrasComponent,
  },
  {
    path: 'bonus-disbursement/:uuid',
    component: BonusDisbursementComponent,
  },
  {
    path: 'admin/hr/bonus-disbursement/:uuid',
    component: BonusDisbursementComponent,
  },
  {
    path: 'payroll-correction/:uuid',
    component: PayrollCorrectionComponent,
  },
  {
    path: 'admin/hr/payroll-correction/:uuid',
    component: PayrollCorrectionComponent,
  },
  {
    path: 'payroll-disbursement/:uuid',
    component: PayrollDisbursementComponent,
  },
  {
    path: 'admin/hr/payroll-disbursement/:uuid',
    component: PayrollDisbursementComponent,
  },
  {
    path: 'admin/employee-payslip/:uuid',
    component: EmployeePayslipListComponent,
  },
  // {
  //   path: 'attendance/:uuid',
  //   component: AttendanceComponent,
  // },
  { path: 'mygoal', component: MygoalComponent },

  // {
  //   path: 'onboarding/:id/:uuid',
  //   component: AddEmployeeFormComponent,
  // },
  {
    path: 'project/:uuid',
    component: ProjectComponent,
  },
  {
    path: 'profile-change-requests/:uuid',
    component: ProfileChangeRequestsComponent,
  },
  {
    path: 'HR-settings/:uuid',
    component: HrSettingsComponent,
  },
  {
    path: 'user-profile/:uuid',
    component: UserProfileComponent,
  },
  {
    path: 'analytics/:uuid',
    component: HrAnalyticsDashboardComponent,
  },
  {
    path: 'work-schedule/:uuid',
    component: SchedulingComponent,
  },
  {
    path: 'overtime/:uuid',
    component: OvertimeManagementComponent,
  },
  {
    path: 'org-chart/:uuid',
    component: OrgChartComponent,
  },
  {
    path: 'reports/:uuid',
    component: HrReportsComponent,
  },
  {
    path: 'pre-onboarding-form/:uuid',
    component: PreOnboardingFormComponent,
  },
  {
    path: 'offboarding-form/:uuid',
    component: OffboardingFormComponent,
  },
  {
    path: 'employee-update-form/:uuid',
    component: EmployeeUpdateFormComponent,
  },
  // admin/hr/ prefixed mirrors — navigation links generate these full paths
  { path: 'admin/hr/me/:uuid', component: EmployeeProfileDashboardComponent },
  {
    path: 'admin/hr/employee-management/:uuid',
    component: EmployeeManagementComponent,
  },
  { path: 'admin/hr/recruitment/:uuid', component: RecruitmentComponent },
  { path: 'admin/hr/leave/:uuid', component: LeaveComponent },
  { path: 'admin/hr/attendance/:uuid', component: AttendanceComponent },
  {
    path: 'admin/hr/payroll-dashboard/:uuid',
    component: PayrollDashboardComponent,
  },
  {
    path: 'admin/hr/payroll-operations/:uuid',
    component: PayrolExtrasComponent,
  },
  {
    path: 'admin/hr/performance/:uuid',
    component: ProductivityWorkspaceComponent,
  },
  { path: 'admin/hr/project/:uuid', component: ProjectComponent },
  {
    path: 'admin/hr/work-schedule',
    redirectTo: 'admin/hr/work-schedule/uu',
    pathMatch: 'full',
  },
  { path: 'admin/hr/work-schedule/:uuid', component: SchedulingComponent },
  {
    path: 'admin/hr/analytics/:uuid',
    component: HrAnalyticsDashboardComponent,
  },
  { path: 'admin/hr/overtime/:uuid', component: OvertimeManagementComponent },
  { path: 'admin/hr/org-chart/:uuid', component: OrgChartComponent },
  { path: 'admin/hr/reports/:uuid', component: HrReportsComponent },
  {
    path: 'admin/hr/pre-onboarding-form/:uuid',
    component: PreOnboardingFormComponent,
  },
  {
    // The directory's "Employee change requests" button and the sidebar link use this path.
    path: 'admin/hr/profile-change-requests/:uuid',
    component: ProfileChangeRequestsComponent,
  },
  {
    path: '**',
    redirectTo: DEFAULT_HOME_ROUTE,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AppHrRoutingModule {}
