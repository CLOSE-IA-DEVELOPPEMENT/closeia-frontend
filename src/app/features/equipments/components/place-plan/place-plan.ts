import { Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

export interface PlanPoint {
  id: string;
  name: string;
  x: number;
  y: number;
}

/** Plan vu du dessus, nord en haut : chaque lieu à sa distance de l’entrée. */
@Component({
  imports: [TranslocoPipe],
  selector: 'app-place-plan',
  styleUrl: './place-plan.css',
  templateUrl: './place-plan.html',
})
export class PlacePlan {
  readonly points = input.required<readonly PlanPoint[]>();
  /** Lieu mis en avant. */
  readonly activeId = input<string | null>(null);

  /** Cadre du dessin, en mètres : tous les lieux et l’entrée, avec une marge. */
  protected readonly frame = computed(() => {
    const xs = [0, ...this.points().map(({ x }) => x)];
    const ys = [0, ...this.points().map(({ y }) => -y)];
    const [left, right, top, bottom] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
    ];
    const size = Math.max(right - left, bottom - top, 10) * 1.45;
    return {
      size,
      left: (left + right) / 2 - size / 2,
      top: (top + bottom) / 2 - size / 2,
      // Un carreau « rond » (1, 2, 5, 10…) pour pouvoir lire les distances.
      cell: this.roundCell(size / 7),
    };
  });
  protected readonly viewBox = computed(() => {
    const { left, top, size } = this.frame();
    return `${left} ${top} ${size} ${size}`;
  });
  protected readonly lines = computed(() => {
    const { left, top, size, cell } = this.frame();
    const between = (start: number) => {
      const values: number[] = [];
      for (let n = Math.ceil(start / cell); n * cell <= start + size; n++) values.push(n * cell);
      return values;
    };
    return { vertical: between(left), horizontal: between(top) };
  });

  protected shortName(name: string): string {
    return name.length > 18 ? `${name.slice(0, 17)}…` : name;
  }

  private roundCell(value: number): number {
    const power = 10 ** Math.floor(Math.log10(value));
    const factor = [1, 2, 5].find((candidate) => candidate * power >= value) ?? 10;
    return factor * power;
  }
}
