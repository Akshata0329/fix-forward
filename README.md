# FixForward

FixForward is a full-stack civic issue management platform. Citizens can report and follow local issues, while administrators triage reports, coordinate work, review resolution evidence, and consult public civic documents.

## Architecture

```text
frontend/  React 19 + Vite 8 + Tailwind CSS 4 + React Router 7
           Citizen and admin single-page application; Leaflet/OpenStreetMap maps

backend/   Node.js + Express 5 REST API
           Mongoose 9 + MongoDB; JWT authentication; Cloudinary media storage
           Provider adapters for OpenAI and Gemini text generation/embeddings
```

The frontend and API are separate applications. The frontend calls the backend using `VITE_API_BASE_URL`; the backend permits browser origins listed in `FRONTEND_URL`. MongoDB stores users, issues, comments, administrative activity, civic knowledge documents/chunks, and model-labelled embeddings. Uploads use Cloudinary when configured. The AI adapters use server-side credentials only.

## Implemented functionality

- Citizen registration, login, protected pages, issue reporting, browsing, filtering, geospatial search, comments, support votes, and status history.
- Image upload and location selection; upload requires valid Cloudinary credentials.
- Admin dashboard, analytics, issue map, assignment, status management, activity history, and human review of resolution evidence.
- AI-assisted issue classification, description enhancement, and semantic duplicate suggestions.
- Direct Gemini-powered Bengaluru Civic Assistant with a curated official service directory and safety guardrails. Optional RAG document ingestion and citation-validated retrieval code is retained for future use.
- Advisory resolution-evidence assessment; the final resolution decision remains with an administrator.

AI, database, maps, and media capabilities that require external services are only live-verified when explicitly stated in [DEVELOPMENT_PROGRESS.md](./DEVELOPMENT_PROGRESS.md). Live AI verification must be performed against the deployed environment. The direct Civic Assistant does not require embeddings or RAG. Gemini embeddings and optional document RAG have not been live-verified. Gemini image analysis remains disabled.

## Requirements

- Node.js `>=20.19.0` (Vite also supports `>=22.12.0`)
- npm
- MongoDB Atlas or a local MongoDB deployment
- Optional: Cloudinary and an AI provider account, depending on enabled features

## Install

Install each application independently:

```powershell
Set-Location backend
npm ci
Copy-Item .env.example .env

Set-Location ..\frontend
npm ci
Copy-Item .env.example .env
```

On macOS/Linux, use `cp .env.example .env` in place of `Copy-Item`.

## Configuration

### Backend: `backend/.env`

See [backend/.env.example](./backend/.env.example) for a complete template. Set values in your local `.env` or deployment secret store; never commit real credentials.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | HTTP port; defaults to `5000` |
| `FRONTEND_URL` | Comma-separated allowed browser origins; production requires HTTPS origins without paths |
| `MONGODB_URI` | MongoDB connection string; required in production |
| `JWT_SECRET` | JWT signing secret; production requires at least 32 bytes |
| `JWT_EXPIRES_IN` | JWT lifetime; defaults to `7d` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary upload credentials |
| `AI_PROVIDER` | Text-generation provider: `openai` or `gemini`; defaults to `openai` |
| `AI_EMBEDDING_PROVIDER` | Embedding provider, independently selected: `openai` or `gemini`; defaults to `openai` |
| `OPENAI_API_KEY` | Required when OpenAI is selected for generation or embeddings |
| `OPENAI_BASE_URL`, `OPENAI_CHAT_MODEL`, `OPENAI_EMBEDDING_MODEL` | OpenAI-compatible endpoint and model configuration |
| `GEMINI_API_KEY` | Backend-only key required for Gemini generation and/or embeddings |
| `GEMINI_CHAT_MODEL` | Native Gemini `generateContent` model |
| `AI_IMAGE_ANALYSIS_ENABLED` | OpenAI vision assessment opt-in; defaults to `false`; Gemini image analysis is unsupported |
| `CIVIC_KNOWLEDGE_VECTOR_INDEX` | Optional Atlas Vector Search index name; unset uses bounded MongoDB cosine retrieval |

Gemini embeddings use `gemini-embedding-001` with 1536 dimensions. OpenAI remains an independent fallback for generation and embeddings. Existing vectors are labelled by model; switching embedding providers does not convert or delete stored vectors.

The backend example selects Gemini for generation and optional embeddings. The public `/api/knowledge/ask` uses direct Gemini generation and the verified Bengaluru directory. Optional RAG is retained as a separate internal service capability; adding documents does not change the public assistant into a RAG endpoint. Set `GEMINI_CHAT_MODEL` to the model actually configured in your deployment. Selecting an adapter does not establish live provider availability.

### Frontend: `frontend/.env`

Set `VITE_API_BASE_URL` to the backend origin with no trailing slash, for example `http://localhost:5000` locally. Set the production backend HTTPS URL before building the frontend; Vite embeds this value at build time. Do not put backend secrets in `VITE_*` variables.

## Run locally

Start the backend and frontend in separate terminals:

```powershell
Set-Location backend
npm run dev
```

```powershell
Set-Location frontend
npm run dev
```

For a production backend process use `npm start` in `backend`. Build the frontend with `npm run build` in `frontend`, then serve `frontend/dist` from a static host.

## API overview

All routes are prefixed with `/api`.

| Group | Routes |
| --- | --- |
| Health | `GET /api/health` |
| Authentication | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `GET /api/auth/admin-check` |
| Issues | `GET/POST /api/issues`, `GET /api/issues/nearby`, `GET /api/issues/:id`, `PATCH/DELETE /api/issues/:id`, and comments, support, or resolution evidence under `/api/issues/:id` |
| Media | `POST /api/media/upload` (authenticated multipart upload) |
| Admin | `/api/admin/overview`, `/analytics`, `/map`, `/activity`, `/issues`, issue assignment/status, and evidence review/assessment |
| AI assistance | `/api/ai/status` and authenticated issue analyze, enhance, and duplicate endpoints |
| Civic Knowledge | `/api/knowledge/status`, `/ask`, and admin-only document list/upload/delete endpoints |

Admin routes require an authenticated administrator. The health route returns HTTP 200 only when MongoDB is connected; unavailable or unconfigured database states return HTTP 503 with a degraded status. API errors use JSON responses.

## Verification

Run the existing checks without contacting live AI or Cloudinary services:

```powershell
Set-Location backend
npm test
npm run check
npm audit

Set-Location ..\frontend
npm test
npm run lint
npm run build
npm audit
```

Backend tests use mocks/injected repositories for external providers. They do not prove live MongoDB, Cloudinary, OpenAI, Gemini, or map-tile availability. The production build currently succeeds with a Vite advisory for a minified JavaScript chunk over 500 kB.

## Production and deployment checklist

Vercel deployments have been reported at `https://fix-forward-o2uu.vercel.app/` (frontend) and `https://fix-forward-ivory.vercel.app/` (backend). Three GitHub Vercel commit checks were successful for commit `859cdc3` on 2026-12-11, but complete live workflow health has not been established. Before changing production deployment:

1. Use supported Node.js versions and run `npm ci` in each application directory.
2. Set `NODE_ENV=production`, `PORT`, `MONGODB_URI`, a randomly generated `JWT_SECRET` of at least 32 bytes, and exact HTTPS `FRONTEND_URL` origins in the backend secret store.
3. Configure the MongoDB Atlas network allowlist, least-privilege database user, backups, and monitoring. Do not allow broad network access except as a temporary controlled diagnostic.
4. Configure Cloudinary credentials only if uploads are enabled. Image uploads are limited by file type/content, size, count, rate limit, and a 60-second Cloudinary request timeout.
5. If enabling AI, configure the selected provider key(s) and models. Keep all API keys server-side; validate costs, data handling, provider availability, and privacy before production use.
6. Build the frontend with the correct HTTPS `VITE_API_BASE_URL`. Configure the static host to serve `index.html` for client-side routes, while leaving asset paths intact.
7. Configure the platform health probe to `GET /api/health`. Keep the API reachable only over HTTPS through the selected hosting platform or trusted reverse proxy.
8. Configure rate limiting for the deployment topology. Current limits are in-memory and per-process; use a shared store before running multiple backend instances. If deployed behind a proxy, configure Express proxy trust only for the actual trusted proxy hops.
9. Review the build chunk-size advisory and verify frontend error/loading behavior, CORS, uploads, database recovery, and rollback procedures in a safe staging environment.
10. Do not deploy or run live integration tests against production data without explicit authorization.

## Known limitations

- A historical Gemini live test returned HTTP 400 `INVALID_ARGUMENT`; the current deployed model and integration still require a fresh live smoke test. Do not infer live availability from mocked tests.
- MongoDB Atlas, Cloudinary, OpenAI, Gemini, and map-tile behavior depend on external configuration and are not all live-verified in the current environment.
- In-memory rate limits do not coordinate across instances.
- The frontend bundle-size warning remains.
- GitHub main was inspected at commit `859cdc3`; production secrets and Vercel environment values were not accessible. Never paste credentials into issue reports or commit them.

See [DEVELOPMENT_PROGRESS.md](./DEVELOPMENT_PROGRESS.md) for phase-by-phase implementation and verification history.
