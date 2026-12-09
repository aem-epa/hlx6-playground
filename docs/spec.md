# hlx6-playground spec

## Purpose
An Adobe Commerce storefront on AEM Edge Delivery Services, based on the aem-boilerplate-commerce project. Content is authored in AEM and served from `*.aem.live`; this repository holds the blocks, styles and scripts that decorate it.

## Build and run
- Vanilla ES6+ JavaScript and modern CSS; no transpiling and no build step for the site itself.
- `npm ci` installs dependencies (a postinstall step copies the commerce drop-ins into `scripts/__dropins__`).
- `npx -y @adobe/aem-cli up --no-open` serves the site at http://localhost:3000.
- `scripts/aem.js` must never be modified.

## Scripts
- `install`: `npm ci`. Checks that dependencies and drop-ins install cleanly.
- `npm run lint` (ESLint + Stylelint) exists but fails today (22 ESLint and 56 Stylelint errors), so it is not a pipeline script yet. There are no unit tests or type checker.

## First tasks
- Make lint pass: fix the existing ESLint and Stylelint errors so `lint` can become a pipeline script.
