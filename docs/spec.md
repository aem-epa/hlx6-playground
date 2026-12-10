# hlx6-playground spec

## Purpose
An Edge Delivery Services site with Adobe Commerce integrations, based on aem-boilerplate-commerce. The page CMS is **Document Authoring (DA)** and its datastore is **hlx6 / SourceBus**, not an AEM author instance. This repository holds the blocks, styles and scripts that decorate CMS content.

## Site and content
- Current site / preview: https://main--hlx6-playground--aem-epa.aem.page/
- Published content: https://main--hlx6-playground--aem-epa.aem.live/
- Authoring: https://da.live/#/aem-epa/hlx6-playground
- Organization: `aem-epa`; site: `hlx6-playground`.
- English source documents live at the site root (`index.html`, `nav.html`, `tea.html`), with no AEM `/content/` prefix or `/en/` root. Requested translations use matching relative paths under `/jp/`, `/es/`, and `/fr/`.
- In the site-editing pipeline the composer writes the English master copy at the site root, and the translators write the locale copies from it. The pipeline ends with a preview instance of the run's workspace and a manual approval by a maintainer; there is no acceptance step.
- Use `aemmcp` API discovery and the `choose-document-authoring-backend` recipe before CMS operations. The detected backend is `sourcebus` and API origin is `https://api.aem.live`; use the returned origin rather than assuming legacy DA storage.
- SourceBus reads use `/aem-epa/sites/hlx6-playground/source/{path}`. Folder listings end in `/`.
- Read source and ETag before approved writes and verify them by reading back. Content agents preview only and never publish live.
- The page datastore is managed in the Edge Delivery site configuration. `fstab.yaml` retains only the product folder mapping; hlx6 / SourceBus needs no external content mount. The AEM-only `paths.json` was removed. Retained UE models, Content Fragment endpoints, and provisioning templates are demo integrations, not page CMS configuration (see README).

## Build and run
- Vanilla ES6+ JavaScript and modern CSS; no transpiling and no build step for the site itself.
- `npm ci` installs dependencies (a postinstall step copies the commerce drop-ins into `scripts/__dropins__`).
- `npm start -- --no-open --url https://main--hlx6-playground--aem-epa.aem.page/` serves local code with previewed content at http://localhost:3000. If occupied, add `--port 3001 --no-stop-other`.
- `scripts/aem.js` must never be modified.

## Scripts
- `install`: `npm ci`. Checks that dependencies and drop-ins install cleanly.
- `preview`: only starts `aem up` (`npx -y @adobe/aem-cli@16.22.36 up`, pinned as in `package-lock.json`) on 0.0.0.0:3000, proxying the main preview. The site-editing `preview` step runs it; it runs no install and no tests.
- `npm run lint` runs ESLint and Stylelint and is required by GitHub Actions. Existing lint errors remain; run `npm run lint:js` and `npm run lint:css` separately to see both reports. It is not a Factory pipeline script yet. There are no unit tests or type checker.

## First tasks
- Make lint pass: fix the existing ESLint and Stylelint errors so `lint` can become a pipeline script.
