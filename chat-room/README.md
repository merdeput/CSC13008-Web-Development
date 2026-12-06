# Chat room

A client-rendered, two-room chat using React, Tiptap, WebSockets, Prisma/PostgreSQL and Supabase Storage.

## Setup

1. Copy `.env.example` to `.env` and set the Supabase PostgreSQL connection URLs, project URL, service-role key and bucket name. Use a direct connection for `DIRECT_URL` and the appropriate pooled or direct connection for `DATABASE_URL`. Keep the service-role key on the server only.
2. Create a **private** Supabase Storage bucket named by `SUPABASE_BUCKET`. The server serves images by their IDs from the bucket; this demo has no authentication, so anyone with an image URL can still view it. The server uploads only re-encoded JPEGs with metadata stripped.
3. Run `npm install`, `npm run db:generate`, and `npm run db:migrate`. The migration creates and seeds General and Web. `npm run db:seed` is also available to restore those two rooms idempotently.
4. Run `npm run dev` and open the Vite URL. For a production deployment, build with `npm run build` and serve `dist` through a web server that proxies `/api` and `/ws` to the Node server (`npm start`).

The server runs a pending-upload cleanup at startup and hourly. Objects older than 24 hours are removed through Supabase Storage; run one server instance as the in-memory room membership and cleanup scheduling are instance-local. PostgreSQL transactions serialize message insertion so their sequence order is also commit order. History is paginated with an exclusive sequence cursor; the client subscribes before catching up and merges by message ID. Message retry keys are globally unique.

API: `GET /rooms`, `GET /rooms/:roomId/messages?after=<sequence>`, `POST /uploads` (multipart field `image`) and `/ws`. The same HTTP endpoints are available under `/api` for the development proxy. A WebSocket client sends `{type:"join",roomId}`, then `{type:"send",roomId,sender,html,clientKey,imageId?}`. It receives `joined`, `message`, `ack`, or `failed`. Send `leave` before changing rooms. This example uses display names rather than accounts; it does not provide authentication or private rooms.
