# docker-hub

## About

docker-hub is a simplified version of Docker Hub: a web application for storing and sharing Docker images. Users create public or private repositories and push and pull images with the standard `docker` CLI through the platform's own container registry. Anyone can search public repositories, and administrators manage official repositories, publisher badges and system logs.

## Getting started

### Requirements

- Node.js 24
- pnpm 11
- Docker with Docker Compose

### Run the app

Install dependencies, create the API environment file, start the database and Redis, then start the web app and the API in development mode:

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm services:up
pnpm dev
```

The API applies database migrations on startup, so an empty database gets all tables on the first run. On the first run it also creates the superadmin `superadmin` and writes its password to `apps/api/secrets/superadmin-password.txt`.

| App     | URL                       |
| ------- | ------------------------- |
| Web app | http://localhost:5173     |
| API     | http://localhost:3000/api |

### Development services

`pnpm services:up` starts the services from [docker-compose.dev.yml](docker-compose.dev.yml) and waits until they are healthy. `pnpm services:down` stops them.

| Service         | Port | Description                                                 |
| --------------- | ---- | ----------------------------------------------------------- |
| `postgres`      | 5432 | Development database `docker_hub`, data is kept in a volume |
| `postgres-test` | 5433 | Test database `docker_hub_test`, empty after every restart  |
| `redis`         | 6379 | Redis                                                       |

The ports are bound to localhost only. If a port is already taken on your machine, copy `.env.example` to `.env` in the project root and change `POSTGRES_PORT`, `POSTGRES_TEST_PORT` or `REDIS_PORT`. If you change `POSTGRES_PORT`, use the same port in `DATABASE_URL` in `apps/api/.env`.

### Tests and linting

The API tests need the test database, so run `pnpm services:up` before `pnpm test`. They connect to `postgres://docker_hub:docker_hub@localhost:5433/docker_hub_test` unless `TEST_DATABASE_URL` is set.

| Command             | Description                        |
| ------------------- | ---------------------------------- |
| `pnpm test`         | Run all tests                      |
| `pnpm lint`         | Check the code with ESLint         |
| `pnpm format:check` | Check the formatting with Prettier |

## Run with Docker

The whole system runs from [docker-compose.yml](docker-compose.yml). This needs only Docker with Docker Compose and OpenSSL, not Node.js or pnpm. Create the keys for registry tokens once, then start the system:

```bash
bash infra/scripts/generate-registry-keys.sh
docker compose up -d --build --wait
```

The app is then available at http://localhost. Run `docker compose up -d --build --wait` again after changing the code to rebuild the images. `docker compose down` stops the system and keeps the data. On Windows, run the scripts from Git Bash, because `bash` in PowerShell starts WSL. The password of the superadmin `superadmin` is shown by `docker compose exec api cat /app/secrets/superadmin-password.txt`.

### Containers

| Service    | Reachable from      | Description                                                           |
| ---------- | ------------------- | --------------------------------------------------------------------- |
| `web`      | Host, port 80       | nginx that serves the React app and proxies `/api` and `/v2` requests |
| `api`      | Docker network only | NestJS API                                                            |
| `registry` | Docker network only | Docker registry 2.8, images are kept in a volume                      |
| `postgres` | Docker network only | PostgreSQL 18, data is kept in a volume                               |
| `redis`    | Docker network only | Redis 8 with append-only persistence, data is kept in a volume        |

nginx is the only entry point. Requests to `/api/` go to the API, requests to `/v2/` go to the registry, and every other path returns the React app, so refreshing any page works. The API starts after PostgreSQL and Redis are healthy and applies the migrations on startup, and nginx starts after the API and the registry are healthy.

The images are built from [apps/api/Dockerfile](apps/api/Dockerfile) and [apps/web/Dockerfile](apps/web/Dockerfile). The nginx configuration is in [infra/nginx/default.conf](infra/nginx/default.conf), and the registry configuration is in [infra/registry/config.yml](infra/registry/config.yml).

The registry accepts only tokens signed by the API and sends Docker clients to `<PUBLIC_URL>/api/registry/token` to get one. The key script creates `certs/registry-token.key`, which the API signs tokens with, and `certs/registry-token.crt`, which the registry checks them with. The keys are not committed. To replace them, run the script with `--force` and restart the registry and the API. If the system was started before the keys existed, the registry keeps restarting: run the key script, then `docker compose up -d --force-recreate --wait`.

### Configuration

The defaults work without any configuration. To change them, copy `.env.example` to `.env` in the project root and edit the values:

| Variable            | Default            | Description                                                                   |
| ------------------- | ------------------ | ----------------------------------------------------------------------------- |
| `POSTGRES_USER`     | `docker_hub`       | Database user                                                                 |
| `POSTGRES_PASSWORD` | `docker_hub`       | Database password                                                             |
| `POSTGRES_DB`       | `docker_hub`       | Database name                                                                 |
| `APP_VERSION`       | `dev`              | Version reported by `/api/health`                                             |
| `HTTP_PORT`         | `80`               | Host port of nginx                                                            |
| `PUBLIC_URL`        | `http://localhost` | Address of the app for Docker clients, with the port if `HTTP_PORT` is not 80 |

The API connection string is built from the `POSTGRES_*` values, so the password must not contain characters that are reserved in URLs, such as `@`, `:`, `/`, `?` or `#`. PostgreSQL reads these values only when it creates the database volume, so to change them later, delete the volume with `docker compose down -v` first.

### Data

PostgreSQL, Redis and the registry keep their data in the `docker-hub_postgres-data`, `docker-hub_redis-data` and `docker-hub_registry-data` volumes, so it survives container restarts and `docker compose down`. `docker compose down -v` deletes the volumes together with all data. The Docker system and the development services use separate volumes and ports, so they can run at the same time.

### Smoke test

With the system running, check it end to end:

```bash
bash infra/scripts/smoke-test.sh
```

The script checks that the app and a deep route are served, that `/api` reaches the API and `/v2/` the registry, that only nginx publishes a port, and that data in PostgreSQL, Redis and the registry survives a restart. It restarts the containers, so the app is unavailable for a few seconds. Set `BASE_URL` and `PUBLIC_URL` to test a different address.

## Domain model

![Class diagram with User, Repository, Tag and Star](docs/uml/domain-model.png)

The diagram is generated from [domain-model.puml](docs/uml/domain-model.puml) with PlantUML.

## Database

The PostgreSQL schema follows the domain model. It is defined with Drizzle in [schema.ts](apps/api/src/database/schema.ts), and its migrations are in [apps/api/drizzle](apps/api/drizzle).

The database itself enforces these rules:

- Usernames are unique, emails are unique regardless of letter case, and there is at most one superadmin.
- A regular repository name is unique per owner, and an official repository name is unique among official repositories.
- A tag name is unique within its repository, and a user can star a repository only once.
- Deleting a repository deletes its tags and stars. A user who owns repositories cannot be deleted.

Run the database commands from the project root with `pnpm --filter @docker-hub/api <command>`:

| Command       | Description                                            |
| ------------- | ------------------------------------------------------ |
| `db:generate` | Create a migration from changes in the schema          |
| `db:migrate`  | Apply the migrations to the database in `DATABASE_URL` |
| `db:check`    | Check that the migrations are consistent               |
| `db:studio`   | Browse the data in Drizzle Studio                      |

To change the schema:

1. Edit `schema.ts`. If the domain model changes, update the UML diagram as well.
2. Run `pnpm build:contracts`, because the schema uses the enums from the shared package.
3. Run `pnpm --filter @docker-hub/api db:generate --name <short-description>`.
4. Review the generated SQL and commit it together with the schema change.

A migration that is already merged is never edited. Every change goes into a new migration.
