import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { Icon } from '../../../../shared/ui/icon/icon';
import { PlacePlan, type PlanPoint } from '../../components/place-plan/place-plan';
import { Place, PlacePayload } from '../../models/place.model';
import { PlacesService } from '../../services/places.service';
import { printLabel } from '../../utils/print-label';

/** « Salle 12 » → « SALLE-12 » : le code écrit dans le QR, unique dans l’établissement. */
export function codeFromName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .slice(0, 40)
    .replace(/^-+|-+$/g, '');
}

/** Saisie : une distance positive et sa direction, plus simple qu’un nombre négatif. */
interface PlaceDraft {
  name: string;
  description: string;
  floor: number;
  eastWest: number;
  west: boolean;
  northSouth: number;
  south: boolean;
}

/** Un champ numérique vidé vaut null : on le lit comme zéro. */
const signed = (distance: number | null, negative: boolean): number => {
  const value = Math.abs(Number(distance));
  return negative && value ? -value : value;
};

@Component({
  host: { '(document:keydown.escape)': 'closeQr()' },
  imports: [FormsModule, Icon, PlacePlan, TranslocoPipe],
  selector: 'app-place-management',
  styleUrls: [
    '../../../spaces/styles/common.css',
    '../../styles/ar-pages.css',
    './place-management.css',
  ],
  templateUrl: './place-management.html',
})
export class PlaceManagement {
  private readonly api = inject(PlacesService);
  private readonly destroyRef = inject(DestroyRef);

  readonly places = signal<Place[]>([]);
  readonly draft = signal<PlaceDraft | null>(null);
  readonly qr = signal<{ place: Place; url: string } | null>(null);
  readonly confirmDeleteId = signal<string | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly search = signal('');
  /** Étage affiché ; null : tous. */
  readonly floor = signal<number | null>(null);
  /** Lieu survolé, mis en avant sur le plan. */
  readonly activeId = signal<string | null>(null);
  readonly floors = computed(() =>
    [...new Set(this.places().map((place) => place.floor))].sort((a, b) => a - b),
  );
  readonly filteredPlaces = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    const floor = this.floor();
    return this.places().filter(
      (place) =>
        (floor === null || place.floor === floor) &&
        [place.name, place.description].some((text) => text.toLocaleLowerCase().includes(query)),
    );
  });
  /** Lieux du même étage, et celui en cours de saisie. */
  readonly previewPoints = computed<PlanPoint[]>(() => {
    const draft = this.draft();
    if (!draft) return [];
    return [
      ...this.places().filter((place) => place.floor === Number(draft.floor)),
      {
        id: 'draft',
        name: draft.name.trim(),
        x: signed(draft.eastWest, draft.west),
        y: signed(draft.northSouth, draft.south),
      },
    ];
  });
  protected readonly abs = Math.abs;

  constructor() {
    this.destroyRef.onDestroy(() => this.closeQr());
    this.api
      .list()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (places) => {
          this.places.set(places);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.fail(error, t('Impossible de charger les lieux.'));
        },
      });
  }

  startCreate(): void {
    this.closeQr();
    this.confirmDeleteId.set(null);
    this.clearMessages();
    this.draft.set({
      name: '',
      description: '',
      floor: this.floor() ?? 0,
      eastWest: 0,
      west: false,
      northSouth: 0,
      south: false,
    });
  }

  patch(change: Partial<PlaceDraft>): void {
    this.draft.update((draft) => draft && { ...draft, ...change });
  }

  cancel(): void {
    this.draft.set(null);
    this.clearMessages();
  }

  save(): void {
    const draft = this.draft();
    if (!draft || this.busy()) return;
    const name = draft.name.trim();
    const code = codeFromName(name);
    if (code.length < 2) {
      this.error.set(t('Donnez un nom au lieu.'));
      return;
    }
    const payload: PlacePayload = {
      name,
      code,
      description: draft.description,
      x: signed(draft.eastWest, draft.west),
      y: signed(draft.northSouth, draft.south),
      floor: Math.round(Number(draft.floor)),
    };
    this.clearMessages();
    this.busy.set(true);
    this.api
      .create(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.places.update((items) =>
            [...items, saved].sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name)),
          );
          this.draft.set(null);
          this.search.set('');
          // Le nouveau lieu doit être visible dans la liste.
          if (this.floor() !== null) this.floor.set(saved.floor);
          this.busy.set(false);
          this.notice.set(t('Lieu enregistré.'));
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.fail(error, t('Impossible d’enregistrer ce lieu.'));
        },
      });
  }

  remove(place: Place): void {
    if (this.busy()) return;
    this.clearMessages();
    this.busy.set(true);
    this.api
      .delete(place.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.places.update((items) => items.filter((item) => item.id !== place.id));
          if (this.qr()?.place.id === place.id) this.closeQr();
          if (!this.floors().includes(this.floor() ?? NaN)) this.floor.set(null);
          this.confirmDeleteId.set(null);
          this.busy.set(false);
          this.notice.set(t('Lieu supprimé. Son QR code ne fonctionne plus.'));
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.fail(error, t('Impossible de supprimer ce lieu.'));
        },
      });
  }

  showQr(place: Place): void {
    if (this.busy()) return;
    this.clearMessages();
    this.busy.set(true);
    this.api
      .qrCode(place.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (blob) => {
          this.closeQr();
          this.qr.set({ place, url: URL.createObjectURL(blob) });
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

  printQr(): void {
    const qr = this.qr();
    if (qr && !printLabel(qr.place.name, qr.place.description, qr.url)) {
      this.error.set(t('Autorisez les fenêtres pop-up pour imprimer le QR code.'));
    }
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
