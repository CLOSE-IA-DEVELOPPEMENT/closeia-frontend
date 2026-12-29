import { Injectable } from '@angular/core';
import type {
  TranslocoLoader,
  TranslocoMissingHandler,
  TranslocoMissingHandlerData,
  Translation,
} from '@jsverse/transloco';

/** Un fichier par langue, téléchargé seulement si cette langue est choisie. */
const LOADERS: Record<string, () => Promise<Translation>> = {
  en: () => import('../../../i18n/en.json').then((module) => module.default),
};

@Injectable({ providedIn: 'root' })
export class AppTranslocoLoader implements TranslocoLoader {
  /** Le français n'a pas de fichier : les textes des pages servent de clés. */
  getTranslation(lang: string): Promise<Translation> {
    return LOADERS[lang]?.() ?? Promise.resolve({});
  }
}

/** Sans traduction, affiche le texte français avec ses valeurs : « Page {page} » → « Page 2 ». */
@Injectable()
export class FrenchTextHandler implements TranslocoMissingHandler {
  handle(
    key: string,
    _data: TranslocoMissingHandlerData,
    params?: Record<string, unknown>,
  ): string {
    return key.replace(/\{\s*(\w+)\s*\}/g, (match, name: string) =>
      String(params?.[name] ?? match),
    );
  }
}
