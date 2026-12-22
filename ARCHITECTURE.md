# Architecture

## System overview

The application is a modular monorepo with separate React and Express workspaces. PostgreSQL is the persistent source of truth. The backend owns authentication, authorization, business rules, match state, and AI operations.

## Frontend architecture

The Vite React client is organized into pages, components, hooks, services, context, types, and utilities. Axios is used for REST calls and a native WebSocket client will handle live updates.

## Backend architecture

Express is organized into configuration, routes, controllers, services, repositories, middleware, WebSocket handling, simulator logic, AI integration, and utilities.

## Database models

Day 1 introduces the `User` model with role-based access (`fan` or `admin`) and unique email constraints. Match, delivery, prediction, chat, and leaderboard models will be added in later milestones.

## Neon PostgreSQL

Neon PostgreSQL is the primary persistent database. Prisma runtime queries use the pooled `DATABASE_URL` connection, while migrations and direct operations use `DIRECT_URL`. The pooled URL enables pgBouncer and a bounded connection limit to remain safe for many application instances. SSL is required by Neon.

The EC2 application process receives `DATABASE_URL` and `DIRECT_URL` through environment variables or the PM2 environment; neither credential is committed or exposed to the Vercel frontend.

## Authentication

Passwords are bcrypt-hashed. Authentication uses signed JWT bearer tokens and role checks run in backend middleware. Auth responses never include password hashes.

## Planned real-time architecture

PostgreSQL persists every delivery. A native WebSocket server will broadcast sequence-ordered delivery events and replay missed events using the `since` sequence parameter. Redis Pub/Sub can be added for horizontal scaling.

## Day 1 deployment

The backend is designed for a single Ubuntu EC2 instance behind Nginx and PM2. Neon PostgreSQL is preferred initially to avoid unnecessary RDS cost.
