import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ReportedMessagesPage,
  ReportedMessagesQuery,
} from '../models/reported-message.model';

@Injectable({ providedIn: 'root' })
export class ReportedMessagesService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/admin/conversations/reports`;

  list(query: ReportedMessagesQuery): Observable<ReportedMessagesPage> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('limit', query.limit);
    if (query.search) params = params.set('search', query.search);
    if (query.from) params = params.set('from', query.from);
    if (query.to) params = params.set('to', query.to);
    if (query.schoolId) params = params.set('schoolId', query.schoolId);
    return this.http.get<ReportedMessagesPage>(this.endpoint, { params });
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.endpoint}/${encodeURIComponent(id)}`);
  }
}
