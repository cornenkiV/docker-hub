# docker-hub

## About

docker-hub is a simplified version of Docker Hub: a web application for storing and sharing Docker images. Users create public or private repositories and push and pull images with the standard `docker` CLI through the platform's own container registry. Anyone can search public repositories, and administrators manage official repositories, publisher badges and system logs.

## Getting started

### Requirements

- Node.js 24
- pnpm 11

### Run the app

Install dependencies and start the web app and the API in development mode:

```bash
pnpm install
pnpm dev
```

| App     | URL                       |
| ------- | ------------------------- |
| Web app | http://localhost:5173     |
| API     | http://localhost:3000/api |

### Tests and linting

| Command             | Description                        |
| ------------------- | ---------------------------------- |
| `pnpm test`         | Run all tests                      |
| `pnpm lint`         | Check the code with ESLint         |
| `pnpm format:check` | Check the formatting with Prettier |

## Domain model

![Class diagram with User, Repository, Tag and Star](docs/uml/domain-model.png)

The diagram is generated from [domain-model.puml](docs/uml/domain-model.puml) with PlantUML.
