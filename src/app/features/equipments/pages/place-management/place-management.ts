import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { t } from '../../../../core/i18n/t';
import { Icon } from '../../../../shared/ui/icon/icon';
import { PlacePlan, type PlanPoint, type Spot } from '../../components/place-plan/place-plan';
import { Place, PlacePayload, PlaceUpdate } from '../../models/place.model';
import { PlacesService } from '../../services/places.service';
import { placeKind } from '../../utils/place-kind';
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
  /** Absent pour un nouveau lieu. */
  id?: string;
  name: string;
  description: string;
  floor: number;
  eastWest: number;
  west: boolean;
  northSouth: number;
  south: boolean;
  width: number | null;
  depth: number | null;
}

const DRAFT_ID = 'draft';

/** Position sur la carte → distances et directions du formulaire. */
const fromSpot = ({ x, y }: Spot) => ({
  eastWest: Math.abs(x),
  west: x < 0,
  northSouth: Math.abs(y),
  south: y < 0,
});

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
  private readonly chosenFloor = signal(0);
  /** Lieu choisi dans la liste ou sur la carte. */
  readonly activeId = signal<string | null>(null);
  /** Endroit vide cliqué sur la carte : on propose d’y ajouter un lieu. */
  readonly spot = signal<Spot | null>(null);
  /** Épingle déplacée, en attente de confirmation : les flèches du téléphone en dépendent. */
  readonly move = signal<(Spot & { id: string }) | null>(null);
  readonly floors = computed(() =>
    [...new Set(this.places().map((place) => place.floor))].sort((a, b) => a - b),
  );
  /** Étage montré par la carte. S’il n’a plus de lieu, le premier qui en a un. */
  readonly floor = computed(() => {
    const floors = this.floors();
    const chosen = this.chosenFloor();
    return floors.includes(chosen) ? chosen : (floors[0] ?? 0);
  });
  readonly active = computed(() => this.places().find(({ id }) => id === this.activeId()) ?? null);
  /** Lieux de l’étage, l’épingle déplacée à sa nouvelle position. */
  readonly mapPoints = computed<PlanPoint[]>(() => {
    const move = this.move();
    return this.places()
      .filter((place) => place.floor === this.floor())
      .map((place) => (place.id === move?.id ? { ...place, x: move.x, y: move.y } : place));
  });
  readonly filteredPlaces = computed(() => {
    const query = this.search().trim().toLocaleLowerCase();
    return this.places().filter((place) =>
      [place.name, place.description].some((text) => text.toLocaleLowerCase().includes(query)),
    );
  });
  /** Lieux du même étage, et celui en cours de saisie. */
  readonly previewPoints = computed<PlanPoint[]>(() => {
    const draft = this.draft();
    if (!draft) return [];
    return [
      ...this.places().filter(
        (place) => place.floor === Number(draft.floor) && place.id !== draft.id,
      ),
      {
        id: DRAFT_ID,
        name: draft.name.trim(),
        x: signed(draft.eastWest, draft.west),
        y: signed(draft.northSouth, draft.south),
        width: draft.width,
        depth: draft.depth,
      },
    ];
  });
  protected readonly draftId = DRAFT_ID;
  protected readonly placeKind = placeKind;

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

  distance({ x, y }: Spot): number {
    return Math.round(Math.hypot(x, y));
  }

  showFloor(floor: number): void {
    this.reset();
    this.chosenFloor.set(floor);
  }

  /** Lieu choisi : la carte passe à son étage. */
  select(id: string | null): void {
    if (id === this.activeId()) return;
    this.reset();
    const place = this.places().find((item) => item.id === id);
    if (!place) return;
    this.chosenFloor.set(place.floor);
    this.activeId.set(place.id);
  }

  /** Clic dans le vide : ferme la fiche ouverte, sinon propose d’ajouter un lieu ici. */
  onSpot(spot: Spot): void {
    const hadSelection = this.activeId() !== null || this.spot() !== null;
    this.reset();
    if (!hadSelection) this.spot.set(spot);
  }

  onMoved(move: Spot & { id: string }): void {
    this.reset();
    this.activeId.set(move.id);
    this.move.set(move);
  }

  saveMove(): void {
    const move = this.move();
    if (move) this.update(move.id, { x: move.x, y: move.y }, t('Nouvelle position enregistrée.'));
  }

  startEdit(place: Place): void {
    this.reset();
    this.activeId.set(place.id);
    this.draft.set({
      id: place.id,
      name: place.name,
      description: place.description,
      floor: place.floor,
      ...fromSpot(place),
      width: place.width,
      depth: place.depth,
    });
  }

  /** Clic ou glissement sur la petite carte du formulaire. */
  placeDraft(spot: Spot): void {
    this.patch(fromSpot(spot));
  }

  startCreate(spot: Spot = { x: 0, y: 0 }): void {
    this.closeQr();
    this.reset();
    this.draft.set({
      name: '',
      description: '',
      floor: this.floor(),
      ...fromSpot(spot),
      width: null,
      depth: null,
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
    if (!draft.width !== !draft.depth) {
      this.error.set(t('Donnez les deux côtés de la salle, ou aucun.'));
      return;
    }
    const fields = {
      name,
      description: draft.description,
      x: signed(draft.eastWest, draft.west),
      y: signed(draft.northSouth, draft.south),
      floor: Math.round(Number(draft.floor)),
      width: draft.width || null,
      depth: draft.depth || null,
    };
    if (draft.id) {
      this.update(draft.id, fields, t('Lieu modifié.'));
      return;
    }
    const payload: PlacePayload = { ...fields, code };
    this.clearMessages();
    this.busy.set(true);
    this.api
      .create(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.store(saved);
          this.search.set('');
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
          this.reset();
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

  /** Seuls les champs donnés changent ; le QR code reste valable. */
  private update(id: string, changes: PlaceUpdate, success: string): void {
    if (this.busy()) return;
    this.clearMessages();
    this.busy.set(true);
    this.api
      .update(id, changes)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (saved) => {
          this.store(saved);
          this.notice.set(success);
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.fail(error, t('Impossible d’enregistrer ce lieu.'));
        },
      });
  }

  /** Range le lieu enregistré dans la liste et le montre sur la carte. */
  private store(saved: Place): void {
    this.places.update((items) =>
      [...items.filter(({ id }) => id !== saved.id), saved].sort(
        (a, b) => a.floor - b.floor || a.name.localeCompare(b.name),
      ),
    );
    this.draft.set(null);
    this.move.set(null);
    this.spot.set(null);
    this.chosenFloor.set(saved.floor);
    this.activeId.set(saved.id);
    this.busy.set(false);
  }

  /** Abandonne la sélection et les actions en attente. */
  private reset(): void {
    this.activeId.set(null);
    this.move.set(null);
    this.spot.set(null);
    this.confirmDeleteId.set(null);
    this.clearMessages();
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
