# Docker on a VPS or cloud server

## Why this target

Container hosting supports the current Node.js server and can run the complete planned application with a persistent database. Use PostgreSQL when multiple contributors and concurrent edits are enabled; mount persistent storage and configure backups.

## Planned components

- Node.js application container behind an HTTPS reverse proxy.
- PostgreSQL for accounts, sessions, articles, submissions, ownership, and popularity.
- Persistent database volume and regular off-site backups.
- Environment secrets supplied by the host, never committed to the repository.
- External media URLs for the requested paste-link workflow; object storage can be added if direct uploads are introduced.

## Migration notes

The current JSON-file store is suitable only for a small single-instance deployment. It is not a safe concurrent multi-user database. Move shared content and owner permissions into database transactions before enabling public submissions or multiple application instances.

This directory is an architecture scaffold; it does not yet contain a Dockerfile, compose file, or database migrations.
