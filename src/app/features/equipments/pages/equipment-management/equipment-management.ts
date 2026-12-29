import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { DocumentSource, DocumentSpace } from '../../../spaces/models/spaces.model';
import { SpacesService } from '../../../spaces/services/spaces.service';
import { Equipment, EquipmentPayload } from '../../models/equipment.model';
import { EquipmentsService } from '../../services/equipments.service';

interface EquipmentDraft extends EquipmentPayload {
  /** Vide pour une nouvelle fiche. */
  id: string | null;
}

@Component({
  imports: [FormsModule, TranslocoPipe],
  selector: 'app-equipment-management',
  styleUrl: './equipment-management.css',
  templateUrl: './equipment-management.html',
})
export class EquipmentManagement {
  private readonly api = inject(EquipmentsService);
  private readonly spacesApi = inject(SpacesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly maxSteps = 30;
  readonly maxDocuments = 20;
  readonly spaces = signal<DocumentSpace[]>([]);
  readonly spaceId = signal('');
  readonly equipments = signal<Equipment[]>([]);
  readonly sources = signal<DocumentSource[]>([]);
  readonly draft = signal<EquipmentDraft | null>(null);
  readonly qr = signal<{ equipment: Equipment; url: string } | null>(null);
  readonly confirmDeleteId = signal<string | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  /** Documents que les étapes peuvent citer comme preuve. */
  readonly linkedSources = computed(() => {
    const keys = this.draft()?.sourceKeys ?? [];
    return this.sources().filter((source) => keys.includes(source.sourceKey));
  });
  private loadSequence = 0;

  constructor() {
    this.destroyRef.onDestroy(() => this.closeQr());
    this.spacesApi
      .listSpaces()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (spaces) => {
          this.spaces.set(spaces);
          this.loading.set(false);
          if (spaces.length > 0) this.selectSpace(spaces[0].id);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.fail(error, t('Impossible de charger les espaces.'));
        },
      });
  }

  selectSpace(spaceId: string): void {
    this.spaceId.set(spaceId);
    this.equipments.set([]);
    this.sources.set([]);
    this.confirmDeleteId.set(null);
    this.closeQr();
    this.clearMessages();
    this.loading.set(true);
    // Une réponse lente ne doit pas remplacer celle d'un espace choisi ensuite.
    const sequence = ++this.loadSequence;
    this.api
      .list(spaceId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (equipments) => {
          if (sequence !== this.loadSequence) return;
          this.equipments.set(equipments);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          if (sequence !== this.loadSequence) return;
          this.loading.set(false);
          this.fail(error, t('Impossible de charger les équipements.'));
        },
      });
    this.spacesApi
      .listSources(spaceId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (sources) => {
          if (sequence === this.loadSequence) this.sources.set(sources);
        },
        error: (error: unknown) => {
          if (sequence !== this.loadSequence) return;
          this.fail(error, t('Impossible de charger les documents de cet espace.'));
        },
      });
  }

  startCreate(): void {
    this.openDraft({
      id: null,
      name: '',
      description: '',
      location: '',
      sourceKeys: [],
      steps: [],
    });
    this.addStep();
  }

  startEdit(equipment: Equipment): void {
    this.openDraft({
      id: equipment.id,
      name: equipment.name,
      description: equipment.description ?? '',
      location: equipment.location ?? '',
      sourceKeys: equipment.documents.map((document) => document.sourceKey),
      steps: equipment.steps.map((step) => ({
        id: step.id,
        title: step.title,
        instruction: step.instruction,
        warning: step.warning ?? '',
        sourceKey: step.proof?.sourceKey ?? null,
        page: step.proof?.page ?? null,
      })),
    });
  }

  cancel(): void {
    this.draft.set(null);
    this.clearMessages();
  }

  toggleSource(sourceKey: string): void {
    this.draft.update((draft) => {
      if (!draft) return draft;
      if (!draft.sourceKeys.includes(sourceKey)) {
        return { ...draft, sourceKeys: [...draft.sourceKeys, sourceKey] };
      }
      return {
        ...draft,
        sourceKeys: draft.sourceKeys.filter((key) => key !== sourceKey),
        // Un document retiré ne peut plus servir de preuve.
        steps: draft.steps.map((step) =>
          step.sourceKey === sourceKey ? { ...step, sourceKey: null, page: null } : step,
        ),
      };
    });
  }

  addStep(): void {
    this.draft.update(
      (draft) =>
        draft && {
          ...draft,
          steps: [
            ...draft.steps,
            { title: '', instruction: '', warning: '', sourceKey: null, page: null },
          ],
        },
    );
  }

  removeStep(index: number): void {
    this.draft.update(
      (draft) => draft && { ...draft, steps: draft.steps.filter((_, i) => i !== index) },
    );
  }

  moveStep(index: number, offset: -1 | 1): void {
    this.draft.update((draft) => {
      if (!draft?.steps[index + offset]) return draft;
      const steps = [...draft.steps];
      [steps[index], steps[index + offset]] = [steps[index + offset], steps[index]];
      return { ...draft, steps };
    });
  }

  save(): void {
    const draft = this.draft();
    if (!draft || this.busy()) return;
    const tooShort = (value: string) => value.trim().length < 2;
    if (tooShort(draft.name)) {
      this.error.set(t('Donnez un nom à l’équipement.'));
      return;
    }
    if (draft.steps.some((step) => tooShort(step.title) || tooShort(step.instruction))) {
      this.error.set(t('Chaque étape doit avoir un titre et une consigne.'));
      return;
    }
    const { id, ...payload } = draft;
    this.clearMessages();
    this.busy.set(true);
    (id ? this.api.update(id, payload) : this.api.create(this.spaceId(), payload))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.equipments.update((items) =>
            [...items.filter((item) => item.id !== saved.id), saved].sort((a, b) =>
              a.name.localeCompare(b.name),
            ),
          );
          this.draft.set(null);
          this.busy.set(false);
          this.notice.set(t('Fiche enregistrée.'));
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.fail(error, t('Impossible d’enregistrer cette fiche.'));
        },
      });
  }

  remove(equipment: Equipment): void {
    if (this.busy()) return;
    this.clearMessages();
    this.busy.set(true);
    this.api
      .delete(equipment.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.equipments.update((items) => items.filter((item) => item.id !== equipment.id));
          if (this.qr()?.equipment.id === equipment.id) this.closeQr();
          this.confirmDeleteId.set(null);
          this.busy.set(false);
          this.notice.set(t('Fiche supprimée. Son QR code ne fonctionne plus.'));
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.fail(error, t('Impossible de supprimer cette fiche.'));
        },
      });
  }

  showQr(equipment: Equipment): void {
    if (this.busy()) return;
    this.clearMessages();
    this.busy.set(true);
    this.api
      .qrCode(equipment.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.closeQr();
          this.qr.set({ equipment, url: URL.createObjectURL(blob) });
          this.busy.set(false);
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.fail(error, t('Impossible de charger le QR code.'));
        },
      });
  }

  closeQr(): void {
    const qr = this.qr();
    if (qr) URL.revokeObjectURL(qr.url);
    this.qr.set(null);
  }

  /** Imprime seulement l'étiquette, dans une fenêtre à part. */
  printQr(): void {
    const qr = this.qr();
    if (!qr) return;
    const popup = window.open('', '_blank', 'width=600,height=700');
    if (!popup) {
      this.error.set(t('Autorisez les fenêtres pop-up pour imprimer le QR code.'));
      return;
    }
    const { document } = popup;
    document.title = qr.equipment.name;
    document.body.style.cssText = 'font-family:sans-serif;margin:2rem;text-align:center';
    const image = document.createElement('img');
    const name = document.createElement('h1');
    const location = document.createElement('p');
    name.textContent = qr.equipment.name;
    location.textContent = qr.equipment.location;
    image.style.width = '8cm';
    image.onload = () => popup.print();
    image.src = qr.url;
    document.body.append(name, image, location);
  }

  private openDraft(draft: EquipmentDraft): void {
    this.closeQr();
    this.confirmDeleteId.set(null);
    this.clearMessages();
    this.draft.set(draft);
  }

  private clearMessages(): void {
    this.error.set('');
    this.notice.set('');
  }

  private fail(error: unknown, fallback: string): void {
    const message: unknown = error instanceof HttpErrorResponse ? error.error?.message : undefined;
    this.error.set(typeof message === 'string' ? message : fallback);
  }
}
