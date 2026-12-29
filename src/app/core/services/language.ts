import { computed, Injectable, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

export type LangCode = 'fr' | 'en';

interface LanguageOption {
  code: LangCode;
  label: string;
  short: string;
}

const LANGUAGE_KEY = 'spacehub.language';

@Injectable({ providedIn: 'root' })
export class Language {
  readonly options: readonly LanguageOption[] = [
    { code: 'fr', label: 'Français', short: 'FR' },
    { code: 'en', label: 'English', short: 'EN' },
  ];

  private readonly _current = signal<LangCode>('fr');
  readonly current = this._current.asReadonly();
  readonly currentOption = computed(() =>
    this.options.find((option) => option.code === this.current())!,
  );
  readonly other = computed(() => this.options.find((option) => option.code !== this.current())!);

  constructor(private readonly transloco: TranslocoService) {}

  /** Réactive la langue enregistrée au démarrage. */
  restore(): Promise<void> {
    return this.activate(this.readSavedLanguage());
  }

  async set(code: LangCode): Promise<void> {
    await this.activate(code);
    if (this.current() !== code) return;
    try {
      localStorage.setItem(LANGUAGE_KEY, code);
    } catch {
      // The selected language remains active for the current session.
    }
  }

  /** Attend les traductions avant de changer, pour ne pas afficher un mélange de langues. */
  private async activate(code: LangCode): Promise<void> {
    try {
      await firstValueFrom(this.transloco.load(code));
    } catch {
      return; // Fichier inaccessible : la langue actuelle reste affichée.
    }
    this.transloco.setActiveLang(code);
    this._current.set(code);
    document.documentElement.lang = code;
  }

  private readSavedLanguage(): LangCode {
    try {
      return localStorage.getItem(LANGUAGE_KEY) === 'en' ? 'en' : 'fr';
    } catch {
      return 'fr';
    }
  }
}
