# GitHub Pages

## Scope

This target can publish a static, read-only snapshot of the public site. It cannot run the current Node.js server or safely provide administrator login, article editing, user accounts, contributor ownership, or submissions.

For the complete planned feature set, use the Cloudflare or Docker deployment instead. A GitHub Pages frontend connected to a separate API is possible, but requires a deliberate cross-origin session and API design and is not included in this scaffold.

## Planned contents

The eventual build output for this target belongs in this directory and must contain only public assets and generated public content. Never copy `.env`, credentials, private drafts, session data, or administrator-only files into a Pages artifact.

This directory is an architecture scaffold; no GitHub Pages workflow or deployable site has been added.
