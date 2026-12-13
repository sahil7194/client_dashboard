// Default environment (local).
// Replaced at build time via `fileReplacements` in angular.json.
export const environment = {
  production: false,
  envName: 'local',
  /** Serve stub data from the browser instead of calling the API (see core/demo). */
  demo: true,
  apiBaseUrl: 'http://localhost:8080/api',
};
