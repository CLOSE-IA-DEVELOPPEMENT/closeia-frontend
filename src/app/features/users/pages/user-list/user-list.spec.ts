import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { Auth } from '../../../../core/auth/auth';
import { EtablissementsService } from '../../../etablissements/services/etablissements.service';
import { ManagedUser } from '../../models/user.model';
import { UserList } from './user-list';
import { UsersService } from '../../services/users.service';

describe('UserList', () => {
  let component: UserList;
  let fixture: ComponentFixture<UserList>;

  beforeEach(async () => {
    const usersApi = {
      listAssignableRoles: () => of([{ code: 'GUEST', name: 'Invité', description: null }]),
      list: () =>
        of({
          data: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 1 },
          stats: { total: 0, active: 0, invited: 0, suspended: 0 },
        }),
      create: () => of({}),
      update: () => of({}),
      setStatus: () => of({}),
      sendAccessEmail: () => of({ sent: true }),
      remove: () => of(undefined),
    };
    const schoolsApi = {
      list: () => of({ data: [], meta: { total: 0, page: 1, limit: 100, totalPages: 1 } }),
    };

    await TestBed.configureTestingModule({
      imports: [UserList],
      providers: [
        provideI18n(),
        { provide: UsersService, useValue: usersApi },
        { provide: EtablissementsService, useValue: schoolsApi },
        {
          provide: Auth,
          useValue: {
            hasPermission: () => true,
            user: () => ({ id: 'admin', roles: ['PLATFORM_ADMIN'], schoolId: null }),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UserList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('toggles visibility for the administrator password fields independently', () => {
    expect(component.showAdminPassword()).toBe(false);
    expect(component.showAdminPasswordConfirm()).toBe(false);

    component.toggleAdminPassword();

    expect(component.showAdminPassword()).toBe(true);
    expect(component.showAdminPasswordConfirm()).toBe(false);

    component.toggleAdminPasswordConfirm();

    expect(component.showAdminPassword()).toBe(true);
    expect(component.showAdminPasswordConfirm()).toBe(true);
  });

  it('shows an explicit error when sending account-access instructions fails', () => {
    const user: ManagedUser = {
      id: 'invited-user',
      email: 'invited@example.test',
      firstName: 'Invité',
      lastName: 'Test',
      avatarUrl: null,
      status: 'INVITED',
      school: null,
      roles: [],
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const sendAccessEmail = vi
      .spyOn(TestBed.inject(UsersService), 'sendAccessEmail')
      .mockReturnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 503,
              error: { message: 'Service SMTP indisponible.' },
            }),
        ),
      );

    component.sendAccessEmail(user);
    fixture.detectChanges();

    expect(sendAccessEmail).toHaveBeenCalledWith(user.id);
    expect(fixture.nativeElement.textContent).toContain('Service SMTP indisponible.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('offers account-access email to active users as well as invited users', () => {
    const user: ManagedUser = {
      id: 'active-user',
      email: 'active@example.test',
      firstName: 'Active',
      lastName: 'User',
      avatarUrl: null,
      status: 'ACTIVE',
      school: null,
      roles: [],
      lastLoginAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
    };
    const sendAccessEmail = vi
      .spyOn(TestBed.inject(UsersService), 'sendAccessEmail')
      .mockReturnValue(of({ sent: true }));
    component.items.set([user]);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector(
      '.row-actions button[aria-label="Envoyer les instructions d’accès à active@example.test"]',
    ) as HTMLButtonElement;
    expect(button).not.toBeNull();
    button.click();

    expect(sendAccessEmail).toHaveBeenCalledWith(user.id);
  });

  it('asks for the student number, class and section only when creating a student', async () => {
    const create = vi.spyOn(TestBed.inject(UsersService), 'create');
    component.openCreate();
    component.form = {
      ...component.form,
      email: 'marie.ngo@ecole.cm',
      firstName: 'Marie',
      lastName: 'Ngo',
      schoolId: 'school',
      roleCode: 'STUDENT',
    };
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[name="className"]')).not.toBeNull();

    expect(fixture.nativeElement.querySelector('[name="matricule"]')).not.toBeNull();

    component.saveUser();
    expect(create).not.toHaveBeenCalled();
    expect(component.formError()).toBe('Indiquez le matricule de l’étudiant.');

    component.form.matricule = ' 24g001 ';
    component.saveUser();
    expect(create).not.toHaveBeenCalled();
    expect(component.formError()).toBe('Indiquez la classe et la section de l’étudiant.');

    component.form.className = ' 3e A ';
    component.form.languageSection = 'FRANCOPHONE';
    component.saveUser();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        matricule: '24G001',
        className: '3e A',
        languageSection: 'FRANCOPHONE',
      }),
    );

    component.openCreate();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[name="className"]')).toBeNull();
  });
});
