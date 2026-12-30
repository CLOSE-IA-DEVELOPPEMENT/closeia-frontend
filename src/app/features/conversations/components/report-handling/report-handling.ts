import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { REPORT_CAUSES, ReportCause, ReportedMessage } from '../../models/reported-message.model';
import { ReportedMessagesService } from '../../services/reported-messages.service';

/** Sources citées, puis traitement : cause retenue et réponse à l'étudiant. */
@Component({
  imports: [TranslocoPipe, DatePipe],
  selector: 'app-report-handling',
  styleUrl: './report-handling.css',
  templateUrl: './report-handling.html',
})
export class ReportHandling {
  private readonly api = inject(ReportedMessagesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly report = input.required<ReportedMessage>();
  readonly canHandle = input(false);
  readonly handled = output<void>();

  readonly causes = REPORT_CAUSES;
  readonly maxReply = 1000;
  readonly editing = signal(false);
  readonly cause = signal<ReportCause | null>(null);
  readonly reply = signal('');
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);
  readonly showForm = computed(
    () => this.canHandle() && (this.report().status === 'pending' || this.editing()),
  );
  readonly causeLabel = computed(
    () => REPORT_CAUSES.find((cause) => cause.code === this.report().cause)?.label ?? null,
  );

  constructor() {
    effect(() => {
      const report = this.report();
      this.cause.set(report.cause);
      this.reply.set(report.reply ?? '');
      this.editing.set(false);
      this.error.set(null);
    });
  }

  save(): void {
    const cause = this.cause();
    const reply = this.reply().trim();
    if (this.saving()) return;
    if (!cause) {
      this.error.set(t('Choisissez la cause du problème.'));
      return;
    }
    if (!reply) {
      this.error.set(t('Écrivez une réponse pour l’étudiant.'));
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.api
      .handle(this.report().id, { cause, reply })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.handled.emit();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(
            error instanceof HttpErrorResponse && error.status === 404
              ? t('Ce signalement a déjà été supprimé ou n’est plus accessible.')
              : error instanceof HttpErrorResponse && error.status === 403
                ? t('Vous ne disposez pas du droit de traiter ce signalement.')
                : t('Le traitement n’a pas pu être enregistré. Réessayez.'),
          );
        },
      });
  }
}
