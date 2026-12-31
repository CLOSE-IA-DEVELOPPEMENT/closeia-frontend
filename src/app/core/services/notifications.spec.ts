import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Auth } from '../auth/auth';
import { Notifications } from './notifications';

describe('Notifications', () => {
  const url = `${environment.apiUrl}/notifications`;

  it('looks for new alerts every minute without showing network errors', () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { user: signal({ id: 'admin' }) } },
      ],
    });
    const service = TestBed.inject(Notifications);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http.expectOne(url).flush({ data: [], unreadCount: 0 });

    vi.advanceTimersByTime(60_000);
    http.expectOne(url).error(new ProgressEvent('offline'));
    expect(service.error()).toBeNull();

    vi.advanceTimersByTime(60_000);
    http.expectOne(url).flush({
      data: [
        {
          id: 'alert',
          kind: 'warning',
          title: 'Nouveau signalement',
          message: '',
          link: '/conversations',
          createdAt: '2026-12-31T10:00:00.000Z',
          read: false,
        },
      ],
      unreadCount: 1,
    });
    expect(service.unreadCount()).toBe(1);
    expect(service.items()[0].link).toBe('/conversations');

    TestBed.resetTestingModule();
    vi.advanceTimersByTime(120_000);
    http.verify();
    vi.useRealTimers();
  });
});
