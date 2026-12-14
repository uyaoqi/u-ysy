# GitHub Pages：静态预览

## Scope

This target can publish a static, read-only preview of the public site. It cannot run the current Node.js server or safely provide administrator login, article editing, user accounts, contributor ownership, or submissions.

For the complete planned feature set, use the Cloudflare or Docker deployment instead. A GitHub Pages frontend connected to a separate API is possible, but requires a deliberate cross-origin session and API design and is not included in this scaffold.

## Planned contents

The eventual build output for this target belongs in this directory and must contain only public assets and generated public content. Never copy `.env`, credentials, private drafts, session data, or administrator-only files into a Pages artifact.

Do not upload `.env`, JSON user data, unpublished articles, session data, or administrator-only HTML to a public Pages artifact. To publish a static preview, create a separate public-only export here and configure Pages to use it. The complete website should use the Cloudflare or Docker deployment instead.

This directory is intentionally not an automatic production deploy: GitHub Pages has no API runtime or durable private storage, so a deploy button would give a misleading impression that the dynamic features work there.
