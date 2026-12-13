import { AppEnvironment } from './environment.model';

// Production (prod) environment: used by `npm run build:prod`.
export const environment: AppEnvironment = {
  name: 'prod',
  production: true,
  apiBaseUrl: 'https://bgvbackend-production.up.railway.app/api',
  // Demo mode: sample data in the browser until the candidate-invite API exists.
  // Set to false to call apiBaseUrl.
  useStubApi: true,
  enableDebugLogs: false,
};
