# Deployment targets

The planned improvements need a persistent backend: administrator editing, public contributions with per-user ownership, article publishing, moderation, and popularity sorting cannot be provided by a static host alone.

| Target | Fit for the planned features | Storage | Recommendation |
|---|---|---|---|
| GitHub Pages | Public, read-only static export only. It cannot safely run the admin API, account sessions, or user submissions. | Generated files committed or published by Actions | Optional preview/mirror; not a complete deployment |
| Cloudflare Pages + Workers | Full application after porting the Node server to the Workers runtime | D1 for accounts, articles, links, ownership, and popularity; R2 only if direct media uploads are added | Recommended managed deployment |
| Docker on a VPS/cloud server | Full application using the existing Node.js server, with a database-backed upgrade for multi-user content | PostgreSQL for growth; a persistent volume for database and backups | Recommended self-hosted alternative |

## Feature implications

- The mobile admin sidebar, single sidebar logout button, and separate public pages are frontend changes and work with either full-stack target.
- Store Markdown source in the database; render it with a restricted Markdown renderer and sanitize generated HTML. Treat image, audio, and video links as external URLs. The requested paste-link workflow does not require file storage.
- Contributor ownership requires authenticated user accounts and a server-enforced owner ID. A browser-only identity is not sufficient. Public submissions also need an explicit publish/moderation policy and abuse controls.
- Latest/popular lists require article records and view or ranking data; they should not be maintained as one shared JSON document.
- GitHub Pages cannot meet the account, ownership, moderation, or editing requirements without a separate API service. Pairing it with a Worker is possible, but adds cross-origin authentication and deployment complexity.

`deployments/cloudflare` contains an independent Workers entry point, D1 schema, and Wrangler setup for the dynamic application. `deployments/github-pages` documents a read-only static mirror only. `deployments/docker` documents the self-hosted Node/PostgreSQL direction but is not yet a container build. The root Node.js app remains the local development version.
