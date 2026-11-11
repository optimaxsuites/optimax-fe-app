import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class CommerceConfigService {
  private readonly base = '/x/api/v2/commerce/config';

  constructor(private http: HttpClient) {}

  getConfig(module: string): Observable<Record<string, any>> {
    return this.http.get<Record<string, any>>(`${this.base}/${module}`);
  }

  saveConfig(module: string, data: Record<string, any>): Observable<Record<string, any>> {
    return this.http.put<Record<string, any>>(`${this.base}/${module}`, data);
  }
}
