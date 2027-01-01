import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { TranslocoPipe } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { Auth } from '../../../../core/auth/auth';
import { Etablissement } from '../../../etablissements/models/etablissement.model';
import { EtablissementsService } from '../../../etablissements/services/etablissements.service';
import {
  REPORT_REASON_LABELS,
  ReportedMessage,
  ReportedMessagesPeriod,
  ReportStatus,
} from '../../models/reported-message.model';
import { ReportHandling } from '../../components/report-handling/report-handling';
import { ReportedMessagesService } from '../../services/reported-messages.service';

@Component({
  imports: [TranslocoPipe, DatePipe, FormsModule, RouterLink, ReportHandling],
  selector: 'app-conversation-list',
  styleUrl: './conversation-list.css',
  templateUrl: './conversation-list.html',
})
export class ConversationList {
  private readonly api = inject(ReportedMessagesService);
  private readonly schoolsApi = inject(EtablissementsService);
  private readonly auth = inject(Auth);
  private readonly destroyRef = inject(DestroyRef);
  private readonly search$ = new Subject<string>();

  readonly items = signal<ReportedMessage[]>([]);
  readonly schools = signal<Etablissement[]>([]);
  readonly meta = signal({ total: 0, page: 1, limit: 20, totalPages: 1 });
  readonly loading = signal(false);
  readonly loadError = signal<string | null>(null);
  readonly schoolsError = signal<string | null>(null);
  readonly search = signal('');
  readonly period = signal<ReportedMessagesPeriod>('WEEK');
  readonly status = signal<ReportStatus | ''>('pending');
  readonly fromDate = signal('');
  readonly toDate = signal('');
  readonly schoolFilter = signal('');
  readonly expandedId = signal<string | null>(null);
  readonly deleteTarget = signal<ReportedMessage | null>(null);
  readonly deletingId = signal<string | null>(null);
  readonly deleteError = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  readonly canDismissReports = computed(() => {
    const user = this.auth.user();
    return (
      this.auth.hasPermission('conversations.write') ||
      (user?.roles.some((role) => ['PLATFORM_ADMIN', 'SCHOOL_ADMIN'].includes(role)) ?? false)
    );
  });
  readonly canFilterSchool = computed(
    () => this.auth.user()?.roles.includes('PLATFORM_ADMIN') ?? false,
  );
  private requestSequence = 0;

  constructor() {
    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load(1));

    if (this.canFilterSchool()) this.loadSchools();
    this.load(1);
  }

  load(page = this.meta().page): void {
    const requestId = ++this.requestSequence;
    this.loading.set(true);
    this.loadError.set(null);
    const range = this.dateRange();
    this.api
      .list({
        page,
        limit: this.meta().limit,
        search: this.search() || undefined,
        status: this.status() || undefined,
        from: range.from,
        to: range.to,
        schoolId: this.canFilterSchool() ? this.schoolFilter() || undefined : undefined,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          if (requestId !== this.requestSequence) return;
          this.items.set(response.items);
          this.meta.set(response.meta);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          if (requestId !== this.requestSequence) return;
          this.loadError.set(
            error instanceof HttpErrorResponse && error.status === 403
              ? t('Vous ne disposez pas des droits nécessaires pour consulter les signalements.')
              : error instanceof HttpErrorResponse && error.status === 0
                ? t('Le serveur est injoignable. Vérifiez votre connexion puis réessayez.')
                : t('Impossible de charger les signalements. Réessayez.'),
          );
          this.loading.set(false);
        },
      });
  }

  loadSchools(): void {
    this.schoolsError.set(null);
    this.schoolsApi
      .list({ page: 1, limit: 100, actif: true })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.schools.set(response.data),
        error: () => this.schoolsError.set(t('Impossible de charger les établissements.')),
      });
  }

  onSearch(value: string): void {
    this.search.set(value.trim());
    this.search$.next(value);
  }

  onPeriodChange(value: string): void {
    if (!['ALL', 'WEEK', 'MONTH', 'CUSTOM'].includes(value)) return;
    this.period.set(value as ReportedMessagesPeriod);
    this.load(1);
  }

  onStatusChange(value: string): void {
    if (!['', 'pending', 'handled'].includes(value)) return;
    this.status.set(value as ReportStatus | '');
    this.load(1);
  }

  onFromDateChange(value: string): void {
    this.fromDate.set(value);
    if (this.toDate()) this.load(1);
  }

  onToDateChange(value: string): void {
    this.toDate.set(value);
    if (this.fromDate()) this.load(1);
  }

  onSchoolChange(value: string): void {
    this.schoolFilter.set(value);
    this.load(1);
  }

  toggleDetails(id: string): void {
    this.expandedId.update((current) => (current === id ? null : id));
  }

  onHandled(): void {
    this.notice.set(t('Le signalement est traité. L’étudiant voit votre réponse dans l’application.'));
    this.expandedId.set(null);
    // Le dernier signalement « à traiter » d'une page la vide : on revient à la précédente.
    const lastOnPage = this.status() === 'pending' && this.items().length === 1;
    this.load(lastOnPage ? Math.max(1, this.meta().page - 1) : this.meta().page);
  }

  requestDelete(report: ReportedMessage): void {
    if (this.deletingId()) return;
    this.notice.set(null);
    this.deleteError.set(null);
    this.deleteTarget.set(report);
  }

  cancelDelete(): void {
    if (!this.deletingId()) this.deleteTarget.set(null);
  }

  confirmDeleteReport(): void {
    const report = this.deleteTarget();
    if (!report || this.deletingId()) return;

    this.deletingId.set(report.id);
    this.deleteError.set(null);
    this.api
      .remove(report.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          const totalAfterDelete = Math.max(0, this.meta().total - 1);
          const lastPage = Math.max(1, Math.ceil(totalAfterDelete / this.meta().limit));
          const page = Math.min(this.meta().page, lastPage);
          this.deleteTarget.set(null);
          this.deletingId.set(null);
          this.notice.set(t('Le signalement a été supprimé. La conversation est conservée.'));
          this.load(page);
        },
        error: (error: unknown) => {
          this.deleteError.set(
            error instanceof HttpErrorResponse && error.status === 403
              ? t('Vous ne disposez pas du droit de supprimer ce signalement.')
              : error instanceof HttpErrorResponse && error.status === 404
                ? t('Ce signalement a déjà été supprimé ou n’est plus accessible.')
                : t('La suppression a échoué. Réessayez.'),
          );
          this.deletingId.set(null);
        },
      });
  }

  goTo(page: number): void {
    if (page < 1 || page > this.meta().totalPages || this.loading()) return;
    this.load(page);
  }

  resetFilters(): void {
    this.search$.next('');
    this.search.set('');
    this.period.set('WEEK');
    this.status.set('pending');
    this.fromDate.set('');
    this.toDate.set('');
    this.schoolFilter.set('');
    this.load(1);
  }

  fullName(report: ReportedMessage): string {
    return `${report.user.firstName} ${report.user.lastName}`.trim() || report.user.email;
  }

  reasonLabel(report: ReportedMessage): string {
    return (report.reason && REPORT_REASON_LABELS[report.reason]) || t('Motif non précisé');
  }

  private dateRange(): { from?: string; to?: string } {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (this.period() === 'WEEK') {
      const from = new Date(today);
      from.setDate(from.getDate() - 6);
      const to = new Date(today);
      to.setDate(to.getDate() + 1);
      return { from: from.toISOString(), to: to.toISOString() };
    }
    if (this.period() === 'MONTH') {
      const from = new Date(today.getFullYear(), today.getMonth(), 1);
      const to = new Date(today.getFullYear(), today.getMonth() + 1, 1);
      return { from: from.toISOString(), to: to.toISOString() };
    }
    if (this.period() === 'CUSTOM') {
      const from = this.fromDate()
        ? new Date(`${this.fromDate()}T00:00:00`).toISOString()
        : undefined;
      const toDate = this.toDate() ? new Date(`${this.toDate()}T00:00:00`) : undefined;
      toDate?.setDate(toDate.getDate() + 1);
      return { from, to: toDate?.toISOString() };
    }
    return {};
  }
}
