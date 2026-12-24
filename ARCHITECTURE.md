# Architecture

## System overview

The application is a modular monorepo with separate React and Express workspaces. PostgreSQL is the persistent source of truth. The backend owns authentication, authorization, business rules, match state, and AI operations.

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

The frontend polls the match and ball-history APIs every 2.5 seconds. It tracks the latest sequence and requests only new deliveries after the initial load.

## Deployment and scaling

The backend remains compatible with a single Ubuntu EC2 instance behind Nginx and PM2. The application uses Neon pooled connections at runtime and direct connections for migrations. The EC2 process receives credentials through environment variables.

The database-backed simulator lease prevents duplicate simulator instances on one process. Horizontal scaling will require one designated simulator instance or a distributed scheduler. Redis Pub/Sub can later broadcast persisted deliveries across backend instances.

At high fan concurrency, the current polling API becomes more expensive than WebSockets. The next milestone should add native WebSockets with replay-to-live synchronization and Redis Pub/Sub for horizontal fan-out.

## Planned real-time architecture

PostgreSQL persists every delivery. A native WebSocket server will broadcast sequence-ordered delivery events and replay missed events using the `since` sequence parameter. Redis Pub/Sub can be added for horizontal scaling.

## Day 1 deployment

The backend is designed for a single Ubuntu EC2 instance behind Nginx and PM2. Neon PostgreSQL is preferred initially to avoid unnecessary RDS cost.
