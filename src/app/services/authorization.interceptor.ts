import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';
import { API_BASE_URL, WORDPRESS_MEDIA_API_URL } from './api.service';

export const authorizationInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const isApiRequest = request.url.startsWith(API_BASE_URL);
  const isMediaUpload = request.method === 'POST' && request.url === WORDPRESS_MEDIA_API_URL;
  const token = isApiRequest || isMediaUpload ? auth.token : null;
  const authorizedRequest = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;
  return next(authorizedRequest).pipe(catchError(error => {
    if ((isApiRequest || isMediaUpload) && error instanceof HttpErrorResponse && error.status === 401) {
      const returnUrl = router.url;
      auth.logout();
      void router.navigate(['/login'], { queryParams: { returnUrl } });
    }
    return throwError(() => error);
  }));
};
