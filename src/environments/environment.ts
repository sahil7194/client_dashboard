import { AppEnvironment } from './environment.model';

// Local environment: used by `npm start` and `npm run build:local`. Replaced at build time for other environments.
export const environment: AppEnvironment = {
  name: 'local',
  production: false,
  apiBaseUrl: 'http://localhost:8080/api',
  useStubApi: true,
  enableDebugLogs: true,
};
