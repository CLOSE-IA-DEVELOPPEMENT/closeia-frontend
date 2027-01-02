import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon } from '../../../../shared/ui/icon/icon';
import { placeKind } from '../../utils/place-kind';

/** Position en mètres depuis l’entrée : x vers l’est, y vers le nord. */
export interface Spot {
  x: number;
  y: number;
}

export interface PlanPoint extends Spot {
  id: string;
  name: string;
  width?: number | null;
  depth?: number | null;
}

interface View {
  /** Mètres au centre de la carte. */
  x: number;
  y: number;
  /** Pixels par mètre. */
  scale: number;
}

/** Geste en cours ; « id » est l’épingle déplacée, ou null pour la carte. */
interface Gesture {
  id: string | null;
  startX: number;
  startY: number;
  origin: Spot;
  moved: boolean;
}

/** En dessous, c’est un clic un peu tremblant et non un déplacement. */
const DRAG_PX = 5;
const MIN_SCALE = 0.05;
const MAX_SCALE = 120;
/** Au demi-mètre : plus précis n’aurait pas de sens avec une mesure en pas. */
const round = (meters: number): number => Math.round(meters * 2) / 2 || 0;

/** Carte vue du dessus, nord en haut, avec zoom et épingles déplaçables. */
@Component({
  imports: [Icon, TranslocoPipe],
  selector: 'app-place-plan',
  styleUrl: './place-plan.css',
  templateUrl: './place-plan.html',
})
export class PlacePlan {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly points = input.required<readonly PlanPoint[]>();
  /** Lieu mis en avant. */
  readonly activeId = input<string | null>(null);
  /** Seule épingle déplaçable ; null : toutes. */
  readonly movableId = input<string | null>(null);

  /** Endroit cliqué, marqué d’une croix. */
  readonly spot = input<Spot | null>(null);

  readonly selected = output<string | null>();
  readonly moved = output<Spot & { id: string }>();
  /** Clic sur un endroit vide de la carte. */
  readonly spotted = output<Spot>();

  private readonly size = signal({ width: 640, height: 480 });
  private readonly view = signal<View>({ x: 0, y: 0, scale: 10 });
  /** Position provisoire de l’épingle pendant qu’on la glisse. */
  private readonly dragged = signal<(Spot & { id: string }) | null>(null);
  private gesture: Gesture | null = null;
  private shownIds = '';

  protected readonly pins = computed(() => {
    const dragged = this.dragged();
    return this.points().map((point) => {
      const { x, y } = dragged?.id === point.id ? dragged : point;
      const width = (point.width ?? 0) * this.view().scale;
      const height = (point.depth ?? 0) * this.view().scale;
      const at = this.toPixels({ x, y });
      return {
        id: point.id,
        name: point.name,
        kind: placeKind(point.name),
        ...at,
        room:
          width && height
            ? { x: at.x - width / 2, y: at.y - height / 2, width, height }
            : null,
      };
    });
  });
  /** Noms masqués car ils en couvriraient un autre ; ils reviennent au survol ou en zoomant. */
  protected readonly hiddenNames = computed(() => {
    const hidden = new Set<string>();
    const taken: { left: number; right: number; top: number; bottom: number }[] = [];
    const isActive = (id: string) => Number(id === this.activeId());
    for (const { id, name, x, y } of [...this.pins()].sort(
      (a, b) => isActive(b.id) - isActive(a.id),
    )) {
      // Largeur estimée : mesurer chaque nom à l’écran coûterait plus cher pendant un glissement.
      const half = Math.min(name.length * 7.5 + 18, 160) / 2;
      const label = { left: x - half, right: x + half, top: y - 72, bottom: y - 44 };
      const overlaps = taken.some(
        (box) =>
          label.left < box.right &&
          label.right > box.left &&
          label.top < box.bottom &&
          label.bottom > box.top,
      );
      if (overlaps) hidden.add(id);
      else taken.push(label);
      taken.push({ left: x - 18, right: x + 18, top: y - 42, bottom: y });
    }
    return hidden;
  });
  protected readonly active = computed(() => this.pins().find(({ id }) => id === this.activeId()));
  protected readonly spotAt = computed(() => {
    const spot = this.spot();
    return spot && this.toPixels(spot);
  });
  protected readonly entrance = computed(() => this.toPixels({ x: 0, y: 0 }));
  /** Inutile de marquer l’entrée si un lieu s’y trouve déjà. */
  protected readonly showEntrance = computed(
    () => !this.points().some(({ x, y }) => Math.hypot(x, y) < 1),
  );
  /** Cercles de distance autour de l’entrée, à un pas « rond » (1, 2, 5, 10 m…). */
  protected readonly rings = computed(() => {
    const { scale } = this.view();
    const step = this.roundStep(85 / scale);
    return [1, 2, 3, 4, 5, 6].map((n) => ({ meters: n * step, radius: n * step * scale }));
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(([entry]) => {
        const { width, height } = entry.contentRect;
        if (!width || !height) return;
        this.size.set({ width, height });
        this.fit();
      });
      observer.observe(this.host.nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
    // Autre étage, lieu ajouté, ou lieu choisi hors du cadre : on recadre. Sinon, on garde le zoom.
    effect(() => {
      const ids = this.points()
        .map(({ id }) => id)
        .join();
      this.activeId();
      untracked(() => {
        const active = this.active();
        if (ids === this.shownIds && (!active || this.isVisible(active))) return;
        this.shownIds = ids;
        this.fit();
      });
    });
  }

  /** Montre tous les lieux et l’entrée. */
  fit(): void {
    const xs = [0];
    const ys = [0];
    for (const { x, y, width, depth } of this.points()) {
      xs.push(x - (width ?? 0) / 2, x + (width ?? 0) / 2);
      ys.push(y - (depth ?? 0) / 2, y + (depth ?? 0) / 2);
    }
    const [left, right] = [Math.min(...xs), Math.max(...xs)];
    const [bottom, top] = [Math.min(...ys), Math.max(...ys)];
    const { width, height } = this.size();
    // Marges pour les noms, les boutons et, sur une grande carte, la fiche en bas.
    const above = 110;
    const below = height > 450 ? 160 : 35;
    const scale = this.clamp(
      Math.min(
        Math.max(width - 150, 80) / Math.max(right - left, 8),
        Math.max(height - above - below, 80) / Math.max(top - bottom, 8),
      ),
    );
    this.view.set({
      x: (left + right) / 2,
      y: (top + bottom) / 2 + (above - below) / 2 / scale,
      scale,
    });
  }

  zoom(factor: number): void {
    this.view.update((view) => ({ ...view, scale: this.clamp(view.scale * factor) }));
  }

  /** Ctrl + molette, ou deux doigts sur un pavé tactile ; la molette seule fait défiler la page. */
  protected onWheel(event: WheelEvent): void {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    this.zoom(Math.exp(-event.deltaY / 300));
  }

  protected onDown(event: PointerEvent, pin?: Spot & { id: string }): void {
    if (event.button !== 0) return;
    event.stopPropagation();
    const point = pin && this.points().find(({ id }) => id === pin.id);
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    this.gesture = {
      id: point?.id ?? null,
      startX: event.clientX,
      startY: event.clientY,
      origin: point ?? this.view(),
      moved: false,
    };
  }

  protected onMove(event: PointerEvent): void {
    const gesture = this.gesture;
    if (!gesture) return;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (!gesture.moved && Math.hypot(dx, dy) < DRAG_PX) return;
    gesture.moved = true;
    const { scale } = this.view();
    const { x, y } = gesture.origin;
    if (gesture.id === null) {
      this.view.update((view) => ({ ...view, x: x - dx / scale, y: y + dy / scale }));
    } else if (this.canMove(gesture.id)) {
      this.dragged.set({ id: gesture.id, x: round(x + dx / scale), y: round(y - dy / scale) });
    }
  }

  protected onUp(event: PointerEvent): void {
    const gesture = this.gesture;
    this.gesture = null;
    const dragged = this.dragged();
    this.dragged.set(null);
    if (!gesture) return;
    if (dragged) this.moved.emit(dragged);
    else if (!gesture.moved && gesture.id === null) this.spotted.emit(this.toMeters(event));
    else if (!gesture.moved) this.selected.emit(gesture.id);
  }

  protected onCancel(): void {
    this.gesture = null;
    this.dragged.set(null);
  }

  /** Clavier : Entrée ou Espace sur une épingle (le clic de souris passe par onUp). */
  protected onKey(event: MouseEvent, id: string): void {
    if (event.detail === 0) this.selected.emit(id);
  }

  protected canMove(id: string): boolean {
    return this.movableId() === null || this.movableId() === id;
  }

  private toPixels({ x, y }: Spot): Spot {
    const { width, height } = this.size();
    const view = this.view();
    return {
      x: width / 2 + (x - view.x) * view.scale,
      y: height / 2 - (y - view.y) * view.scale,
    };
  }

  private toMeters(event: PointerEvent): Spot {
    const box = this.host.nativeElement.getBoundingClientRect();
    const { width, height } = this.size();
    const view = this.view();
    return {
      x: round(view.x + (event.clientX - box.left - width / 2) / view.scale),
      y: round(view.y - (event.clientY - box.top - height / 2) / view.scale),
    };
  }

  private isVisible({ x, y }: Spot): boolean {
    const { width, height } = this.size();
    return x >= 0 && y >= 0 && x <= width && y <= height;
  }

  private clamp(scale: number): number {
    return Math.min(Math.max(scale, MIN_SCALE), MAX_SCALE);
  }

  private roundStep(value: number): number {
    const power = 10 ** Math.floor(Math.log10(value));
    const factor = [1, 2, 5].find((candidate) => candidate * power >= value) ?? 10;
    return factor * power;
  }
}
