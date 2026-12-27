import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuditLogService } from './audit-log.service';

describe('AuditLogService', () => {
  it('sends only the filters that are set', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);

    TestBed.inject(AuditLogService)
      .list({ page: 2, limit: 20, search: '', action: 'users.create', outcome: undefined })
      .subscribe();

    const { request } = http.expectOne((req) => req.url.endsWith('/audit'));
    expect(request.params.keys().sort()).toEqual(['action', 'limit', 'page']);
    expect(request.params.get('action')).toBe('users.create');
    http.verify();
  });
});
