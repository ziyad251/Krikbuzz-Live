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

Create the PostgreSQL database, set `DATABASE_URL` and `JWT_SECRET`, then:

```bash
npm run prisma:generate --workspace=server
npm run prisma:migrate --workspace=server
```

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
