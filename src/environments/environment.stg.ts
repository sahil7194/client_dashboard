import { AppEnvironment } from './environment.model';

// Staging (stg) environment: used by `npm run build:stg`.
export const environment: AppEnvironment = {
  name: 'stg',
  production: false,
  apiBaseUrl: 'https://stg-api.example.com/api',
  // Demo mode: sample data in the browser until the candidate-invite API exists.
  // Set to false to call apiBaseUrl.
  useStubApi: true,
  enableDebugLogs: false,
};
