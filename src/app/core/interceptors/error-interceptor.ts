import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { t } from '../i18n/t';
import { Auth } from '../auth/auth';
import { logoutReasonFromErrorCode } from '../auth/logout-reason';


const PUBLIC_AUTH_URLS = ['/auth/login', '/auth/google', '/auth/logout'];

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (
        err instanceof HttpErrorResponse &&
        err.status === 401 &&
        !PUBLIC_AUTH_URLS.some((url) => req.url.includes(url))
      ) {
        auth.logout({
          reason: logoutReasonFromErrorCode((err.error as { code?: unknown } | null)?.code),
          notifyServer: false,
        });
      }

      if (err instanceof HttpErrorResponse && (err.status === 0 || err.status >= 500)) {
        const message =
          err.status === 0
            ? t('Impossible de contacter le serveur. Vérifiez votre connexion et réessayez.')
            : t('Le service rencontre un problème temporaire. Réessayez dans quelques instants.');
        const responseBody =
          typeof err.error === 'object' && err.error !== null && !Array.isArray(err.error)
            ? { ...err.error, message }
            : { message };

        return throwError(
          () =>
            new HttpErrorResponse({
              error: responseBody,
              headers: err.headers,
              status: err.status,
              statusText: err.statusText,
              url: err.url ?? undefined,
            }),
        );
      }

      return throwError(() => err);
    }),
  );
};