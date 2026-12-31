import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { Language } from '../../../../core/services/language';
import { DashboardSummary } from '../../models/dashboard.model';
import { Auth } from '../../../../core/auth/auth';
import { SpacesService } from '../../../spaces/services/spaces.service';
import { DashboardService } from '../../services/dashboard.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [TranslocoPipe, CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css'],
})
export class Dashboard {
  private readonly api = inject(DashboardService);
  private readonly language = inject(Language);
  private readonly spaces = inject(SpacesService);
  private readonly auth = inject(Auth);
  private readonly destroyRef = inject(DestroyRef);

  readonly summary = signal<DashboardSummary | null>(null);
  readonly loading = signal(true);
  readonly exporting = signal(false);
  readonly error = signal<string | null>(null);
  readonly exportError = signal<string | null>(null);
  readonly retryingId = signal<string | null>(null);
  readonly retryError = signal<string | null>(null);
  readonly canRetry = computed(() => this.auth.hasPermission('spaces.write'));

  readonly metrics = computed(() => {
    const data = this.summary();
    if (!data) return [];
    return [
      {
        label: t('Établissements'),
        value: data.schools.total,
        detail: t('{active} actif(s) · {inactive} inactif(s)'),
        params: { active: data.schools.active, inactive: data.schools.inactive },
        color: 'blue',
        icon: 'school',
      },
      {
        label: t('Utilisateurs'),
        value: data.users.total,
        detail: t('Comptes enregistrés'),
        color: 'sand',
        icon: 'users',
      },
      {
        label: t('Utilisateurs actifs'),
        value: data.users.active,
        detail: t('Comptes au statut actif'),
        color: 'sage',
        icon: 'active',
      },
      {
        label: t('Espaces documentaires'),
        value: data.spaces.total,
        detail: t('Corpus actifs sur la plateforme'),
        color: 'blue',
        icon: 'space',
      },
      {
        label: t('Sources documentaires'),
        value: data.sources.total,
        detail: t('{errors} en erreur · {pending} à traiter'),
        params: {
          errors: data.sources.error,
          pending: data.sources.processing + data.sources.pending,
        },
        color: data.sources.error ? 'coral' : 'sage',
        icon: 'documents',
      },
      {
        label: t('Invitations en attente'),
        value: data.users.invited,
        detail: t('Comptes au statut invité'),
        color: 'sand',
        icon: 'invite',
      },
    ];
  });

  readonly statusBreakdown = computed(() => {
    const users = this.summary()?.users;
    if (!users) return [];
    return [
      { label: t('Actifs'), value: users.active, color: 'var(--dashboard-sage)' },
      { label: t('Invités'), value: users.invited, color: 'var(--dashboard-sand)' },
      { label: t('Suspendus'), value: users.suspended, color: 'var(--dashboard-coral)' },
    ];
  });

  readonly donutStyle = computed(() => {
    const parts = this.statusBreakdown();
    const total = parts.reduce((sum, item) => sum + item.value, 0);
    if (!total) return 'conic-gradient(var(--dashboard-chart-empty) 0% 100%)';

    let start = 0;
    const slices = parts.map((item) => {
      const end = start + (item.value / total) * 100;
      const slice = `${item.color} ${start}% ${end}%`;
      start = end;
      return slice;
    });
    return `conic-gradient(${slices.join(', ')})`;
  });

  readonly chartCoordinates = computed(() => {
    const values = this.summary()?.users.monthlyRegistrations ?? [];
    const max = Math.max(1, ...values.map((item) => item.count));
    return values.map((item, index) => ({
      ...item,
      x: values.length < 2 ? 400 : 36 + (index * 728) / (values.length - 1),
      y: 190 - (item.count / max) * 156,
    }));
  });

  readonly chartLine = computed(() =>
    this.chartCoordinates()
      .map((point) => `${point.x},${point.y}`)
      .join(' '),
  );

  readonly chartArea = computed(() => {
    const points = this.chartCoordinates();
    if (!points.length) return '';
    return `M ${points[0].x},190 L ${points.map((point) => `${point.x},${point.y}`).join(' L ')} L ${points[points.length - 1].x},190 Z`;
  });

  constructor() {
    this.refresh();
  }

  refresh(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .getSummary()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary) => {
          this.summary.set(summary);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(this.errorMessage(error));
          this.loading.set(false);
        },
      });
  }

  /** Relance l'indexation d'un document en erreur, puis actualise les chiffres. */
  retry(source: DashboardSummary['sources']['recentErrors'][number]): void {
    if (this.retryingId()) return;
    this.retryingId.set(source.id);
    this.retryError.set(null);
    this.spaces
      .retrySource(source.spaceId, source.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ status, statusDetail }) => {
          this.retryingId.set(null);
          if (status === 'ERROR') {
            this.retryError.set(statusDetail ?? t('L’indexation de ce document a échoué.'));
          }
          this.refresh();
        },
        error: (error: unknown) => {
          this.retryingId.set(null);
          this.retryError.set(this.errorMessage(error));
        },
      });
  }

  exportExcel(): void {
    this.exporting.set(true);
    this.exportError.set(null);
    this.api
      .exportExcel()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (file) => {
          const url = URL.createObjectURL(file);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'tableau-de-bord-closeia.xlsx';
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          this.exporting.set(false);
        },
        error: (error: unknown) => {
          this.exportError.set(this.errorMessage(error));
          this.exporting.set(false);
        },
      });
  }

  monthLabel(month: string): string {
    const date = new Date(`${month}-01T00:00:00`);
    return new Intl.DateTimeFormat(this.language.current(), { month: 'short' }).format(date);
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      return error.status === 0
        ? t('Le serveur est injoignable. Vérifiez votre connexion puis réessayez.')
        : (error.error?.message ?? t('Une erreur est survenue. Veuillez réessayer.'));
    }
    return t('Une erreur inattendue est survenue.');
  }
}
