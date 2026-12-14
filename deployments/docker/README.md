# Docker on a VPS or cloud server

## Why this target

This package runs the public frontend and Node API as separate containers. The frontend is exposed on port `3000`; backend port `3001` is bound to the host loopback address and is not public. The current backend stores data in JSON files, so run one backend replica and keep the persistent volume backed up.

## Planned components

- Frontend reverse-proxy container and a private Node.js backend container.
- Persistent volume for `data/site-content.json` and community records.
- HTTPS termination at the host's reverse proxy.
- Regular off-site backups of the persistent data volume.
- Environment secrets supplied by the host, never committed to the repository.
- External media URLs for the requested paste-link workflow; object storage can be added if direct uploads are introduced.

## Start

1. Copy the root `.env.example` to `.env` and set the administrator credentials for this deployment. Keep the existing credentials unchanged if that is your intent; do not commit `.env`.
2. From the repository root, build and start both containers:

   ```sh
   docker compose -f deployments/docker/compose.yaml up -d --build
   ```

3. Open `http://localhost:3000`. The API is reachable from the host only at `http://127.0.0.1:3001`.
4. Stop the package with `docker compose -f deployments/docker/compose.yaml down`. The named data volume is preserved.

The backend JSON store is for a small, single-instance deployment. Before enabling high-volume public registration or running multiple backend replicas, migrate shared records to PostgreSQL and use transactional updates.
