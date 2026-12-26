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

The API applies database migrations on startup, so an empty database gets all tables on the first run.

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
