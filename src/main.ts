import { bootstrapApplication } from '@angular/platform-browser';
import { DialogModule } from '@angular/cdk/dialog';
import { importProvidersFrom } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { authorizationInterceptor } from './app/services/authorization.interceptor';

bootstrapApplication(AppComponent, {
  providers: [
    importProvidersFrom(DialogModule),
    provideHttpClient(withInterceptors([authorizationInterceptor])),
    provideRouter(routes)
  ]
}).catch((error: unknown) => {
  console.error('Unable to start the results management app.', error);
});
