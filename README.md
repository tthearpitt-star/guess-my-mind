# 🧠 GUESS MY MIND

**The Ultimate Two-Player Mind Reading Challenge.**
*Let's see how well you actually know each other's minds. You think you know them? Prove it.*

A real-time, mobile-first 3D party game. Two players join a private room, get the same question, secretly pick their own answer, predict the other person's answer, lock in — and the server reveals everything to both of them at the same moment.

---

## Features

- **Real-time multiplayer** over Socket.IO with private rooms, 6-character codes and `/r/CODE` invite links
- **Server-authoritative game engine** — private answers, scoring, timers and reveals all live on the server
- **Simultaneous reveal** with a dramatic countdown, flip cards and a shared **round sync code**
- **12 game modes**, each with its own rules and scoring: Classic, Perfect Match, Chaos, Memory Test, Reverse, Impossible Prediction, Speed, Friendship, Couple, Future, Family, Random Chaos
- **8 special rounds**: Impossible Prediction, Memory Test, Reverse, Perfect Match, Chaos, Double or Nothing, Mystery Card, Final Mind Battle
- **566 original questions** across 19 categories (easy/medium/hard) plus 34 real trivia questions with a separate, server-only answer key
- **3D game-show arena** (React Three Fiber): podiums, floating orb, neon structures, particles, score pillars, trophy ceremony
- **Procedural 3D avatars** — 8 hairstyles × 8 hair colours, 6 outfits, 7 accessories, 8 colours, 6 skin tones, 4 expressions, plus thinking / confused / laughing / surprised / celebrating / facepalm / victory reactions
- **Graceful 2D fallback** for phones without fast WebGL (auto-detected, or pick it in Settings)
- Emoji reactions, rematches, match history, shareable result summaries, final awards (most/least predictable, funniest answer, biggest surprise, most unexpected match)
- Original **synthesised audio** (Web Audio API — no audio files, no licensing issues) with music/SFX toggles
- Reconnection: refresh or lose signal mid-match and you land right back in the round; the timer pauses while a player who still owes an answer is offline
- Settings: music, SFX, vibration, graphics quality, animation intensity, reduced motion, dark mode, language-ready i18n, privacy controls
- No accounts — anonymous sessions only

## Tech stack

| Layer | Tech |
|---|---|
| Client | React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, Tailwind CSS v4, Framer Motion, Lucide, Zustand |
| Server | Node.js, Express 5, Socket.IO 4, Zod, TypeScript (bundled with esbuild) |
| Database | PostgreSQL + Prisma ORM (optional at runtime — see below) |
| Tests | Vitest (unit + Socket.IO integration), Playwright (two-browser end-to-end) |
| Deploy | GitHub + Render Blueprint (`render.yaml`) |

## Project structure

```
guess-my-mind/
├── client/                 # React + R3F front end (Vite root)
│   └── src/
│       ├── components/     # UI kit, avatars, game widgets, reactions
│       ├── scenes/         # 3D arena, procedural avatars, 2D fallback
│       ├── pages/          # Splash, Menu, Setup, Create/Join, Lobby, Game, Reveal, Results, Final, info pages
│       ├── hooks/ stores/  # device tier, server clock, Zustand stores
│       ├── services/       # socket, audio, storage, share, api
│       ├── i18n/           # language-ready strings
│       └── styles/
├── server/src/
│   ├── game/               # Room engine, scoring, picker, summary, sync code, question bank
│   ├── sockets/            # Socket.IO hub (validation, rate limits, per-player views)
│   ├── routes/ middleware/ # REST API, security headers, rate limiting
│   ├── services/           # sessions, persistence (Prisma)
│   └── database/
├── shared/                 # types, constants (modes, categories), zod validation
├── prisma/                 # schema.prisma, seed.ts
├── tests/                  # unit/, integration/, e2e/
├── render.yaml             # Render Blueprint
└── .env.example
```

## Run it locally

Requirements: **Node 20.19+ (22 recommended)**. PostgreSQL is optional.

```bash
npm install
npx prisma generate
cp .env.example .env          # optional — edit DATABASE_URL or delete it for memory-only mode
npm run dev                   # server on :3001, client on http://localhost:5173
```

Open http://localhost:5173 in two browser windows (or on your phone using your computer's LAN IP) and play against yourself.

**With a local database:**

```bash
docker compose up -d db       # starts Postgres 16 on :5432 (matches .env.example)
npx prisma db push            # create tables
npm run db:seed               # load the question bank into the Question table
```

**Production build locally:** `npm run build && npm start` → http://localhost:3001

## Deploy to Render

The repo includes a Render Blueprint that creates a **web service** (API + WebSockets + client) and a **PostgreSQL database**, wired together.

1. Push this project to a GitHub repository.
2. In the [Render dashboard](https://dashboard.render.com): **New → Blueprint** → connect GitHub → pick the repo → **Apply**.
3. Wait for the first build (≈3–5 min). Your game is live at `https://guess-my-mind-XXXX.onrender.com`.
4. Check `https://<your-app>.onrender.com/api/health` → `{"status":"ok", "database":"connected"}`.

What the blueprint does:

| Step | Command |
|---|---|
| Build | `npm install --include=dev && npx prisma generate && npm run build` |
| Start | `sh scripts/render-start.sh` → `prisma db push` (schema sync, non-fatal) then `node dist/server/index.js` |
| Health check | `GET /api/health` |
| Env vars | `NODE_ENV`, `NODE_VERSION`, `LOG_LEVEL`, `DATA_RETENTION_DAYS`, and `DATABASE_URL` injected from the database |

WebSockets work out of the box on Render web services. No secrets live in the repo — `DATABASE_URL` is injected by Render.

**Free-tier notes**
- Free web services sleep after 15 minutes without traffic; the first visit after that takes about a minute to wake up.
- Free Render Postgres databases expire 30 days after creation. The game is designed for this: **live matches never depend on the database**, so if it expires the game keeps working and only server-side match history stops being saved. Upgrade the database or create a new one and update `DATABASE_URL`.
- Live rooms are held in server memory (that's what makes reveals instant and authoritative). A redeploy or restart ends rooms in progress.

**Migrations:** the blueprint uses `prisma db push` for zero-config schema sync. For stricter change control, run `npx prisma migrate dev --name init` locally, commit `prisma/migrations/`, and change the start script to `npx prisma migrate deploy`.

**Hosting the client separately (optional):** build the client with `VITE_SERVER_URL=https://your-server` and set `CLIENT_ORIGIN=https://your-client` on the server to enable CORS.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | HTTP + WebSocket port (Render sets this) |
| `DATABASE_URL` | — | PostgreSQL connection string. Omit for memory-only mode |
| `NODE_ENV` | `development` | `production` enables CSP/HSTS headers |
| `LOG_LEVEL` | `debug` / `info` | `debug`, `info`, `warn`, `error` |
| `DATA_RETENTION_DAYS` | `30` | Room/match records older than this are deleted automatically |
| `CLIENT_ORIGIN` | — | Comma-separated extra origins (only for a separately hosted client) |
| `TRUST_PROXY` | `1` | Proxy hops in front of the app, for correct client IPs in rate limits |
| `VITE_SERVER_URL` | — | Client build: server URL if not same-origin |

## How a round works (server-authoritative)

1. Server picks a question (mode, categories, difficulty, special round, no repeats) and sends it to both players with a **server deadline**.
2. Each player submits `{ personalChoice, predictedChoice, explanation }`. The server validates it with Zod, checks room membership, round ID and question ID, and stores it. **Duplicate submissions are idempotent.**
3. The opponent only learns `submitted: true` — every client receives its **own** per-player snapshot (`room.snapshotFor(playerId)`), so private values cannot leak through a shared broadcast.
4. When both have locked, the round becomes `locked`, a **sync code** is generated from the round data, and a 3-second countdown starts.
5. At the server's reveal time both players receive the reveal and the server-computed score events in the same tick.
6. If the timer runs out, connected players without an answer are locked with "no answer". If a player who still owes an answer disconnects, the timer **pauses** — incomplete rounds are never auto-revealed.

## Scoring

| Event | Points |
|---|---|
| Correct prediction | **+10** (15 in Reverse/Impossible/Mystery, 25 in the Final Mind Battle) |
| Reasoning confirmed by the predicted player | **+5** (+10 in the final) |
| Mind Shield — you read them *and* they misread you | **+3** (boosted in Chaos modes) |
| Perfect Match (both pick the same, when the round rewards it) | **+12 / +15** each |
| Speed bonus (Speed mode) | up to **+5** |
| Memory bonus (Memory Test, confirmed by the other player) | **+8** |
| Trivia correct (separate answer key; trivia questions only) | **+5** |
| Double or Nothing (opt-in) | correct ×2, wrong −5 (totals never go below 0) |

Personal answers are never "right" or "wrong", matching answers never score in Classic mode, and different tastes are never punished. Each score event is keyed by `round + player + reason`, so nothing can be awarded twice.

## Security & fair play

- Scores, timers and reveals are computed only on the server; clients cannot send scores (strict Zod schemas reject unknown fields)
- Per-player snapshots → no private-answer broadcast
- Room membership checks on every action; host-only actions enforced server-side
- Rate limits: per-socket events, per-IP room joins (code brute-force protection), room creation, reactions, and the HTTP API
- Question IDs are validated against the active round
- Anonymous sessions: the browser keeps a random token; the server stores only its SHA-256 hash
- Minimal personal data (display name + avatar), automatic retention cleanup, CSP/HSTS/nosniff/frame-deny headers in production
- Abandoned/idle rooms are swept automatically

## Question database

566 original questions across 19 categories — Everyday Life, Funny & Chaotic, Food & Drink, Family, Friendship, Romance (age-appropriate), Future & Dreams, School & College, Personality, Travel, Entertainment & Anime, Dark Fantasy (non-graphic), Survival & Adventure (fictional), Money & Shopping, Animals & Pets, Quiz & Knowledge, Random Unexpected, Awkward & Bold, Shared Memories — plus 34 trivia questions.

Questions live in `server/src/game/questions/packs-*.ts` in a compact format:

```ts
'What would I do on a completely free day? | Sleep in | Go exploring | Binge a series | Start a hobby',
// optional custom explanation prompt:
'Which memory …? | A | B | C | D || Which memory are you thinking of?',
```

IDs are derived from category + difficulty + position (`EVD-E01`), so **append new questions at the end of a list**. Run `npm run questions:check` to validate (format, duplicates, counts) and `npm run db:seed` to sync the database. The structure scales to thousands of questions.

## Tests

```bash
npm test               # Vitest: scoring, engine, privacy, timers, reconnection, validation + Socket.IO integration
npm run test:e2e       # Playwright: two real browsers create/join/ready/start/answer/reveal
npm run typecheck
```

The GitHub Actions workflow in `.github/workflows/ci.yml` runs all of the above on every push.

## Extending to 4-player party modes

The engine already stores players as a list, scores every player independently, and resolves each player's prediction target by seat order (`scoring.ts`). Raising `MAX_PLAYERS` and adding a "predict everyone" mode is an incremental change rather than a rewrite.

## License

MIT — all code, questions, artwork (procedural) and audio (synthesised) are original to this project.
