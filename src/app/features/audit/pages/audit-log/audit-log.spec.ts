import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { Language } from '../../../../core/services/language';
import { Auth } from '../../../../core/auth/auth';
import { EtablissementsService } from '../../../etablissements/services/etablissements.service';
import { AuditLogEntry, AuditLogPage, AuditLogQuery } from '../../models/audit-log.model';
import { AuditLogService } from '../../services/audit-log.service';
import { AuditLog } from './audit-log';

const entry: AuditLogEntry = {
  id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  action: 'users.update',
  resourceType: 'user',
  resourceId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  resourceLabel: 'eleve@example.test',
  outcome: 'FAILURE',
  statusCode: 409,
  fields: ['firstName', 'email'],
  ip: '192.0.2.10',
  userAgent: 'Firefox',
  createdAt: '2026-12-27T10:00:00.000Z',
  actor: { id: 'c', email: 'awa@example.test', fullName: 'Awa Diallo' },
  school: { id: 'd', name: 'Institut Exemple' },
};

const pageOf = (items: AuditLogEntry[], total = items.length): AuditLogPage => ({
  items,
  meta: { total, page: 1, limit: 20, totalPages: Math.max(1, Math.ceil(total / 20)) },
});

describe('AuditLog', () => {
  let fixture: ComponentFixture<AuditLog>;
  let component: AuditLog;
  const list = vi.fn();
  const listSchools = vi.fn();
  const verifyIntegrity = vi.fn();
  const lastQuery = () => list.mock.lastCall?.[0] as AuditLogQuery;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  async function render(role = 'PLATFORM_ADMIN') {
    await TestBed.configureTestingModule({
      imports: [AuditLog],
      providers: [
        provideI18n(),
        { provide: AuditLogService, useValue: { list, verifyIntegrity } },
        { provide: EtablissementsService, useValue: { list: listSchools } },
        { provide: Auth, useValue: { user: () => ({ roles: [role] }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AuditLog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  }

  beforeEach(() => {
    list.mockReset().mockReturnValue(of(pageOf([entry])));
    listSchools.mockReset().mockReturnValue(of({ data: [] }));
  });

  it('shows the action, actor and outcome in plain words', async () => {
    await render();
    expect(text()).toContain('Modification d’un utilisateur');
    expect(text()).toContain('Awa Diallo');
    expect(text()).toContain('Échouée');
    expect(text()).toContain('Page 1 sur 1');
    expect(lastQuery().from).toBeTruthy();
  });

  it('translates the page but not the data', async () => {
    await render();
    await TestBed.inject(Language).set('en');
    await fixture.whenStable();
    expect(text()).toContain('User updated');
    expect(text()).toContain('Failed');
    expect(text()).toContain('Page 1 of 1');
    expect(text()).toContain('Awa Diallo');
  });

  it('reveals the details of an event', async () => {
    await render();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.audit-row')!.click();
    await fixture.whenStable();
    expect(text()).toContain('firstName, email');
    expect(text()).toContain('192.0.2.10');
    expect(text()).toContain('Institut Exemple');
  });

  it('returns to the first page when a filter changes', async () => {
    list.mockReturnValue(of(pageOf([entry], 60)));
    await render();
    component.goTo(3);
    expect(lastQuery().page).toBe(3);
    component.onOutcomeChange('FAILURE');
    expect(lastQuery()).toMatchObject({ page: 1, outcome: 'FAILURE' });
  });

  it('includes the whole last day of a custom period', async () => {
    await render();
    component.onPeriodChange('CUSTOM');
    component.onDateChange('from', '2026-12-01');
    component.onDateChange('to', '2026-12-01');
    const { from, to } = lastQuery();
    expect(new Date(to!).getTime() - new Date(from!).getTime()).toBe(24 * 60 * 60 * 1000);
  });

  it('does not query an inverted period', async () => {
    await render();
    component.onPeriodChange('CUSTOM');
    component.onDateChange('from', '2026-12-10');
    const calls = list.mock.calls.length;
    component.onDateChange('to', '2026-12-01');
    expect(list.mock.calls.length).toBe(calls);
    expect(component.invalidRange()).toBe(true);
  });

  it('ignores a slow response replaced by a newer filter', async () => {
    await render();
    const slow = new Subject<AuditLogPage>();
    list.mockReturnValueOnce(slow);
    component.onActionChange('users.delete');
    component.onActionChange('users.update');
    slow.next(pageOf([]));
    expect(component.items()).toEqual([entry]);
  });

  it('offers the school filter to platform administrators only', async () => {
    await render('SCHOOL_ADMIN');
    expect(listSchools).not.toHaveBeenCalled();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[aria-label="Établissement"]'),
    ).toBeNull();
  });

  const integrityButton = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Vérifier l’intégrité'),
    );

  it('tells whether the log is intact', async () => {
    verifyIntegrity.mockReturnValue(
      of({ status: 'INTACT', checked: 12, unsigned: 3, brokenAt: null }),
    );
    await render();
    integrityButton()!.click();
    await fixture.whenStable();
    expect(text()).toContain('Journal intact');
    expect(text()).toContain('vérifiées : 12.');
    expect(text()).toContain('non vérifiables : 3.');
  });

  it('points to the first suspicious entry', async () => {
    verifyIntegrity.mockReturnValue(
      of({
        status: 'ALTERED',
        checked: 4,
        unsigned: 0,
        brokenAt: { id: 'x', createdAt: '2026-12-29T10:00:00' },
      }),
    );
    await render();
    integrityButton()!.click();
    await fixture.whenStable();
    expect(text()).toContain('Journal altéré');
    expect(text()).toContain('29/12/2026 10:00:00');
  });

  it('hides the integrity check from school administrators', async () => {
    await render('SCHOOL_ADMIN');
    expect(integrityButton()).toBeUndefined();
  });

  it('explains a permission error', async () => {
    list.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 403 })));
    await render();
    expect(text()).toContain('Vous ne disposez pas des droits nécessaires');
  });
});
