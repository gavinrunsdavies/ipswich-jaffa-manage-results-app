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

## Build, test and lint

```sh
npm run build
npm run build:production
npm test
npm run lint
```

The static production site is written to `dist/angular22/browser/`.

## Features

- WordPress JWT login with a persistent session and authenticated REST requests
- Event creation, editing, merging and deletion
- Race management, including copy, inline updates and result-safe deletion
- Meeting creation, race association, report generation and featured-image management
- Runner management and membership status updates
- Manual and CSV result entry, runner matching, search, editing and deletion
- Runner of the Month declarations, winner updates and nomination emails

Authentication and results API requests use the production WordPress site.

## Deployment

GitHub Actions deploys the static production build over FTP:

- Pushes to `feature/**` deploy to the test site.
- Pushes to `master` deploy to the live site.
- Both workflows can also be started manually from the Actions tab.

Each GitHub environment (`Test JAFFA` and `Live JAFFA`) must define the
`FtpServerPassword` secret. The workflows install from `package-lock.json`,
run tests and lint, build the production app, and then upload `dist/angular22/browser/`.
The build base href matches the WordPress plugin directory used by each site.
