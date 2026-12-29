import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { provideI18n } from '../../../i18n/provide-i18n';
import { Auth } from '../../auth';
import { ResetPassword } from './reset-password';

describe('ResetPassword', () => {
  const auth = { resetPassword: vi.fn() };

  beforeEach(async () => {
    auth.resetPassword.mockReset();
    auth.resetPassword.mockReturnValue(of({ reset: true }));
    await TestBed.configureTestingModule({
      imports: [ResetPassword],
      providers: [
        provideI18n(),
        provideRouter([]),
        { provide: Auth, useValue: auth },
        { provide: ActivatedRoute, useValue: { snapshot: { fragment: 'token=one-time-token' } } },
      ],
    }).compileComponents();
  });

  it('rejects mismatched passwords before contacting the backend', () => {
    const fixture = TestBed.createComponent(ResetPassword);
    const component = fixture.componentInstance;
    component.form.setValue({
      newPassword: 'Correct-Horse-42',
      confirmPassword: 'Different-Horse-42',
    });

    component.submit();

    expect(auth.resetPassword).not.toHaveBeenCalled();
    expect(component.error()).toContain('ne correspondent pas');
  });

  it('submits the token and matching new password', () => {
    const fixture = TestBed.createComponent(ResetPassword);
    const component = fixture.componentInstance;
    component.form.setValue({
      newPassword: 'Correct-Horse-42',
      confirmPassword: 'Correct-Horse-42',
    });

    component.submit();

    expect(auth.resetPassword).toHaveBeenCalledWith('one-time-token', 'Correct-Horse-42');
    expect(component.completed()).toBe(true);
  });
});
