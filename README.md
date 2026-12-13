# InviteForm

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.2.7.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Environments

Each environment has its own config file in `src/environments/`. The build swaps `environment.ts` for the matching file via `fileReplacements` in `angular.json`.

| Mode  | Config file              | Serve                | Build                 | Output                  |
| ----- | ------------------------ | -------------------- | --------------------- | ----------------------- |
| local | `environment.ts`         | `npm start`          | `npm run build:local` | `dist/invite_form/local` |
| stg   | `environment.stg.ts`     | `npm run start:stg`  | `npm run build:stg`   | `dist/invite_form/stg`   |
| prod  | `environment.prod.ts`    | `npm run start:prod` | `npm run build:prod`  | `dist/invite_form/prod`  |

`npm run build:all` builds all three one after another. `npm run watch` rebuilds local on every change.

## Deploying (Railway)

Railway's builder (Railpack) runs `npm run build`, finds the output through `outputPath` in `angular.json` (`dist/invite_form`), and serves `dist/invite_form/browser` as a static site with Caddy, sending unknown paths to `index.html`. It does **not** run `npm start`; that is the dev server.

- `npm run build` builds prod into `dist/invite_form`. Set the variable `BUILD_ENV=stg` on a Railway service to build stg instead.
- Keep `outputPath` in the build's main `options`. If it is missing, Railpack can't find the site and falls back to `npm start`, which runs `ng serve` in production.
- The `build:local`, `build:stg` and `build:prod` scripts write to their own folders for local use only.

Read the config in code with `inject(APP_ENV)` (from `src/environments/app-env.token.ts`), or import `environment` from `src/environments/environment`. To add a setting, add it to `AppEnvironment` in `environment.model.ts`; TypeScript then flags every environment file that is missing it.

Do not put secrets in these files: they are bundled into the browser JavaScript.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
