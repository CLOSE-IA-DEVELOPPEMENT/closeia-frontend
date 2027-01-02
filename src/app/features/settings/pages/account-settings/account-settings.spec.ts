import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { provideI18n } from '../../../../core/i18n/provide-i18n';
import { AccountProfile } from '../../models/account.model';
import { AccountService } from '../../services/account.service';
import { AccountSettings } from './account-settings';

describe('AccountSettings', () => {
  let fixture: ComponentFixture<AccountSettings>;
  let component: AccountSettings;

  const profile: AccountProfile = {
    id: 'user-1',
    email: 'alex@example.org',
    firstName: 'Alex',
    lastName: 'Martin',
    fullName: 'Alex Martin',
    avatarUrl: 'https://example.org/avatar.png',
    roles: [{ code: 'SCHOOL_ADMIN', name: 'Administrateur d’établissement' }],
    school: { id: 'school-1', name: 'Établissement test' },
    status: 'ACTIVE',
    createdAt: '2026-01-10T10:00:00.000Z',
    lastLoginAt: '2026-11-20T08:30:00.000Z',
    isGoogleConnected: true,
    hasPassword: true,
  };
  const accountService = {
    getProfile: vi.fn(() => of(profile)),
    updateProfile: vi.fn((payload: { firstName: string; lastName: string }) =>
      of({ ...profile, ...payload, fullName: `${payload.firstName} ${payload.lastName}` }),
    ),
    removePhoto: vi.fn(() => of({ ...profile, avatarUrl: null })),
    updatePassword: vi.fn(() =>
      of({ accessToken: 'replacement-token', user: { id: 'user-1', email: 'alex@example.org', fullName: 'Alex Martin', roles: [], permissions: [] } }),
    ),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    accountService.getProfile.mockReturnValue(of(profile));
    await TestBed.configureTestingModule({
      imports: [AccountSettings],
      providers: [provideI18n(), provideRouter([]), { provide: AccountService, useValue: accountService }],
    }).compileComponents();

    fixture = TestBed.createComponent(AccountSettings);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  it('loads the real profile and account roles', () => {
    expect(component.profile()).toEqual(profile);
    expect(fixture.nativeElement.textContent).toContain('alex@example.org');
    expect(fixture.nativeElement.textContent).toContain('Administrateur d’établissement');
  });

  it('persists a selected automatic theme preference', () => {
    component.chooseTheme('auto');
    expect(component.theme.preference()).toBe('auto');
  });

  it('offers to remove an uploaded photo, not a Google one', () => {
    const remove = () =>
      [...fixture.nativeElement.querySelectorAll('.photo-actions button')].find((button) =>
        button.textContent.includes('Retirer'),
      );
    expect(remove()).toBeUndefined();

    component.profile.set({ ...profile, avatarUrl: 'https://closeia.example/api/auth/photos/a' });
    fixture.detectChanges();
    remove().click();
    expect(accountService.removePhoto).toHaveBeenCalled();
    expect(component.profile()?.avatarUrl).toBeNull();
  });

  it('saves profile names through the account API', () => {
    component.profileForm.firstName = 'Alexandre';
    component.profileForm.lastName = 'Martin';
    component.saveProfile();

    expect(accountService.updateProfile).toHaveBeenCalledWith({
      firstName: 'Alexandre',
      lastName: 'Martin',
    });
    expect(component.profile()?.fullName).toBe('Alexandre Martin');
  });
});
