import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const publicAuthPaths = ['/auth/login', '/auth/register', '/auth/refresh'];

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const token = auth.getAccessToken();
  const isPublicAuthRequest = publicAuthPaths.some((path) => request.url.includes(path));
  const authenticatedRequest = token && !isPublicAuthRequest
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      const isUnauthorized = error instanceof HttpErrorResponse && error.status === 401;
      const alreadyRetried = request.headers.has('X-RentMaster-Retry');

      if (!isUnauthorized || isPublicAuthRequest || alreadyRetried || !auth.session()) {
        return throwError(() => error);
      }

      return auth.refreshSession().pipe(
        switchMap((session) => next(request.clone({
          setHeaders: {
            Authorization: `Bearer ${session.accessToken}`,
            'X-RentMaster-Retry': 'true'
          }
        })))
      );
    })
  );
};
