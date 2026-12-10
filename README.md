# HLX6 Playground

An Edge Delivery Services site with Adobe Commerce integrations, derived from
[aem-boilerplate-commerce](https://github.com/hlxsites/aem-boilerplate-commerce).
The page CMS is **Document Authoring (DA)**, with the **hlx6 / SourceBus datastore**.
It is not an AEM Sites author-instance or Universal Editor page-authoring project.

## Environments

- Current site / main preview: https://main--hlx6-playground--aem-epa.aem.page/
- Published content: https://main--hlx6-playground--aem-epa.aem.live/
- Content authoring: https://da.live/#/aem-epa/hlx6-playground
- Repository: https://github.com/aem-epa/hlx6-playground
- Feature preview: `https://{branch}--hlx6-playground--aem-epa.aem.page/`

Preview and published content are separate; an edit is not live until published.

## Content and CMS access

The organization is `aem-epa` and the site is `hlx6-playground`. English source
documents live at the site root: `index.html` serves `/`, `nav.html` serves `/nav`,
and `tea.html` serves `/tea`. There is no AEM `/content/...` prefix or `/en/` root.
Localized documents, when requested, use the same relative path under `/jp/`,
`/es/`, or `/fr/`; do not assume those folders already exist.

For automated CMS work, use the `aemmcp` server configured in
`.factory/project/project.yaml`. Discover the Document Authoring APIs with
`lookup-api-spec`, then run the `choose-document-authoring-backend` recipe for
`aem-epa` / `hlx6-playground` on `https://admin.hlx.page`. Use the returned backend
and `aemUrl` for subsequent operations; this site resolves to `sourcebus` at
`https://api.aem.live`, not the legacy `https://admin.da.live` datastore.

SourceBus reads use `/aem-epa/sites/hlx6-playground/source/index.html` for a document
and `/aem-epa/sites/hlx6-playground/source/` for the root listing (the trailing
slash matters). Read the current source and ETag before an approved edit, and
read it back afterward. Previewing is separate from publishing; agents must
never publish content live without explicit approval.

The page datastore is managed by the Edge Delivery site configuration, not a
Git-authored AEM mount. `fstab.yaml` retains only the product folder mapping;
no external content mount is needed for hlx6 / SourceBus. The old AEM-only
`paths.json` mappings have been removed.

## Local development

```sh
npm ci
npm start -- --no-open --url https://main--hlx6-playground--aem-epa.aem.page/
```

Open http://localhost:3000. The development server combines local code with
previewed site content; it does not edit CMS source documents. Use another port
with `--port 3001 --no-stop-other` if port 3000 is already in use.

The site uses vanilla JavaScript and CSS without a frontend build. Installation
copies Commerce drop-ins into `scripts/__dropins__`. Run `npm run lint` for
ESLint and Stylelint; existing lint debt is described in [docs/spec.md](docs/spec.md).

## Retained demo integrations

Universal Editor models (`models/`, `ue/`, `component-*.json`), AEM Content
Fragment integrations (`config.json`'s `public.default.aem` and the related
blocks), and site-provisioning templates (`default-config.json`,
`default-site.json`, `demo-sidekick.json`, `tools/site-creator/`) are inherited
demo functionality. Their AEM hosts, JCR paths, and template content-source
types do not identify this site's page CMS. They are not DA endpoints and
should not be used to discover or edit the site's pages.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md). Code changes are
synced by AEM Code Sync. Include a feature-preview URL demonstrating the change
in every pull request; a human reviews, merges, and approves live publication.


