import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of, throwError } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import { environment } from '../shared-component/environments/environment';
import { MailNotificationService } from './mailNotification.service';
import { EmployeeService } from './employee.service';
import {
  ProfileChangeRequestDTO,
  ProfileChangeRequestFilter,
  RequestStatus,
  FieldChangeType,
  RequestType,
  BankChangePayload,
} from '../model/profile-change-request.model';

@Injectable({
  providedIn: 'root',
})
export class ProfileChangeRequestService {
  private readonly STORAGE_KEY = 'optimax_profile_change_requests';
  private readonly baseUrl = `${environment.apiBaseUrl}/x/api/v2/hr/profileChangeRequests`;
  private readonly employeesUrl = `${environment.apiBaseUrl}/x/api/v2/hr/employees`;
  private requestsSubject = new BehaviorSubject<ProfileChangeRequestDTO[]>([]);
  public requests$ = this.requestsSubject.asObservable();

  constructor(
    private http: HttpClient,
    private mailNotificationService: MailNotificationService,
    private employeeService: EmployeeService
  ) {
    this.loadRequestsFromStorage();
  }

  /**
   * Submit a new profile change request.
   * A failed save is reported as an error. It used to be kept only in this browser's storage and
   * shown as "submitted", so HR never saw it on the dashboard.
   */
  submitProfileChangeRequest(request: ProfileChangeRequestDTO): Observable<ProfileChangeRequestDTO> {
    const preparedRequest = this.prepareLocalRequest(request);

    return this.http.post<any>(this.baseUrl, this.toApiPayload(preparedRequest)).pipe(
      map((response) => this.normalizeRequestResponse(response, preparedRequest)),
      tap((savedRequest) => this.upsertRequest(savedRequest)),
      catchError((error) => {
        console.error('Error submitting profile change request to backend:', error);
        return throwError(() => error);
      })
    );
  }

  /**
   * Get all profile change requests with optional filtering
   */
  getProfileChangeRequests(filter?: ProfileChangeRequestFilter): Observable<ProfileChangeRequestDTO[]> {
    return this.http.get<any>(`${this.baseUrl}?page=1&size=1000`).pipe(
      map((response) => this.normalizeRequestListResponse(response)),
      map((requests) => this.applyFilter(requests, filter)),
      tap((requests) => this.replaceOrMergeRequests(requests, filter)),
      catchError((error) => {
        console.error('Error loading profile change requests from backend:', error);
        return of(this.applyFilter(this.requestsSubject.value, filter));
      })
    );
  }

  /**
   * Get requests for a specific employee
   */
  getEmployeeRequests(employeeId: string | number): Observable<ProfileChangeRequestDTO[]> {
    return this.http.get<any>(`${this.baseUrl}/employee/${employeeId}`).pipe(
      map((response) => this.normalizeRequestListResponse(response)),
      map((requests) => this.applyFilter(requests, { employeeId })),
      tap((requests) => this.replaceEmployeeRequests(employeeId, requests)),
      catchError((error) => {
        console.error(`Error loading profile change requests for employee ${employeeId}:`, error);
        return of(this.applyFilter(this.requestsSubject.value, { employeeId }));
      })
    );
  }

  /**
   * Get a specific request by ID
   */
  getProfileChangeRequestById(id: string | number): Observable<ProfileChangeRequestDTO | null> {
    const request = this.requestsSubject.value.find((r) => String(r.id) === String(id)) || null;
    return of(request);

    // TODO: Replace with backend call when ready
    // return this.http.get<ProfileChangeRequestDTO>(
    //   `${this.baseUrl}/x/api/v2/hr/profile-change-requests/${id}`
    // );
  }

  /**
   * Approve a profile change request
   */
  approveProfileChangeRequest(id: string | number, processedBy: any, record: any): Observable<ProfileChangeRequestDTO> {
    const request = this.findRequestById(id);
    if (!request) {
      return throwError(() => new Error(`Profile change request ${id} was not found`));
    }

    const approvedRequest = this.withStatus(id, request, 'approved', processedBy);

    switch (record.fieldType) {
      case 'NOK':
        return this.applyNokChangesToEmployee(approvedRequest, record).pipe(
          switchMap(() => this.saveRequestStatus(approvedRequest))
        );

      case 'guarantor':
        return this.applyGuarantorChangesToEmployee(approvedRequest, record).pipe(
          switchMap(() => this.saveRequestStatus(approvedRequest))
        );

      default: 
        return this.applyApprovedChangesToEmployee(approvedRequest).pipe(
          switchMap(() => this.saveRequestStatus(approvedRequest))
        );
    }
  }

/** fieldName -> requested value, as entered on the change request. */
private requestedValues(request: ProfileChangeRequestDTO): Record<string, any> {
  const out: Record<string, any> = {};
  (request.request || []).forEach((change) => { out[change.fieldName] = change.value; });
  return out;
}

private requestedRecordId(request: ProfileChangeRequestDTO, record: any): number | null {
  const fromChanges = (request.request || []).find((c) => c.fieldName?.toLowerCase() === 'id');
  const id = record?.id ?? fromChanges?.value ?? fromChanges?.oldValue;
  return id != null && id !== '' ? Number(id) : null;
}

/**
 * Applies an approved next-of-kin request with the same endpoints and payload as the admin's direct
 * add / edit / delete. Before, "new" requests were approved without creating anything, and "change"
 * requests posted a payload that dropped the relationship and date of birth.
 */
applyNokChangesToEmployee(request: ProfileChangeRequestDTO, record: any): Observable<any> {
  const nokBaseUrl = `${environment.apiBaseUrl}/x/api/v2/hr/nextOfKins`;
  const v = this.requestedValues(request);
  const dto = {
    fullName: v['fullName'],
    email: v['email'] || null,
    phone: v['phone'] || null,
    address: v['address'] || null,
    relationship: v['relationship'] || null,
    DOB: v['DOB'] || null,
    emergencyContact: v['emergencyContact'] === true || v['emergencyContact'] === 'YES' ? 'YES' : 'NO',
    employeeId: request.employeeId,
  };
  const id = this.requestedRecordId(request, record);

  switch (record.type) {
    case 'new': {
      const fd = new FormData();
      fd.append('nextOfKinDTO', new Blob([JSON.stringify(dto)], { type: 'application/json' }));
      return this.http.post<any>(nokBaseUrl, fd);
    }
    case 'change':
      if (id == null) return throwError(() => new Error('The next of kin record to change was not found'));
      return this.http.put<any>(`${nokBaseUrl}/${id}`, dto);

    case 'delete':
      if (id == null) return throwError(() => new Error('The next of kin record to delete was not found'));
      return this.http.delete<any>(`${nokBaseUrl}/${id}`);

    default:
      return throwError(() => new Error(`Unsupported next of kin change type: ${record.type}`));
  }
}

/**
 * Applies an approved guarantor request (it used to only read the employee, so approving changed nothing).
 * Mirrors the admin's direct add / edit / delete in GuarantorChangeRequestComponent.
 */
applyGuarantorChangesToEmployee(request: ProfileChangeRequestDTO, record: any): Observable<any> {
  const guarantorUrl = `${environment.apiBaseUrl}/x/api/v2/hr/guarantors`;
  const v = this.requestedValues(request);
  const dto = {
    fullName: v['fullName'],
    email: v['email'] || null,
    phone: v['phone'] || null,
    address: v['address'] || null,
    relationship: v['relationship'] || null,
    yearsKnown: v['yearsKnown'] || null,
    employeeId: request.employeeId,
  };

  switch (record.type) {
    case 'new': {
      const fd = new FormData();
      fd.append('guarantor', new Blob([JSON.stringify(dto)], { type: 'application/json' }));
      return this.http.post<any>(guarantorUrl, fd);
    }
    case 'change': {
      const knownId = this.requestedRecordId(request, record);
      if (knownId != null) return this.http.put<any>(`${guarantorUrl}/${knownId}`, dto);
      // Edit requests don't carry the guarantor id: find the employee's guarantor by its current name.
      const oldName = (request.request || []).find((c) => c.fieldName === 'fullName')?.oldValue;
      return this.http.get<any>(`${guarantorUrl}/getGuarantorByEmployeeId/${request.employeeId}`).pipe(
        map((res) => {
          const raw = res?.data ?? res?.content ?? res;
          return Array.isArray(raw) ? raw : raw ? [raw] : [];
        }),
        switchMap((list: any[]) => {
          const match = list.find((g) => String(g?.fullName ?? '').trim().toLowerCase() === String(oldName ?? '').trim().toLowerCase())
            ?? (list.length === 1 ? list[0] : null);
          if (!match?.id) return throwError(() => new Error('The guarantor record to change was not found'));
          return this.http.put<any>(`${guarantorUrl}/${match.id}`, dto);
        })
      );
    }
    case 'delete': {
      const id = this.requestedRecordId(request, record);
      if (id == null) return throwError(() => new Error('The guarantor record to delete was not found'));
      return this.http.delete<any>(`${guarantorUrl}/${id}`);
    }
    default:
      return throwError(() => new Error(`Unsupported guarantor change type: ${record.type}`));
  }
}

  /**
   * Reject a profile change request
   */
  rejectProfileChangeRequest(id: string | number, rejectionReason: string, processedBy: any): Observable<ProfileChangeRequestDTO> {
    const request = this.findRequestById(id);
    if (!request) {
      return throwError(() => new Error(`Profile change request ${id} was not found`));
    }

    const rejectedRequest = this.withStatus(id, request, 'rejected', processedBy, rejectionReason);
    return this.saveRequestStatus(rejectedRequest);
  }

  /**
   * Delete a profile change request
   */
  deleteProfileChangeRequest(id: string | number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`).pipe(
      tap(() => {
        const updated = this.requestsSubject.value.filter(r => String(r.id) !== String(id));
        this.requestsSubject.next(updated);
        this.saveRequestsToStorage(updated);
      })
    );
  }

  /**
   * Create a bank change request using the generic structure
   */
  submitBankChangeRequest(
    employeeId: string | number,
    employeeName: string,
    currentBank: BankChangePayload,
    requestedBank: BankChangePayload,
    reason?: string,
    employeeEmail?: string
  ): Observable<ProfileChangeRequestDTO> {
    const request: ProfileChangeRequestDTO = {
      employeeId,
      employeeName,
      employeeEmail,
      requestType: 'change',
      fieldChangeType: 'bank',
      request: [
        {
          fieldName: 'bankName',
          value: requestedBank.bankName,
          oldValue: currentBank.bankName,
        },
        {
          fieldName: 'accountNumber',
          value: requestedBank.accountNumber,
          oldValue: currentBank.accountNumber,
        },
      ],
      reason,
      status: 'pending',
      submittedDate: new Date(),
    };

    return this.submitProfileChangeRequest(request);
  }

  /**
   * Get pending requests count
   */
  getPendingRequestsCount(employeeId?: string | number): Observable<number> {
    let requests = this.requestsSubject.value.filter((r) => r.status === 'pending');
    if (employeeId) {
      requests = requests.filter((r) => String(r.employeeId) === String(employeeId));
    }
    return of(requests.length);
  }

  /**
   * Load requests from localStorage
   */
  private loadRequestsFromStorage(): void {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const requests: ProfileChangeRequestDTO[] = JSON.parse(stored);
        // Convert date strings back to Date objects
        requests.forEach((r) => {
          r.submittedDate = new Date(r.submittedDate);
          if (r.processedDate) {
            r.processedDate = new Date(r.processedDate);
          }
        });
        this.requestsSubject.next(requests);
      }
    } catch (error) {
      console.error('Error loading profile change requests from storage:', error);
    }
  }

  /**
   * Save requests to localStorage
   */
  private saveRequestsToStorage(requests: ProfileChangeRequestDTO[]): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(requests));
    } catch (error) {
      console.error('Error saving profile change requests to storage:', error);
    }
  }

  /**
   * Clear all requests (for testing/reset)
   */
  clearAllRequests(): void {
    this.requestsSubject.next([]);
    localStorage.removeItem(this.STORAGE_KEY);
  }

  private prepareLocalRequest(request: ProfileChangeRequestDTO): ProfileChangeRequestDTO {
    return {
      ...request,
      id: request.id || `req_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
      submittedDate: request.submittedDate || new Date(),
      status: request.status || 'pending',
    };
  }

  private toApiPayload(request: ProfileChangeRequestDTO): any {
    return {
      id: typeof request.id === 'number' ? request.id : parseInt(String(request.id).replace(/\D/g, '')) || 0,
      employeeId: Number(request.employeeId) || null,
      requestType: request.requestType,
      fieldChangeType: request.fieldChangeType,
      request: request.request.map((item) => ({
        id: item.id || 0,
        profileChangeRequestId: item.profileChangeRequestId || 0,
        fieldName: item.fieldName,
        value: String(item.value ?? ''),
        oldValue: String(item.oldValue ?? ''),
      })),
      reason: request.reason || '',
      status: request.status,
      submittedDate: this.toIsoDate(request.submittedDate),
      processedDate: request.processedDate ? this.toIsoDate(request.processedDate) : null,
      processedBy: this.getProcessedById(request.processedBy),
      rejectionReason: request.rejectionReason || '',
    };
  }

  private normalizeRequestResponse(response: any, fallback?: ProfileChangeRequestDTO): ProfileChangeRequestDTO {
    const raw = response?.data ?? response?.result ?? response ?? {};
    const request = this.fromApiRequest(raw);
    return {
      ...fallback,
      ...request,
      employeeName: fallback?.employeeName || request.employeeName,
      employeeEmail: fallback?.employeeEmail || request.employeeEmail,
    };
  }

  private normalizeRequestListResponse(response: any): ProfileChangeRequestDTO[] {
    const raw = response?.data?.content
      ?? response?.data?.items
      ?? response?.data
      ?? response?.content
      ?? response?.items
      ?? response;

    if (!Array.isArray(raw)) {
      return [];
    }

    return raw.map((item) => this.fromApiRequest(item));
  }

  private fromApiRequest(raw: any): ProfileChangeRequestDTO {
    const employee = raw?.employee;
    const employeeName = raw?.employeeName
      || [employee?.firstName, employee?.lastName].filter(Boolean).join(' ').trim()
      || undefined;

    return {
      id: raw?.id,
      employeeId: raw?.employeeId ?? employee?.id,
      employeeUserId: employee?.userId ?? employee?.user?.userId ?? employee?.user?.id,
      employeeName,
      employeeEmail: raw?.employeeEmail || employee?.workEmail || employee?.email,
      requestType: raw?.requestType,
      fieldChangeType: raw?.fieldChangeType,
      request: Array.isArray(raw?.request) ? raw.request.map((item: any) => ({
        id: item?.id,
        profileChangeRequestId: item?.profileChangeRequestId ?? item?.profileChangeRequest?.id,
        fieldName: item?.fieldName,
        value: item?.value,
        oldValue: item?.oldValue,
      })) : [],
      reason: raw?.reason,
      status: raw?.status || 'pending',
      submittedDate: this.fromApiDate(raw?.submittedDate) || new Date(),
      processedDate: this.fromApiDate(raw?.processedDate),
      processedBy: this.normalizeProcessedBy(raw?.processedBy),
      rejectionReason: raw?.rejectionReason,
    };
  }

  private applyFilter(
    requests: ProfileChangeRequestDTO[],
    filter?: ProfileChangeRequestFilter
  ): ProfileChangeRequestDTO[] {
    let filtered = [...requests];

    if (filter?.status) {
      filtered = filtered.filter((r) => r.status === filter.status);
    }
    if (filter?.fieldChangeType) {
      filtered = filtered.filter((r) => r.fieldChangeType === filter.fieldChangeType);
    }
    if (filter?.employeeId) {
      filtered = filtered.filter((r) => String(r.employeeId) === String(filter.employeeId));
    }

    return filtered;
  }

  private upsertRequest(request: ProfileChangeRequestDTO): void {
    const requests = this.requestsSubject.value;
    const existingIndex = requests.findIndex((r) => String(r.id) === String(request.id));
    const updated = existingIndex >= 0
      ? requests.map((item, index) => index === existingIndex ? request : item)
      : [request, ...requests];

    this.requestsSubject.next(updated);
    this.saveRequestsToStorage(updated);
  }

  private findRequestById(id: string | number): ProfileChangeRequestDTO | undefined {
    return this.requestsSubject.value.find((r) => String(r.id) === String(id));
  }

  private withStatus(
    id: string | number,
    request: ProfileChangeRequestDTO,
    status: RequestStatus,
    processedBy: any,
    rejectionReason = ''
  ): ProfileChangeRequestDTO {
    return {
      ...request,
      id,
      status,
      processedDate: new Date(),
      processedBy,
      rejectionReason,
    };
  }

  private saveRequestStatus(request: ProfileChangeRequestDTO): Observable<ProfileChangeRequestDTO> {
    return this.http.put<any>(`${this.baseUrl}/${request.id}`, this.toApiPayload(request)).pipe(
      map((response) => this.normalizeRequestResponse(response, request)),
      tap((updatedRequest) => {
        this.upsertRequest(updatedRequest);
        this.sendDecisionNotification(updatedRequest);
      })
    );
  }

  private applyApprovedChangesToEmployee(request: ProfileChangeRequestDTO): Observable<any> {
    const employeeId = request.employeeId;
    if (!employeeId) {
      return throwError(() => new Error('Cannot approve request without an employee id'));
    }

    return this.http.get<any>(`${this.employeesUrl}/${employeeId}`).pipe(
      map((response) => response?.data ?? response?.result ?? response),
      map((employee) => this.buildUpdatedEmployeePayload(employee, request)),
      switchMap((employeePayload) =>
        this.http.put<any>(`${this.employeesUrl}/${employeePayload.id}`, employeePayload)
      ),
      // The cached employee list (payroll bank export, employee list) would otherwise keep the old details.
      tap(() => this.employeeService.markEmployeesStale())
    );
  }

  private buildUpdatedEmployeePayload(employee: any, request: ProfileChangeRequestDTO): any {
    const updatedEmployee = {
      ...employee,
      id: Number(request.employeeId) || employee?.id,
    };

    request.request.forEach((change) => {
      updatedEmployee[change.fieldName] = change.value;
    });

    // Keep the employee's other plain fields (staff number, bank sort code, …): the normalized payload
    // alone omitted them, so approving e.g. a bank change could blank them on the employee record.
    // Nested objects stay out; they are sent as the *Id fields of the normalized payload.
    const scalars: any = {};
    Object.entries(updatedEmployee).forEach(([key, value]) => {
      if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) scalars[key] = value;
    });
    return { ...scalars, ...this.normalizeEmployeePayloadForUpdate(updatedEmployee) };
  }

  private buildUpdatedNOKPayload(record: any, request: ProfileChangeRequestDTO): any {
    const updatedRecord = {
      ...record,
    };

    request.request.forEach((change) => {
      updatedRecord[change.fieldName] = change.value;
    });

    return this.normalizeRecordPayloadForUpdate(updatedRecord);
  }

 
 normalizeRecordPayloadForUpdate(record: any): any {
   return {
    id: Number(record?.id) || 0,
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    address: record.address,
    relationshipId: record.relationshipId,
    dob: this.toDateOnlyString(record?.dob),
    emergencyContact: record.emergencyContact,
    employeeId: record.employeeId,
    employeeMediaId: record.employeeMediaId,
  }

 }

  private toEmployeeFormData(employee: any): FormData {
    const formData = new FormData();
    formData.append('employee', JSON.stringify(employee));
    return formData;
  }

  private toNOKFormData(record: any): FormData {
    const formData = new FormData();
    formData.append('nextOfKinDTO', JSON.stringify(record));
    return formData;
  }

  private normalizeEmployeePayloadForUpdate(employee: any): any {
    return {
      id: Number(employee?.id) || 0,
      firstName: employee?.firstName || '',
      lastName: employee?.lastName || '',
      email: employee?.email || '',
      workEmail: employee?.workEmail || '',
      phone: employee?.phone || '',
      address: employee?.address || '',
      jobTitle: this.getNamedValue(employee?.jobTitle),
      supervisor: this.getNamedValue(employee?.supervisor),
      bankName: employee?.bankName || '',
      accountNumber: employee?.accountNumber || '',
      nin: employee?.nin || '',
      bvn: employee?.bvn || '',
      employeeStatus: employee?.employeeStatus || employee?.employmentStatus || 'ACTIVE',
      onProbation: Boolean(employee?.onProbation),
      dob: this.toDateOnlyString(employee?.dob),
      employementStartDate: this.toOptionalIsoDate(employee?.employementStartDate || employee?.employmentStartDate),
      employmentEndDate: this.toOptionalIsoDate(employee?.employmentEndDate),
      probationStartDate: this.toOptionalDateOnlyString(employee?.probationStartDate),
      probationEndDate: this.toOptionalDateOnlyString(employee?.probationEndDate),
      appraisalDueDate: this.toOptionalDateOnlyString(employee?.appraisalDueDate),
      genderId: this.getRelationId(employee, 'gender'),
      relationshipId: this.getRelationId(employee, 'relationship'),
      religionId: this.getRelationId(employee, 'religion'),
      maritalStatusId: this.getRelationId(employee, 'maritalStatus'),
      departmentId: this.getRelationId(employee, 'department'),
      employeeMediaId: this.getRelationId(employee, 'employeeMedia'),
      jobTypeId: this.getRelationId(employee, 'jobType'),
      levelId: this.getRelationId(employee, 'level') ?? (Number(employee?.levelId) || null),
      userId: Number(employee?.userId ?? employee?.user?.userId ?? employee?.user?.id ?? 0) || 0,
    };
  }

  private sendDecisionNotification(request: ProfileChangeRequestDTO): void {
    if (request.status !== 'approved' && request.status !== 'rejected') {
      return;
    }

    const employeeEmail = request.employeeEmail;
    if (!employeeEmail) {
      console.warn('Decision notification skipped because employee email is missing', request);
      return;
    }

    const fieldLabel = this.getFieldTypeLabel(request.fieldChangeType);
    const isApproved = request.status === 'approved';
    const reviewedBy = this.getProcessedByName(request.processedBy);
    const decisionDate = request.processedDate || new Date();
    const subjectStatus = isApproved ? 'APPROVED' : 'NOT APPROVED';

    const emailBody = {
      name: request.employeeName || 'Employee',
      recieverEmail: employeeEmail,
      subject: `${fieldLabel} Change Request - ${subjectStatus}`,
      body: `
        <h2>Your ${fieldLabel} Change Request Has Been ${isApproved ? 'Approved' : 'Reviewed'}</h2>
        <p>Dear ${request.employeeName || 'Employee'},</p>
        <p>Your request to change your ${fieldLabel.toLowerCase()} has been <strong>${isApproved ? 'approved' : 'not approved'}</strong>.</p>

        <h3>Request Details:</h3>
        <ul>
          ${this.buildRequestChangesList(request)}
        </ul>

        ${request.reason ? `<p><strong>Your Reason:</strong> ${request.reason}</p>` : ''}
        ${!isApproved && request.rejectionReason ? `<p><strong>Reason for Decision:</strong> ${request.rejectionReason}</p>` : ''}

        <p><strong>Reviewed By:</strong> ${reviewedBy}</p>
        <p><strong>Review Date:</strong> ${new Date(decisionDate).toLocaleString()}</p>

        <p>If you have any questions, please contact the HR department.</p>
        <p>Best regards,<br>OptimAX HR Department</p>
      `,
    };

    this.mailNotificationService.sendMail(emailBody).subscribe({
      next: () => console.log('Profile change decision notification email sent to employee'),
      error: (error) => console.error('Error sending profile change decision notification email:', error),
    });
  }

  private buildRequestChangesList(request: ProfileChangeRequestDTO): string {
    return request.request
      .map((item) => `<li><strong>${item.fieldName}:</strong> ${item.oldValue || 'N/A'} &rarr; ${item.value || 'N/A'}</li>`)
      .join('');
  }

  private getFieldTypeLabel(fieldType: FieldChangeType): string {
    const map: Record<FieldChangeType, string> = {
      bank: 'Bank Details',
      emergency_contact: 'Emergency Contact',
      address: 'Address',
      phone: 'Phone',
      email: 'Email',
      NOK: 'Next of Kin',
      guarantor: 'Guarantor',
    };
    return map[fieldType] || fieldType;
  }

  private getProcessedByName(processedBy: any): string {
    if (!processedBy) {
      return 'HR Department';
    }

    if (typeof processedBy === 'string' || typeof processedBy === 'number') {
      return String(processedBy);
    }

    return processedBy.name || processedBy.fullname || processedBy.username || 'HR Department';
  }

  private replaceEmployeeRequests(employeeId: string | number, employeeRequests: ProfileChangeRequestDTO[]): void {
    const others = this.requestsSubject.value.filter((r) => String(r.employeeId) !== String(employeeId));
    const updated = [...employeeRequests, ...others];
    this.requestsSubject.next(updated);
    this.saveRequestsToStorage(updated);
  }

  private replaceOrMergeRequests(requests: ProfileChangeRequestDTO[], filter?: ProfileChangeRequestFilter): void {
    if (!filter?.employeeId && !filter?.status && !filter?.fieldChangeType) {
      this.requestsSubject.next(requests);
      this.saveRequestsToStorage(requests);
      return;
    }

    requests.forEach((request) => this.upsertRequest(request));
  }

  private getProcessedById(processedBy: any): number {
    if (typeof processedBy === 'number') {
      return processedBy;
    }
    return Number(processedBy?.id || sessionStorage.getItem('userid') || localStorage.getItem('userid') || 0) || 0;
  }

  private toIsoDate(value: Date | string | number[] | undefined): string {
    const date = this.fromApiDate(value) || new Date();
    const d = Number.isNaN(date.getTime()) ? new Date() : date;
    // Strip 'Z' — the HR backend uses LocalDateTime which carries no timezone
    return d.toISOString().replace('Z', '');
  }

  private toOptionalIsoDate(value: Date | string | number[] | null | undefined): string | null {
    return value ? this.toIsoDate(value) : null;
  }

  private toDateOnlyString(value: Date | string | number[] | null | undefined): string {
    return this.toOptionalDateOnlyString(value) || '';
  }

  private toOptionalDateOnlyString(value: Date | string | number[] | null | undefined): string | null {
    if (!value) {
      return null;
    }

    const date = this.fromApiDate(value);
    if (!date) {
      return String(value || '') || null;
    }

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private getRelationId(employee: any, field: string): number | null {
    const direct = employee?.[`${field}Id`];
    const nested = employee?.[field]?.id;
    const value = direct ?? nested;
    const numeric = Number(value);
    return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
  }

  private getNamedValue(value: any): string {
    if (value === null || value === undefined) {
      return '';
    }
    if (typeof value === 'string') {
      return value;
    }
    return String(value.name || value.fullName || value.fullname || value.title || '');
  }

  private fromApiDate(value: Date | string | number[] | null | undefined): Date | undefined {
    if (!value) {
      return undefined;
    }

    if (value instanceof Date) {
      return Number.isNaN(value.getTime()) ? undefined : value;
    }

    if (Array.isArray(value)) {
      const [
        year,
        month,
        day,
        hour = 0,
        minute = 0,
        second = 0,
        nano = 0
      ] = value;

      if (!year || !month || !day) {
        return undefined;
      }

      const millisecond = Math.floor(Number(nano || 0) / 1_000_000);
      const date = new Date(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        Number(second),
        millisecond
      );

      return Number.isNaN(date.getTime()) ? undefined : date;
    }

    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }

  private normalizeProcessedBy(processedBy: any): any {
    if (!processedBy || typeof processedBy !== 'object') {
      return processedBy;
    }

    return {
      ...processedBy,
      name: processedBy.name || processedBy.fullname || processedBy.username || String(processedBy.id || ''),
    };
  }
}
