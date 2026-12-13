import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideIcons } from '@ng-icons/core';

import { environment } from '../environments/environment';
import { APP_ENV } from '../environments/app-env.token';
import { routes } from './app.routes';
import { APP_ICONS } from './core/icons';
import { provideInviteApi } from './core/invite/invite-api';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    // XHR backend (not withFetch): fetch can't report upload progress.
    provideHttpClient(),
    provideIcons(APP_ICONS),
    { provide: APP_ENV, useValue: environment },
    provideInviteApi(),
  ],
};
