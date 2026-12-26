import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Auth } from '../../auth';

@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './reset-password.html',
})
export class ResetPassword {
  private readonly auth = inject(Auth);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);

  readonly token = new URLSearchParams(this.route.snapshot.fragment ?? '').get('token') ?? '';
  readonly submitting = signal(false);
  readonly completed = signal(false);
  readonly error = signal<string | null>(
    this.token ? null : 'Le lien de réinitialisation est incomplet ou invalide.',
  );
  readonly form = this.fb.nonNullable.group({
    newPassword: ['', [Validators.required, Validators.minLength(12), Validators.maxLength(128)]],
    confirmPassword: ['', [Validators.required]],
  });

  submit(): void {
    if (this.submitting() || this.completed()) return;
    this.error.set(null);
    if (!this.token) {
      this.error.set('Le lien de réinitialisation est incomplet ou invalide.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { newPassword, confirmPassword } = this.form.getRawValue();
    if (newPassword !== confirmPassword) {
      this.error.set('Les deux mots de passe ne correspondent pas.');
      return;
    }

    this.submitting.set(true);
    this.auth.resetPassword(this.token, newPassword).subscribe({
      next: () => {
        this.submitting.set(false);
        this.completed.set(true);
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        this.error.set(
          error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
            ? error.error.message
            : 'Impossible de réinitialiser le mot de passe. Demandez un nouveau courriel à votre administrateur.',
        );
      },
    });
  }
}
