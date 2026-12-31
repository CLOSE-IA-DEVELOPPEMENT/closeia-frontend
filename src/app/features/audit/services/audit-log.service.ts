import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuditIntegrity, AuditLogFilters, AuditLogPage, AuditLogQuery } from '../models/audit-log.model';

@Injectable({ providedIn: 'root' })
export class AuditLogService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/audit`;

  list(query: AuditLogQuery): Observable<AuditLogPage> {
    return this.http.get<AuditLogPage>(this.endpoint, { params: this.toParams(query) });
  }

  /** Fichier Excel des événements qui correspondent aux filtres. */
  export(filters: AuditLogFilters): Observable<Blob> {
    return this.http.get(`${this.endpoint}/export`, {
      params: this.toParams(filters),
      responseType: 'blob',
    });
  }

  private toParams(query: AuditLogFilters): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') params = params.set(key, value);
    }
    return params;
  }

  verifyIntegrity(): Observable<AuditIntegrity> {
    return this.http.get<AuditIntegrity>(`${this.endpoint}/integrity`);
  }
}
