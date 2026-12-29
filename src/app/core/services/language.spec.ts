import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { provideI18n } from '../i18n/provide-i18n';
import { Language } from './language';

describe('Language', () => {
  let language: Language;
  const translate = (key: string, params?: Record<string, unknown>) =>
    TestBed.inject(TranslocoService).translate(key, params);

  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
    });
    TestBed.configureTestingModule({ providers: [provideI18n()] });
    language = TestBed.inject(Language);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('uses the French text itself, with its values', async () => {
    await language.restore();
    expect(language.current()).toBe('fr');
    expect(translate('Page {page} sur {total}', { page: 2, total: 5 })).toBe('Page 2 sur 5');
  });

  it('falls back to French when a translation is missing', async () => {
    await language.set('en');
    expect(translate('Suivant')).toBe('Next');
    expect(translate('Texte jamais traduit {n}', { n: 3 })).toBe('Texte jamais traduit 3');
  });

  it('remembers the choice and updates the document language', async () => {
    await language.set('en');
    expect(document.documentElement.lang).toBe('en');
    await language.set('fr');
    await TestBed.inject(Language).restore();
    expect(language.current()).toBe('fr');

    localStorage.setItem('spacehub.language', 'en');
    await language.restore();
    expect(language.current()).toBe('en');
  });

  it('keeps the current language when the file cannot be loaded', async () => {
    await language.restore();
    vi.spyOn(TestBed.inject(TranslocoService), 'load').mockImplementation(() => {
      throw new Error('offline');
    });
    await language.set('en');
    expect(language.current()).toBe('fr');
    expect(localStorage.getItem('spacehub.language')).toBeNull();
  });
});
