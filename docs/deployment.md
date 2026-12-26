# Deployment guide

## AWS EC2 backend

1. Create an Ubuntu EC2 instance with only SSH and HTTPS inbound rules.
2. Install Node.js 22, npm, Nginx, Certbot, and PM2.
3. Clone the repository and install dependencies.
4. Copy `.env.example` to `.env` on the server and set real Neon, JWT, Gemini, CORS, and frontend URL values.
5. Run `npm run prisma:generate --workspace=server`.
6. Run `npm run prisma:migrate:deploy --workspace=server` using the real direct Neon URL.
7. Run `npm run build --workspace=server`.
8. Start the process with `pm2 start deploy/ecosystem.config.cjs`.
9. Configure Nginx using `deploy/nginx.conf`, enable the site, and request a certificate with Certbot.
10. Verify `/api/health`, REST endpoints, and `/ws` over WSS.

The PM2 process keeps the simulator alive independently of frontend connections. The Nginx configuration forwards WebSocket upgrade headers.

## Vercel frontend

Set these Vercel environment variables:

- `VITE_API_URL=https://api.YOUR_DOMAIN`
- `VITE_WS_URL=wss://api.YOUR_DOMAIN`

Deploy the repository root with `vercel.json`. The frontend uses the backend for all live data.

## Production checks

- Confirm `CORS_ORIGIN` exactly matches the Vercel frontend URL.
- Confirm Neon `DATABASE_URL` is pooled and `DIRECT_URL` is direct.
- Confirm `GEMINI_API_KEY` is server-only.
- Confirm the simulator continues generating deliveries without opening the frontend.
- Confirm PM2 restarts the backend after process failure.
- Confirm HTTPS/WSS and Nginx upgrade headers.
- Confirm public unauthenticated health and incognito browser access.
