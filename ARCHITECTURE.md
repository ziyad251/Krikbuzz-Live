# Architecture

## System overview

The application is a modular monorepo with separate React and Express workspaces. PostgreSQL is the persistent source of truth. The backend owns authentication, authorization, business rules, match state, and AI operations.

```mermaid
flowchart LR
  Browser[React/Vite] -->|REST/JWT| EC2[Express API]
  Browser -->|WSS| EC2
  EC2 -->|Prisma pooled| Neon[(Neon PostgreSQL)]
  EC2 -->|Gemini REST| Gemini[Gemini API]
  Simulator[Background simulator] --> Neon
  Simulator --> EC2
  EC2 -->|PM2/Nginx| Internet[HTTPS/WSS]
```

## Frontend architecture

The Vite React client is organized into pages, components, hooks, services, context, types, and utilities. Axios is used for REST calls and a native WebSocket client will handle live updates.

## Backend architecture

Express is organized into configuration, routes, controllers, services, repositories, middleware, WebSocket handling, simulator logic, AI integration, and utilities.

## Database models

The `User` model stores role-based authentication data with a unique email constraint.

The `Match` model stores match metadata, current innings, teams, configured overs, current simulator state, last sequence, and a database-backed simulator lease.

The `Delivery` model stores every persisted delivery:

- match ID and unique sequence within that match;
- innings and innings session ID;
- over and ball number;
- delivery type;
- runs off the bat and each extra category;
- total runs and legal-ball indicator;
- wicket type and dismissed batter;
- batter, bowler, and timestamp.

`Delivery.matchId` references `Match.id` with cascade deletion. `(matchId, seq)` is unique.

The `Prediction` model stores:

- user, match, innings session ID, innings, and 1-based over;
- predicted bucket, actual bucket, points, status, creation time, and scoring time.

The unique key `(userId, matchId, inningsId, over)` prevents duplicate fan predictions. `status` is `PENDING` or `SCORED`.

`ChatMessage` stores approved fan text with match/user relations and timestamp indexes.

`Delivery` also stores optional `commentary`, `commentaryStatus`, and `commentaryGeneratedAt`.

## Neon PostgreSQL

Neon PostgreSQL is the primary persistent database. Prisma runtime queries use the pooled `DATABASE_URL` connection, while migrations and direct operations use `DIRECT_URL`. The pooled URL enables pgBouncer and a bounded connection limit to remain safe for many application instances. SSL is required by Neon.

The EC2 application process receives `DATABASE_URL` and `DIRECT_URL` through environment variables or the PM2 environment; neither credential is committed or exposed to the Vercel frontend.

## Authentication

Passwords are bcrypt-hashed. Authentication uses signed JWT bearer tokens and role checks run in backend middleware. Auth responses never include password hashes.

## Match engine

The match engine is a pure TypeScript state transition function. It receives current match state and a delivery input, validates the input, calculates runs/extras, updates wickets and strike, advances legal balls, completes overs, and creates the next innings state when required.

The engine stores all state needed for the next delivery. The scoreboard is deliberately calculated from persisted delivery rows, not from the simulator state. This keeps the queryable scoreboard authoritative and prevents a stale in-memory counter from becoming the source of truth.

## Scoring and innings rules

Wide and no-ball deliveries are illegal for over progression. Byes and leg-byes are legal. Odd runs off the bat, byes or leg-byes rotate strike. An over ends after six legal balls, which also rotates strike and the bowler.

The demo match has two configured overs per innings. An innings ends at ten wickets or the configured maximum overs. The next innings swaps teams. After the second innings, the match loops back to innings one with a fresh innings session ID.

## Ball simulator lifecycle

The backend starts the demo simulator after the HTTP server begins listening. It does not require an HTTP request or active frontend connection.

The simulator runs every 2.5 seconds. It obtains a database-backed lease for `demo`, renews that lease, reads persisted match state and sequence, generates a delivery, and writes the match state plus delivery in a Prisma transaction.

The `(matchId, seq)` uniqueness constraint prevents duplicate sequence writes. A stale lease expires after 15 seconds, allowing a restarted process to acquire the match safely. A process that loses the lease cannot persist a delivery.

## API flow

`GET /api/matches` ensures the demo match exists and returns available matches.

`GET /api/matches/:id` calculates the current scoreboard from persisted deliveries.

`GET /api/matches/:id/balls?since=<seq>` queries deliveries with `seq > since`, ordered ascending.

`POST /api/matches/:id/simulate` is fan-role protected by admin authorization and invokes the same simulator tick logic. It waits for an active tick to finish, then persists one additional delivery through the database-backed lease and sequence transaction.

The frontend initially loads the match and ball history through REST, then opens an authenticated WebSocket with the latest sequence. REST remains a recovery mechanism for sequence gaps and failed connections.

## WebSocket architecture

The Express HTTP server attaches a native `ws` server with `noServer: true`. The `/ws` upgrade path accepts `matchId`, `since`, and `token` query parameters. The token is verified with the same JWT secret and payload rules used by REST authentication.

The WebSocket registry stores each open socket with its requested match and last sent sequence. A per-match queue serializes replay and live publication. This avoids a query/subscribe race:

1. Authenticate the JWT and validate the match.
2. Acquire the per-match queue.
3. Query `Delivery` rows with `seq > since`.
4. Send replay rows in ascending sequence order.
5. Register the client and set its last sent sequence.
6. Release the queue.
7. Process live persisted deliveries through the same queue.

If a delivery commits while replay is running, the database query either includes it or the queued live publication sends it after replay. The client deduplicates by sequence.

The simulator publishes only the delivery returned by the successful Prisma transaction. The event bus forwards that persisted delivery to the WebSocket hub. A database-backed simulator lease prevents multiple process instances from generating duplicate deliveries.

## Frontend reconnection

The React hook opens a WebSocket with the latest sequence. It tracks connection status, deduplicates sequence numbers, and stores out-of-order messages for ordered processing. If a sequence gap is detected, it uses REST `GET /api/matches/:id/balls?since=<seq>` as a recovery mechanism and refreshes the scoreboard.

On socket close, the hook reconnects with exponential backoff from one second to fifteen seconds, preserving the last sequence. Authentication failures are surfaced as an auth-required state. Initial REST loading remains as a recovery/fallback mechanism, but live updates are WebSocket-driven.

## Prediction workflow

The backend validates a prediction against persisted match state rather than trusting frontend timing. The current innings must match, the requested 1-based over must equal `currentOver + 1`, and `overStarted` must be false with zero balls in the current over.

The match engine sets `overStarted` for every delivery. It resets to false only when six legal deliveries complete the over and the next over begins. Wide and no-ball deliveries therefore lock predictions even though they do not advance the legal-ball count.

The prediction repository uses a transaction and a database unique constraint for concurrent submission safety. The API returns conflict status for duplicates.

## Prediction scoring

After every committed simulator delivery, the scoring service queries pending predictions and checks whether each corresponding innings session/over has six legal deliveries. Incomplete over predictions remain pending.

The transaction calculates the actual bucket from the persisted run sum and updates each prediction only when `status` is still `PENDING`. A retry cannot award points twice. The service then publishes user-specific prediction results and a leaderboard update.

Scoring is restart-safe because pending predictions remain pending until the conditional update succeeds. On server startup, the scoring service reconciles completed pending overs.

## Prediction WebSocket events

The existing WebSocket hub accepts additional event types:

- `prediction_submitted`: user-specific confirmation after a successful submission.
- `prediction_locked`: broadcast to all match fans after the first delivery of an over commits.
- `prediction_result`: user-specific actual bucket and points after scoring.
- `leaderboard_updated`: broadcast to all match fans with ranked totals.

The WebSocket client registry stores `userId`. User-specific events are sent only to the matching user. Lock and leaderboard events contain no sensitive prediction details.

## Fan chat moderation

The chat service validates text length, checks a process-local sliding window of five messages per ten seconds per user, and calls Gemini moderation before database creation.

Moderation returns structured JSON. Invalid output or provider failure fails closed with HTTP 503. Abusive messages return HTTP 422 and are never saved or broadcast. Approved messages are persisted and sent to all match fans through `chat_message`.

## AI commentary

The simulator broadcasts a committed delivery immediately. It then starts commentary generation without awaiting it.

The commentary service passes only verified delivery fields to Gemini, persists `READY` commentary or `FAILED` status, and broadcasts `commentary_ready`. A provider failure cannot block the live ball feed.

## Ask the Match grounding

The facts service calculates totals, wickets, run rate, top scorer, boundaries, current batter/bowler, and previous-over statistics from persisted deliveries.

The Ask service uses Gemini to classify a question and rephrase a verified backend answer. It validates that the response retains the required numbers/names. Provider failure or invalid rephrasing falls back to the deterministic verified answer. Unsupported questions are refused.

## WebSocket known limitations

- The current server has process-local client registry and per-match queues. Redis Pub/Sub is not yet enabled, so horizontal EC2 instances do not share broadcasts.
- Authentication uses a JWT query parameter because browsers cannot set an Authorization header on native WebSocket connections. TLS/WSS and proxy configuration are required in production.
- The simulator is designated by a database lease, but horizontal scaling requires one active simulator process or a distributed scheduler.
- The 50-client test measures in-process loopback latency, not production internet latency.

## Deployment and scaling

The backend remains compatible with a single Ubuntu EC2 instance behind Nginx and PM2. The application uses Neon pooled connections at runtime and direct connections for migrations. The EC2 process receives credentials through environment variables.

The database-backed simulator lease prevents duplicate simulator instances on one process. Horizontal scaling will require one designated simulator instance or a distributed scheduler. Redis Pub/Sub can later broadcast persisted deliveries across backend instances.

Native WebSockets now provide process-local fan-out. Redis Pub/Sub remains the next scaling step for horizontal fan-out across multiple EC2 instances.

## Deployment architecture

The production backend runs on Ubuntu EC2 under PM2. Nginx forwards HTTP and WebSocket upgrade headers and Certbot supplies TLS. The frontend deploys to Vercel with `VITE_API_URL` and `VITE_WS_URL`. Neon remains the sole database.

The simulator is process-local to the PM2 backend and continues without browser connections. Horizontal scaling requires Redis Pub/Sub and a designated simulator scheduler.

## Planned real-time architecture

PostgreSQL persists every delivery. A native WebSocket server will broadcast sequence-ordered delivery events and replay missed events using the `since` sequence parameter. Redis Pub/Sub can be added for horizontal scaling.

## Day 1 deployment

The backend is designed for a single Ubuntu EC2 instance behind Nginx and PM2. Neon PostgreSQL is preferred initially to avoid unnecessary RDS cost.
