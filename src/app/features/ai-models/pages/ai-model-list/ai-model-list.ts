import { DatePipe, PercentPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { AiModel, AiModelsOverview } from '../../models/ai-model.model';
import { AiModelsService } from '../../services/ai-models.service';

@Component({
  imports: [TranslocoPipe, DatePipe, PercentPipe, RouterLink],
  selector: 'app-ai-model-list',
  styleUrl: './ai-model-list.css',
  templateUrl: './ai-model-list.html',
})
export class AiModelList {
  private readonly api = inject(AiModelsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly data = signal<AiModelsOverview | null>(null);
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);
  /** Modèle en attente de confirmation. */
  readonly target = signal<AiModel | null>(null);
  readonly saving = signal(false);
  readonly current = computed(() => {
    const data = this.data();
    return data?.models.find((model) => model.id === data.currentId) ?? null;
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.error.set(null);
    this.api
      .overview()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => this.data.set(data),
        error: (error: unknown) =>
          this.error.set(
            error instanceof HttpErrorResponse && error.status === 403
              ? t('Seul un administrateur plateforme peut gérer le modèle d’IA.')
              : t('Impossible de charger les modèles. Réessayez.'),
          ),
      });
  }

  /** Le retour au modèle par défaut est toujours permis. */
  canChoose(model: AiModel): boolean {
    const data = this.data();
    if (!data || model.id === data.currentId) return false;
    return data.changeRecommended || model.id === data.defaultId;
  }

  confirm(): void {
    const model = this.target();
    if (!model || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    this.api
      .change(model.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.target.set(null);
          this.notice.set(t('Le modèle d’IA a été changé.'));
          this.load();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.target.set(null);
          this.error.set(
            error instanceof HttpErrorResponse && error.status === 409
              ? t('Le critère de changement n’est pas atteint pour le modèle actuel.')
              : t('Le changement de modèle a échoué. Réessayez.'),
          );
        },
      });
  }
}
