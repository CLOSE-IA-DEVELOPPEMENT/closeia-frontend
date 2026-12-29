import { EnvironmentProviders, Provider, inject, provideAppInitializer } from '@angular/core';
import { TRANSLOCO_MISSING_HANDLER, provideTransloco } from '@jsverse/transloco';
import { environment } from '../../../environments/environment';
import { Language } from '../services/language';
import { AppTranslocoLoader, FrenchTextHandler } from './transloco-loader';

/** Configuration des langues, partagée par l'application et les tests. */
export function provideI18n(): (Provider | EnvironmentProviders)[] {
  return [
    provideTransloco({
      config: {
        availableLangs: ['fr', 'en'],
        defaultLang: 'fr',
        fallbackLang: 'fr',
        reRenderOnLangChange: true,
        prodMode: environment.production,
        interpolation: ['{', '}'],
      },
      loader: AppTranslocoLoader,
    }),
    { provide: TRANSLOCO_MISSING_HANDLER, useClass: FrenchTextHandler },
    // Charge la langue enregistrée avant le premier affichage, y compris sur la page de connexion.
    provideAppInitializer(() => inject(Language).restore()),
  ];
}
