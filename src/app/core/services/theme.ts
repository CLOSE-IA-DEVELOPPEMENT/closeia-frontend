import { computed, effect, Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';
export type ThemePreference = ThemeMode | 'auto';

const KEY = 'spacehub.theme';
const SYSTEM_DARK_QUERY = '(prefers-color-scheme: dark)';

@Injectable({ providedIn: 'root' })
export class Theme {
  private readonly mediaQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia(SYSTEM_DARK_QUERY) : null;
  private readonly _systemDark = signal(this.mediaQuery?.matches ?? false);
  private readonly _preference = signal<ThemePreference>(this.initial());

  readonly preference = this._preference.asReadonly();
  readonly mode = computed<ThemeMode>(() => {
    const preference = this._preference();
    return preference === 'auto' ? (this._systemDark() ? 'dark' : 'light') : preference;
  });
  readonly isDark = computed(() => this.mode() === 'dark');

  constructor() {
    this.mediaQuery?.addEventListener('change', (event) => this._systemDark.set(event.matches));
    effect(() => {
      try {
        localStorage.setItem(KEY, this._preference());
      } catch {
        // The selected theme remains available for the current session.
      }
    });
  }

  toggle(): void {
    this.set(this.isDark() ? 'light' : 'dark');
  }

  set(preference: ThemePreference): void {
    this._preference.set(preference);
  }

  private initial(): ThemePreference {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'auto' || saved === 'light' || saved === 'dark') return saved;
    } catch {
      // Fall back to the operating system preference.
    }
    return 'auto';
  }
}