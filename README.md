# Krikbuzz Live

A full-stack, real-time cricket match centre built with React, Vite, Express, PostgreSQL, Prisma, and WebSockets.

## Features

- Secure fan/admin authentication
- Live demo match with persistent ball history
- Accurate cricket scoring and innings progression
- Live scoreboard calculated from persisted deliveries
- Background simulator that runs without frontend connections
- Authenticated native WebSocket ball-by-ball delivery
- Replay-to-live synchronization and automatic reconnection
- Authenticated over predictions and live leaderboard
- Persisted fan chat with Gemini abuse moderation
- Asynchronous Gemini commentary for every delivery
- Grounded Ask the Match answers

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

## Safe test admin creation

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` in `.env`, then:

```bash
npm run admin:create --workspace=server
```

The script hashes the password with bcrypt and upserts an admin account. It never prints the password or stores it in source code.

## Running locally

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:4000
- Health: http://localhost:4000/api/health
- Demo match: http://localhost:5173

The backend starts the `demo` simulator automatically. It writes a delivery every 2.5 seconds to Neon PostgreSQL, independent of frontend or WebSocket connections.

## WebSocket protocol

Connect to:

```text
/ws?matchId=<id>&since=<seq>&token=<jwt>
```

The JWT is the token returned by `POST /api/auth/login` or `POST /api/auth/signup`. The server verifies it using the existing `JWT_SECRET`, validates the match, and subscribes the socket to that match.

The server first replays every persisted delivery with `seq > since`, ordered by increasing sequence. It then streams newly persisted deliveries. Each message has the exact shape:

```json
{
  "type": "ball",
  "seq": 124,
  "ball": {}
}
```

The `ball` object contains the complete delivery record. Clients should keep the last received sequence and reconnect with `since=<lastSequence>`. The frontend deduplicates messages, handles sequence gaps through REST recovery, and reconnects with exponential backoff.

Replay-to-live synchronization uses a per-match server queue. A connection acquires the match queue, queries persisted deliveries, sends replay messages, and registers the client before releasing the queue. Live broadcasts use the same queue. This ensures a delivery committed during replay is either included in the database query or delivered after replay; sequence deduplication prevents duplicates.

Prediction WebSocket events use these shapes:

```json
{ "type": "prediction_submitted", "matchId": "demo", "userId": "...", "prediction": { "innings": 1, "over": 1, "bucket": "6-10", "status": "PENDING" } }
{ "type": "prediction_locked", "matchId": "demo", "innings": 1, "over": 1 }
{ "type": "prediction_result", "matchId": "demo", "userId": "...", "innings": 1, "over": 1, "actualBucket": "6-10", "points": 10 }
{ "type": "leaderboard_updated", "matchId": "demo", "leaderboard": [] }
```

`prediction_submitted` and `prediction_result` are user-specific. `prediction_locked` and `leaderboard_updated` are broadcast to all fans of the match.

Chat and commentary events use:

```json
{ "type": "chat_message", "matchId": "demo", "message": { "id": "...", "matchId": "demo", "userId": "...", "text": "Great shot!", "createdAt": "...", "user": { "id": "...", "name": "..." } } }
{ "type": "commentary_ready", "matchId": "demo", "seq": 124, "commentary": "A crisp four through cover." }
```

## Match API

- `GET /api/matches`
- `GET /api/matches/:id`
- `GET /api/matches/:id/balls?since=<seq>`
- `POST /api/matches/:id/simulate` — admin-only manual delivery trigger
- `GET /api/health`

`GET /api/matches` returns `{ "matches": [...] }`.

`GET /api/matches/:id` returns the match metadata and a scoreboard calculated from the current innings delivery history:

```json
{
  "match": {
    "id": "demo",
    "name": "Krikbuzz Live Demo",
    "status": "LIVE",
    "currentInnings": 1,
    "battingTeam": "India",
    "bowlingTeam": "Australia",
    "maxOvers": 2
  },
  "scoreboard": {
    "totalRuns": 12,
    "wickets": 1,
    "overs": 1.2,
    "oversDisplay": "1.2",
    "legalBalls": 8,
    "runRate": 9,
    "currentInnings": 1,
    "battingTeam": "India",
    "bowlingTeam": "Australia"
  }
}
```

`GET /api/matches/:id/balls?since=<seq>` returns:

```json
{
  "balls": []
}
```

The `since` value is a non-negative integer. Returned deliveries are ordered by increasing `seq`, and only deliveries after `since` are included.

The admin-only simulate endpoint persists one delivery through the same simulator transaction and sequence/lease logic used by the background demo. It returns `{ "ball": {...} }`.

## Prediction APIs

- `POST /api/matches/:id/predictions`
- `GET /api/matches/:id/predictions`
- `GET /api/matches/:id/leaderboard`

Prediction submission requires a fan JWT bearer token:

```json
{
  "innings": 1,
  "over": 5,
  "bucket": "6-10"
}
```

Supported buckets are `0-5`, `6-10`, and `11+`. The backend validates the match, current innings, upcoming over, open/locked state, bucket, and duplicate constraint. Admin users cannot submit fan predictions.

`GET /api/matches/:id/predictions` returns the authenticated user's predictions. `GET /api/matches/:id/leaderboard` returns:

```json
{
  "leaderboard": [
    {
      "rank": 1,
      "user": { "id": "...", "name": "..." },
      "points": 40
    }
  ]
}
```

## Prediction locking and scoring

Predictions are accepted only for the current upcoming over before its first delivery. The match engine records `overStarted` on every delivery, including wides and no-balls, so an illegal first delivery still locks the over.

After six legal deliveries complete an over, the backend sums persisted `totalRuns` for that match, innings session, and over:

- 0-5 runs: `0-5`
- 6-10 runs: `6-10`
- 11 or more runs: `11+`

Scoring is exact bucket 10 points, adjacent bucket 3 points, and non-adjacent bucket 0 points. Scoring uses a Prisma transaction and `status: PENDING` → `SCORED` conditional updates, making retries and server restarts idempotent.

## Authentication API

- `POST /api/auth/signup`
- `POST /api/auth/login`

Both auth endpoints return `{ token, user: { id, name, email, role } }`.

## Fan chat API

- `POST /api/matches/:id/chat`
- `GET /api/matches/:id/chat`

Chat submission requires a fan JWT. The server validates text length, applies a five-message-per-ten-second limit, and uses Gemini moderation before saving or broadcasting. Blocked messages return HTTP 422; provider failures fail closed with HTTP 503.

## Ask the Match API

- `POST /api/matches/:id/ask`

The backend calculates verified match facts from PostgreSQL, uses Gemini for question interpretation and natural-language rephrasing, and rejects any response that does not contain the verified numbers/names. Unsupported questions are refused.

## Scoring rules

- Runs off the bat support 0, 1, 2, 3, 4 and 6.
- Wide and no-ball deliveries do not count as legal balls.
- Byes and leg-byes count as legal deliveries.
- Odd runs off the bat, byes or leg-byes rotate strike.
- Strike rotates at the end of every six legal balls.
- Wickets replace the dismissed batter and update innings wickets.
- An innings ends after 10 wickets or the configured maximum overs.
- The demo match alternates between two innings and loops back to innings one.
- Overs use legal deliveries only.
- Run rate is `total runs / (legal balls / 6)`.

## Database and simulator lifecycle

Neon PostgreSQL remains the sole persistent database. Prisma runtime queries use the pooled `DATABASE_URL`; migrations use `DIRECT_URL`.

The `demo` match is created by the backend when it starts. The simulator:

- acquires a database-backed lease before generating deliveries;
- persists the match state and delivery in one Prisma transaction;
- uses `lastSequence + 1` and a unique `(matchId, seq)` constraint;
- renews its lease every tick;
- retries if Neon is temporarily unavailable;
- releases its lease during graceful shutdown;
- safely resumes from persisted state and sequence after a process restart.

Do not run migrations against placeholder URLs. Set real Neon credentials before `prisma:migrate:deploy`.

## Tests

```bash
npm test
npm run test --workspace=client
npm run build
```

The backend suite covers authentication, match-engine scoring, wickets, extras, over completion, innings progression, run rate, API ordering, simulator duplicate prevention, WebSocket authentication, invalid matches, replay ordering, replay-to-live races, reconnection, duplicate prevention, and 50 simultaneous clients. The frontend suite covers delivery formatting.

The 50-client test records a maximum delivery latency measurement for 20 sequential deliveries. The actual result depends on the machine and network.

The backend suite additionally covers prediction submission, fan/admin authorization, invalid buckets, duplicate/concurrent submissions, over locking, exact/adjacent/incorrect scoring, incomplete-over handling, duplicate scoring prevention, leaderboard ranking, and WebSocket prediction events.

The suite also covers chat moderation, rate limiting, chat persistence/history, asynchronous commentary persistence/failure, match-fact calculations, grounded Ask the Match answers, and unsupported-question refusal.

## Environment variables

See `.env.example`. Never commit real credentials.

## AI usage log

- Gemini moderation: classifies fan chat for abuse before persistence/broadcast.
- Gemini commentary: generates one short line from verified delivery fields only.
- Gemini Ask the Match: interprets supported questions and rephrases verified backend answers.
- Provider failures: moderation fails closed; commentary records failure; Ask the Match returns verified deterministic facts.

## Deployment

See [docs/deployment.md](./docs/deployment.md). The repository includes a PM2 ecosystem file, Nginx WebSocket proxy template, and Vercel configuration. Actual public deployment requires real Neon, Gemini, AWS EC2, domain/TLS, and Vercel credentials.

## Feature completion status

- Day 1 foundation and authentication: implemented
- Live match engine and persistent demo simulator: implemented
- Native WebSockets, replay, reconnection, and frontend live updates: implemented
- Predictions and live leaderboard: implemented
- Fan chat and AI moderation: implemented
- Asynchronous AI commentary: implemented
- Grounded Ask the Match: implemented
- Mobile frontend integration: implemented
- Deployment templates: implemented
- Public deployment: pending external credentials
