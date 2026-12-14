# Cloudflare Workers + D1

## Why this target

Cloudflare Workers serve the public site and API. D1 provides durable relational storage for accounts, articles, navigation links, recommendations, friends, ownership, and popularity. This is the recommended managed target for the dynamic features.

## Planned components

- Workers with static assets for the site and API routes.
- D1 tables for users, sessions, posts, recommendations, friends, and moderation state.
- Server-validated account ownership for edit permissions.
- Markdown source stored as text; escaped rendering and strict URL allowlists at display time.
- External media URLs for the requested paste-link workflow. Add R2 only if direct uploads are introduced.
- Rate limiting for public account creation and submissions. Add Cloudflare Turnstile before opening registration broadly.

## Setup

1. Install this deployment's tooling: `npm install` in this directory.
2. Create a D1 database with `npx wrangler d1 create u-ysy-content`, then replace `REPLACE_WITH_D1_DATABASE_ID` in `wrangler.jsonc` with the returned ID.
3. Copy `.dev.vars.example` to `.dev.vars` for local testing. For this site, keep the current administrator username, password, and login path unchanged; enter the existing values into the local vars file and Cloudflare secrets without printing them or committing `.dev.vars`.
4. Initialize local data with `npm run db:migrate:local`, then run `npm run dev`.
5. Before publishing, apply migrations with `npm run db:migrate:remote`. Set production credentials with `npx wrangler secret put ADMIN_USERNAME` and `npx wrangler secret put ADMIN_PASSWORD`, then deploy with `npm run deploy`.

The public pages and scripts are served from the repository's shared `public/` source directory; the Worker, schema, and deployment settings remain isolated in this target folder. Cloudflare serves the frontend and API on one HTTPS origin, so the local `3000/3001` split is not exposed or needed.

## Migration notes

The current Node.js app uses a JSON file for local development. The Cloudflare Worker uses D1 and is a separate runtime implementation. Keep all secrets in Cloudflare environment secrets, not in source control.
