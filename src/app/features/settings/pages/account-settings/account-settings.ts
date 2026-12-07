import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Auth } from '../../../../core/auth/auth';
import { Theme, ThemePreference } from '../../../../core/services/theme';
import { Avatar } from '../../../../shared/ui/avatar/avatar';
import {
  AccountPasswordUpdate,
  AccountProfile,
  AccountProfileUpdate,
} from '../../models/account.model';
import { AccountService } from '../../services/account.service';

@Component({
  selector: 'app-account-settings',
  imports: [CommonModule, FormsModule, TranslocoPipe, Avatar],
  templateUrl: './account-settings.html',
  styleUrl: './account-settings.css',
})
export class AccountSettings {
  private readonly api = inject(AccountService);
  private readonly auth = inject(Auth);
  private readonly destroyRef = inject(DestroyRef);

  readonly theme = inject(Theme);
  readonly profile = signal<AccountProfile | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly profileSaving = signal(false);
  readonly passwordSaving = signal(false);
  readonly message = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  readonly profileForm = { firstName: '', lastName: '' };
  readonly passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };

  readonly themeOptions: {
    value: ThemePreference;
    titleKey: string;
    hintKey: string;
    icon: string;
  }[] = [
    { value: 'auto', titleKey: 'account.themeAuto', hintKey: 'account.themeAutoHint', icon: '◐' },
    { value: 'light', titleKey: 'account.themeLight', hintKey: 'account.themeLightHint', icon: '☼' },
    { value: 'dark', titleKey: 'account.themeDark', hintKey: 'account.themeDarkHint', icon: '☾' },
  ];

  constructor() {
    this.loadProfile();
  }

  loadProfile(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api
      .getProfile()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.profileForm.firstName = profile.firstName;
          this.profileForm.lastName = profile.lastName;
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loadError.set(this.errorMessage(error, 'account.loadError'));
          this.loading.set(false);
        },
      });
  }

  saveProfile(): void {
    const firstName = this.profileForm.firstName.trim();
    const lastName = this.profileForm.lastName.trim();
    if (!firstName || !lastName) {
      this.message.set({ type: 'error', text: 'account.requiredFields' });
      return;
    }

    const payload: AccountProfileUpdate = { firstName, lastName };
    this.profileSaving.set(true);
    this.message.set(null);
    this.api
      .updateProfile(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.profileForm.firstName = profile.firstName;
          this.profileForm.lastName = profile.lastName;
          this.auth.updateUser({ fullName: profile.fullName, avatarUrl: profile.avatarUrl ?? undefined });
          this.message.set({ type: 'success', text: 'account.profileSaved' });
          this.profileSaving.set(false);
        },
        error: (error: unknown) => {
          this.message.set({
            type: 'error',
            text: this.errorMessage(error, 'account.profileError'),
          });
          this.profileSaving.set(false);
        },
      });
  }

  changePassword(): void {
    const currentPassword = this.passwordForm.currentPassword;
    const newPassword = this.passwordForm.newPassword;
    if (!currentPassword) {
      this.message.set({ type: 'error', text: 'account.currentPasswordRequired' });
      return;
    }
    if (newPassword.length < 12) {
      this.message.set({ type: 'error', text: 'account.shortPassword' });
      return;
    }
    if (newPassword !== this.passwordForm.confirmPassword) {
      this.message.set({ type: 'error', text: 'account.passwordMismatch' });
      return;
    }

    const payload: AccountPasswordUpdate = { currentPassword, newPassword };
    this.passwordSaving.set(true);
    this.message.set(null);
    this.api
      .updatePassword(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (session) => {
          this.auth.replaceSession(session);
          this.passwordForm.currentPassword = '';
          this.passwordForm.newPassword = '';
          this.passwordForm.confirmPassword = '';
          this.passwordSaving.set(false);
          this.profile.update((profile) => (profile ? { ...profile, hasPassword: true } : profile));
          this.message.set({ type: 'success', text: 'account.passwordSaved' });
        },
        error: (error: unknown) => {
          this.message.set({
            type: 'error',
            text: this.errorMessage(error, 'account.passwordError'),
          });
          this.passwordSaving.set(false);
        },
      });
  }

  chooseTheme(preference: ThemePreference): void {
    this.theme.set(preference);
  }

  private errorMessage(error: unknown, fallbackKey: string): string {
    if (!(error instanceof HttpErrorResponse)) return fallbackKey;
    const message = error.error?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message)) {
      const details = message.filter((item): item is string => typeof item === 'string');
      if (details.length) return details.join(' ');
    }
    return error.status === 0 ? 'account.networkError' : fallbackKey;
  }
}
