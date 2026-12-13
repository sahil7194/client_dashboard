export type AppEnvName = 'local' | 'stg' | 'prod';

export interface AppEnvironment {
  /** Environment name, useful for logging and feature gating. */
  name: AppEnvName;
  /** True only for the production build. */
  production: boolean;
  /** Base URL of the BGV API, including `/api`, without a trailing slash. */
  apiBaseUrl: string;
  /**
   * Serve the candidate-invite endpoints from in-memory stub data instead of the API.
   * The backend has no candidate-invite endpoints yet; turn this off once it does.
   */
  useStubApi: boolean;
  /** Enables verbose console logging. */
  enableDebugLogs: boolean;
}
