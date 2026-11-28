# Ipswich JAFFA Results Management

Angular application for administering Ipswich JAFFA Running Club results. This branch migrates the original Bower/AngularJS front end to Angular 22 while retaining its WordPress authentication and REST API workflows.

## Requirements

- Node.js 22.22.3 or newer on the Node 22 line (or a supported newer Node release)
- npm 10 or newer

## Development

```sh
npm ci
npm start
```

The development server is available at `http://localhost:4200/`.

## Build and lint

```sh
npm run build
npm run build:production
npm run lint
```

The static production site is written to `dist/angular22/browser/`.

## Features

- WordPress JWT login with a persistent session and authenticated REST requests
- Event creation, editing, merging and deletion
- Race management, including copy, inline updates and result-safe deletion
- Meeting creation and race association
- Runner management and membership status updates
- Manual and CSV result entry, runner matching, search, editing and deletion
- Runner of the Month declarations, winner updates and nomination emails

The API URLs intentionally remain the same as the legacy application: authentication uses the public WordPress endpoint, and the results API uses the existing test REST endpoint. The old `scripts/`, `views/`, `bower.json` and `bower_components/` sources are retained for migration reference but are no longer loaded by the Angular entry point.

This checkout uses a static Angular build; deployment automation is not configured in this upgrade branch.
