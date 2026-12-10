import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { catchError, firstValueFrom, of, throwError } from 'rxjs';
import { Auth } from '../auth/auth';
import { errorInterceptor } from './error-interceptor';

describe('errorInterceptor', () => {
  const interceptor: HttpInterceptorFn = (req, next) =>
    TestBed.runInInjectionContext(() => errorInterceptor(req, next));

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: Auth, useValue: { logout: vi.fn() } }],
    });
  });

  it('should be created', () => {
    expect(interceptor).toBeTruthy();
  });

  it('replaces internal server errors with a clear message', async () => {
    const original = new HttpErrorResponse({
      status: 500,
      statusText: 'Internal Server Error',
      error: { message: 'Erreur interne du serveur.' },
    });

    const result = await capture(original);

    expect(result.status).toBe(500);
    expect(result.error.message).toBe(
      'Le service rencontre un problème temporaire. Réessayez dans quelques instants.',
    );
  });

  it('shows a readable message when the server cannot be reached', async () => {
    const original = new HttpErrorResponse({ status: 0, error: new ProgressEvent('error') });

    const result = await capture(original);

    expect(result.error.message).toBe(
      'Impossible de contacter le serveur. Vérifiez votre connexion et réessayez.',
    );
  });

  it('preserves useful validation messages from the API', async () => {
    const original = new HttpErrorResponse({
      status: 400,
      error: { message: 'Le nom du groupe est obligatoire.' },
    });

    const result = await capture(original);

    expect(result.error.message).toBe('Le nom du groupe est obligatoire.');
  });

  async function capture(error: HttpErrorResponse): Promise<HttpErrorResponse> {
    const result = await firstValueFrom(
      interceptor(new HttpRequest('GET', '/api/groups'), () => throwError(() => error)).pipe(
        catchError((caught: unknown) => of(caught)),
      ),
    );
    if (!(result instanceof HttpErrorResponse)) {
      throw new Error('Expected the interceptor to return an HTTP error.');
    }
    return result;
  }
});
