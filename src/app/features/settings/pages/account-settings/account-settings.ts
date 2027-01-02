import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { Auth } from '../../../../core/auth/auth';
import { Language } from '../../../../core/services/language';
import { Theme, ThemePreference } from '../../../../core/services/theme';
import { Avatar } from '../../../../shared/ui/avatar/avatar';
import { Icon } from '../../../../shared/ui/icon/icon';
import {
  AccountPasswordUpdate,
  AccountProfile,
  AccountProfileUpdate,
} from '../../models/account.model';
import { AccountService } from '../../services/account.service';
import { squarePhoto } from '../../services/square-photo';

@Component({
  selector: 'app-account-settings',
  imports: [FormsModule, TranslocoPipe, Avatar, Icon],
  templateUrl: './account-settings.html',
  styleUrls: ['../../../spaces/styles/common.css', './account-settings.css'],
})
export class AccountSettings {
  readonly statusLabels: Record<string, string> = {
    ACTIVE: t('Actif'),
    INVITED: t('Invitation en attente'),
    SUSPENDED: t('Suspendu'),
  };
  private readonly api = inject(AccountService);
  private readonly auth = inject(Auth);
  private readonly destroyRef = inject(DestroyRef);
  private readonly language = inject(Language);

  readonly theme = inject(Theme);
  readonly profile = signal<AccountProfile | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly profileSaving = signal(false);
  readonly passwordSaving = signal(false);
  readonly photoSaving = signal(false);
  readonly message = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  readonly profileForm = { firstName: '', lastName: '' };
  readonly passwordForm = { currentPassword: '', newPassword: '', confirmPassword: '' };

  /** Mots de passe affichés en clair, à la demande. */
  readonly passwordsVisible = signal(false);
  readonly minPasswordLength = 12;

  readonly themeOptions: { value: ThemePreference; titleKey: string; hintKey: string }[] = [
    { value: 'auto', titleKey: t('Automatique'), hintKey: t('Suit le réglage de votre appareil') },
    { value: 'light', titleKey: t('Clair'), hintKey: t('Toujours utiliser le thème clair') },
    { value: 'dark', titleKey: t('Sombre'), hintKey: t('Toujours utiliser le thème sombre') },
  ];

  constructor() {
    this.loadProfile();
    // Une confirmation s'efface seule ; une erreur reste jusqu'à ce qu'on la ferme.
    effect((onCleanup) => {
      if (this.message()?.type !== 'success') return;
      const timer = setTimeout(() => this.message.set(null), 6000);
      onCleanup(() => clearTimeout(timer));
    });
  }

  /** Date dans la langue du portail, avec ou sans l'heure. */
  formatDate(value: string, withTime = false): string {
    return new Intl.DateTimeFormat(this.language.current(), {
      dateStyle: 'long',
      ...(withTime && { timeStyle: 'short' }),
    }).format(new Date(value));
  }

  profileChanged(profile: AccountProfile): boolean {
    return (
      this.profileForm.firstName.trim() !== profile.firstName ||
      this.profileForm.lastName.trim() !== profile.lastName
    );
  }

  passwordsMatch(): boolean {
    const { newPassword, confirmPassword } = this.passwordForm;
    return newPassword !== '' && newPassword === confirmPassword;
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
          this.loadError.set(this.errorMessage(error, t('Impossible de charger les informations du compte.')));
          this.loading.set(false);
        },
      });
  }

  saveProfile(): void {
    const firstName = this.profileForm.firstName.trim();
    const lastName = this.profileForm.lastName.trim();
    if (!firstName || !lastName) {
      this.message.set({ type: 'error', text: t('Veuillez renseigner votre prénom et votre nom.') });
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
          this.message.set({ type: 'success', text: t('Votre profil a été mis à jour.') });
          this.profileSaving.set(false);
        },
        error: (error: unknown) => {
          this.message.set({
            type: 'error',
            text: this.errorMessage(error, t('Impossible de mettre à jour votre profil.')),
          });
          this.profileSaving.set(false);
        },
      });
  }

  /** Photo importée ici, et non reprise du compte Google. */
  hasOwnPhoto(profile: AccountProfile): boolean {
    return profile.avatarUrl?.includes('/api/auth/photos/') ?? false;
  }

  async choosePhoto(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = ''; // permet de choisir à nouveau le même fichier
    if (!file || this.photoSaving()) return;
    this.photoSaving.set(true);
    this.message.set(null);
    try {
      const photo = await squarePhoto(file);
      this.savePhoto(this.api.updatePhoto(photo), t('Votre photo a été mise à jour.'));
    } catch {
      this.photoSaving.set(false);
      this.message.set({
        type: 'error',
        text: t('Cette image est illisible. Choisissez une photo JPEG, PNG ou WEBP.'),
      });
    }
  }

  removePhoto(): void {
    this.photoSaving.set(true);
    this.message.set(null);
    this.savePhoto(this.api.removePhoto(), t('Votre photo a été retirée.'));
  }

  private savePhoto(request: Observable<AccountProfile>, success: string): void {
    request.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (profile) => {
        this.profile.set(profile);
        this.auth.updateUser({ avatarUrl: profile.avatarUrl ?? undefined });
        this.message.set({ type: 'success', text: success });
        this.photoSaving.set(false);
      },
      error: (error: unknown) => {
        this.message.set({
          type: 'error',
          text: this.errorMessage(error, t('Impossible de modifier votre photo.')),
        });
        this.photoSaving.set(false);
      },
    });
  }

  changePassword(): void {
    const currentPassword = this.passwordForm.currentPassword;
    const newPassword = this.passwordForm.newPassword;
    if (!currentPassword) {
      this.message.set({ type: 'error', text: t('Veuillez saisir votre mot de passe actuel.') });
      return;
    }
    if (newPassword.length < this.minPasswordLength) {
      this.message.set({ type: 'error', text: t('Le nouveau mot de passe doit contenir au moins 12 caractères.') });
      return;
    }
    if (newPassword !== this.passwordForm.confirmPassword) {
      this.message.set({ type: 'error', text: t('Les nouveaux mots de passe ne correspondent pas.') });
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
          this.message.set({ type: 'success', text: t('Mot de passe modifié. Vos autres sessions ont été déconnectées.') });
        },
        error: (error: unknown) => {
          this.message.set({
            type: 'error',
            text: this.errorMessage(error, t('Impossible de modifier le mot de passe.')),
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
    return error.status === 0 ? t('Le serveur est injoignable. Vérifiez votre connexion.') : fallbackKey;
  }
}
