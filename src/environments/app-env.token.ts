import { InjectionToken } from '@angular/core';
import { AppEnvironment } from './environment.model';

/** Inject with `inject(APP_ENV)` to read the active environment config. */
export const APP_ENV = new InjectionToken<AppEnvironment>('APP_ENV');
