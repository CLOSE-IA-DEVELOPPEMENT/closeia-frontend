import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AccountPasswordSession,
  AccountPasswordUpdate,
  AccountProfile,
  AccountProfileUpdate,
} from '../models/account.model';

@Injectable({ providedIn: 'root' })
export class AccountService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/auth`;

  getProfile(): Observable<AccountProfile> {
    return this.http.get<AccountProfile>(`${this.base}/me`);
  }

  updateProfile(payload: AccountProfileUpdate): Observable<AccountProfile> {
    return this.http.patch<AccountProfile>(`${this.base}/profile`, payload);
  }

  updatePassword(payload: AccountPasswordUpdate): Observable<AccountPasswordSession> {
    return this.http.patch<AccountPasswordSession>(`${this.base}/password`, payload);
  }
}
