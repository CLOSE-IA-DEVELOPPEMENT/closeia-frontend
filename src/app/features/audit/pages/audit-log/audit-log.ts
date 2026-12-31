import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { Subject, debounceTime } from 'rxjs';
import { t } from '../../../../core/i18n/t';
import { Auth } from '../../../../core/auth/auth';
import { Etablissement } from '../../../etablissements/models/etablissement.model';
import { EtablissementsService } from '../../../etablissements/services/etablissements.service';
import {
  AUDIT_ACTION_GROUPS,
  AUDIT_ACTION_LABELS,
  AuditIntegrity,
  AuditLogEntry,
  AuditLogFilters,
  AuditOutcome,
  AuditPeriod,
} from '../../models/audit-log.model';
import { AuditLogService } from '../../services/audit-log.service';

@Component({
  imports: [DatePipe, FormsModule, TranslocoPipe],
  selector: 'app-audit-log',
  styleUrl: './audit-log.css',
  templateUrl: './audit-log.html',
})
export class AuditLog {
  private readonly api = inject(AuditLogService);
  private readonly schoolsApi = inject(EtablissementsService);
  private readonly auth = inject(Auth);
  private readonly destroyRef = inject(DestroyRef);
  private readonly search$ = new Subject<void>();

  readonly actionGroups = AUDIT_ACTION_GROUPS;
  readonly items = signal<AuditLogEntry[]>([]);
  readonly schools = signal<Etablissement[]>([]);
  readonly meta = signal({ total: 0, page: 1, limit: 20, totalPages: 1 });
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly schoolsError = signal<string | null>(null);
  readonly search = signal('');
  readonly action = signal('');
  readonly outcome = signal<AuditOutcome | ''>('');
  readonly period = signal<AuditPeriod>('WEEK');
  readonly fromDate = signal('');
  readonly toDate = signal('');
  readonly schoolFilter = signal('');
  readonly expandedId = signal<string | null>(null);
  readonly integrity = signal<AuditIntegrity | null>(null);
  readonly verifying = signal(false);
  readonly exporting = signal(false);
  readonly exportError = signal<string | null>(null);
  readonly integrityError = signal<string | null>(null);
  readonly isPlatformAdmin = computed(
    () => this.auth.user()?.roles.includes('PLATFORM_ADMIN') ?? false,
  );
  readonly invalidRange = computed(
    () =>
      this.period() === 'CUSTOM' &&
      !!this.fromDate() &&
      !!this.toDate() &&
      this.fromDate() > this.toDate(),
  );
  private requestSequence = 0;

  constructor() {
    this.search$
      .pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load(1));

    if (this.isPlatformAdmin()) this.loadSchools();
    this.load(1);
  }

  load(page = this.meta().page): void {
    if (this.invalidRange()) return;
    // Une réponse lente ne doit pas remplacer le résultat d'un filtre plus récent.
    const requestId = ++this.requestSequence;
    this.loading.set(true);
    this.loadError.set(null);
    this.api
      .list({
        page,
        limit: this.meta().limit,
        ...this.filters(),
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.requestSequence) return;
          this.items.set(response.items);
          this.meta.set(response.meta);
          this.expandedId.set(null);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          if (requestId !== this.requestSequence) return;
          const status = error instanceof HttpErrorResponse ? error.status : undefined;
          this.loadError.set(
            status === 403
              ? t('Vous ne disposez pas des droits nécessaires pour consulter le journal d’audit.')
              : status === 0
                ? t('Le serveur est injoignable. Vérifiez votre connexion puis réessayez.')
                : t('Impossible de charger le journal d’audit. Réessayez.'),
          );
          this.loading.set(false);
        },
      });
  }

  onSearch(value: string): void {
    this.search.set(value);
    this.search$.next();
  }

  onActionChange(value: string): void {
    this.action.set(value);
    this.load(1);
  }

  onOutcomeChange(value: string): void {
    this.outcome.set(value as AuditOutcome | '');
    this.load(1);
  }

  onPeriodChange(value: string): void {
    this.period.set(value as AuditPeriod);
    this.load(1);
  }

  onDateChange(bound: 'from' | 'to', value: string): void {
    (bound === 'from' ? this.fromDate : this.toDate).set(value);
    this.load(1);
  }

  onSchoolChange(value: string): void {
    this.schoolFilter.set(value);
    this.load(1);
  }

  resetFilters(): void {
    this.search.set('');
    this.action.set('');
    this.outcome.set('');
    this.period.set('WEEK');
    this.fromDate.set('');
    this.toDate.set('');
    this.schoolFilter.set('');
    this.load(1);
  }

  goTo(page: number): void {
    if (page < 1 || page > this.meta().totalPages || this.loading()) return;
    this.load(page);
  }

  /** Mêmes filtres que la liste affichée, toutes pages confondues. */
  exportExcel(): void {
    if (this.invalidRange() || this.exporting()) return;
    this.exporting.set(true);
    this.exportError.set(null);
    this.api
      .export(this.filters())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (file) => {
          const url = URL.createObjectURL(file);
          const link = document.createElement('a');
          link.href = url;
          link.download = 'journal-audit-closeia.xlsx';
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
          this.exporting.set(false);
        },
        error: () => {
          this.exportError.set(t('Impossible d’exporter le journal. Réessayez.'));
          this.exporting.set(false);
        },
      });
  }

  verifyIntegrity(): void {
    this.verifying.set(true);
    this.integrity.set(null);
    this.integrityError.set(null);
    this.api
      .verifyIntegrity()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.integrity.set(result);
          this.verifying.set(false);
        },
        error: () => {
          this.integrityError.set(t('Impossible de vérifier le journal. Réessayez.'));
          this.verifying.set(false);
        },
      });
  }

  toggleDetails(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }

  actionLabel(action: string): string {
    return AUDIT_ACTION_LABELS.get(action) ?? action;
  }

  actorName(entry: AuditLogEntry): string {
    return entry.actor?.fullName || entry.actor?.email || t('Utilisateur non identifié');
  }

  private loadSchools(): void {
    this.schoolsApi
      .list({ page: 1, limit: 100 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.schools.set(response.data),
        error: () => this.schoolsError.set(t('Impossible de charger les établissements.')),
      });
  }

  private filters(): AuditLogFilters {
    return {
      search: this.search().trim() || undefined,
      action: this.action() || undefined,
      outcome: this.outcome() || undefined,
      schoolId: this.schoolFilter() || undefined,
      ...this.dateRange(),
    };
  }

  private dateRange(): { from?: string; to?: string } {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (this.period() === 'WEEK') {
      today.setDate(today.getDate() - 6);
      return { from: today.toISOString() };
    }
    if (this.period() === 'MONTH') {
      return { from: new Date(today.getFullYear(), today.getMonth(), 1).toISOString() };
    }
    if (this.period() === 'CUSTOM') {
      const from = this.fromDate() ? new Date(`${this.fromDate()}T00:00:00`) : undefined;
      const to = this.toDate() ? new Date(`${this.toDate()}T00:00:00`) : undefined;
      // La borne haute est exclusive côté API : on inclut toute la dernière journée.
      to?.setDate(to.getDate() + 1);
      return { from: from?.toISOString(), to: to?.toISOString() };
    }
    return {};
  }
}
