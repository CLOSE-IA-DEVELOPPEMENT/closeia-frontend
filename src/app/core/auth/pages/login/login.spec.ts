import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideI18n } from '../../../i18n/provide-i18n';
import { Language } from '../../../services/language';
import { Login } from './login';

describe('Login', () => {
  let component: Login;
  let fixture: ComponentFixture<Login>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideI18n()],
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('switches the page to English and back without reloading', async () => {
    const page = fixture.nativeElement as HTMLElement;
    const language = TestBed.inject(Language);
    expect(page.textContent).toContain('Se connecter avec Google');

    await language.set('en');
    await fixture.whenStable();
    expect(page.textContent).toContain('Sign in with Google');
    expect(page.textContent).not.toContain('Se connecter');

    await language.set('fr');
    await fixture.whenStable();
    expect(page.textContent).toContain('Se connecter avec Google');
  });

  it('keeps password sign-in collapsed until requested', () => {
    const page = fixture.nativeElement as HTMLElement;
    const toggle = page.querySelector<HTMLButtonElement>('button[aria-controls="password-login"]');

    expect(page.querySelector('#password-login form')).toBeNull();
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');

    toggle?.click();
    fixture.detectChanges();

    expect(page.querySelector('#password-login form')).not.toBeNull();
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
  });
});
