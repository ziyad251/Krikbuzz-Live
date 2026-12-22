# Krikbuzz Live

A full-stack, real-time cricket match centre built with React, Vite, Express, PostgreSQL, Prisma, and WebSockets.

## Features

- Secure fan/admin authentication
- Live match simulator and scoreboard (planned milestone)
- Real-time ball-by-ball delivery (planned milestone)
- Predictions and leaderboard (planned milestone)
- Fan chat and Ask the Match (planned milestone)
- Gemini-powered commentary and moderation (planned milestone)

## Technology stack

- React, Vite, TypeScript, Tailwind CSS, React Router, Axios
- Node.js, Express, TypeScript, Prisma, PostgreSQL
- JWT, bcrypt, native `ws` WebSockets
- Vitest and Supertest
- Optional Redis Pub/Sub

## Installation

```bash
npm install
cp .env.example .env
```

Create a Neon project and database, then copy its connection strings into `.env`:

1. In Neon, create a project and database named `krikbuzz_live`.
2. From the Neon connection details, copy the **pooled** connection string to `DATABASE_URL`.
3. Copy the **direct** connection string to `DIRECT_URL`.
4. Set `JWT_SECRET` to a long random value.
5. Keep pooled settings on `DATABASE_URL`: `sslmode=require`, `pgbouncer=true`, and a bounded connection limit.
6. Use `DIRECT_URL` only for migrations and other direct database operations.

Example format:

```dotenv
DATABASE_URL="postgresql://NEON_USER:NEON_PASSWORD@ep-example-pooler.REGION.aws.neon.tech/krikbuzz_live?sslmode=require&pgbouncer=true&connect_timeout=15&pool_timeout=20&connection_limit=10"
DIRECT_URL="postgresql://NEON_USER:NEON_PASSWORD@ep-example.REGION.aws.neon.tech/krikbuzz_live?sslmode=require&connect_timeout=15"
```

Generate the Prisma client and validate the Neon-backed configuration:

```bash
npm run prisma:generate --workspace=server
npm run prisma:validate --workspace=server
```

Development migration:

```bash
npm run prisma:migrate --workspace=server
```

AWS EC2 production migration:

```bash
npm run prisma:migrate:deploy --workspace=server
```

Run migration deploys only after setting real Neon `DATABASE_URL` and `DIRECT_URL` values on the server. Prisma migrations use `DIRECT_URL`; application runtime queries use the Neon pooled `DATABASE_URL`. Neon credentials must remain in environment variables and must never be committed.

## Running locally

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:4000
- Health: http://localhost:4000/api/health

## Day 1 API

- `GET /api/health`
- `POST /api/auth/signup`
- `POST /api/auth/login`

Both auth endpoints return `{ token, user: { id, name, email, role } }`.

## Tests

```bash
npm test
npm run test:client
npm run build
```

## Environment variables

See `.env.example`. Never commit real credentials.

## Feature completion status

- Day 1 foundation and authentication: implemented
- Live match engine: pending
- WebSockets: pending
- Predictions: pending
- Chat and AI: pending
- UI polish and deployment: pending
