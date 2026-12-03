# 💞 SOUL SYNC

**Answer apart. Match together. Two hearts, one answer?**

A real-time, mobile-first 3D party game for couples, crushes and besties. Two players join a private room and get the same question. Each of you secretly picks **one** answer — whatever is true for you. Lock in, the cards flip at the same moment, and every match fills your shared **Sync Score**. At the end you see how compatible you really are, from 👀 *Beautiful Strangers* to 💞 *Soulmates*.

---

## Features

- **Real-time multiplayer** over Socket.IO — private rooms, 6-character codes and `/r/CODE` invite links
- **One answer each, no predicting.** Matching answers score for the pair; it's cooperative, not competitive
- **“Who’s more likely?” questions** — point at a person (“Me” / “Partner”); the server compares *who* you each picked, so Alice→“Me” and Bob→“Alice” is a match
- **Shared Sync Score** with streak bonuses, ❤️ hearts for each other’s reasons, and a final **compatibility %** with a verdict
- **12 modes**: Classic Sync, Romance, Spicy 18+, Deep Talk, Chaos, Memory Lane, Speed Sync, Bestie, Family, Future Together, Impossible Sync, Random Chaos
- **8 special rounds**: Heart to Heart, Double or Nothing, Speed Sync, The Impossible One, Memory Lane, Chaos Round, Mystery Card, Final Sync
- **862 original questions in 24 categories**, romance-heavy, including 85 romance, 80 spicy 18+, 50 who’s-more-likely, 36 deep talk, 45 adulting and 28 music, plus 34 real trivia questions with a server-only answer key
- **Spicy 18+ safeguards**: off by default; the host must confirm everyone is 18+, joiners confirm their age, adult questions are never served otherwise (enforced on the server), and adult samples are hidden from the public category browser
- **3D arena** (React Three Fiber): podiums, procedural avatars with reactions, a sync orb that blushes from violet to rose as you match, and a beating 3D heart at the end
- **Graceful 2D fallback** for phones without fast WebGL
- Emoji reactions, rematches, local + server match history, shareable result cards, synthesised audio, reduced-motion support, reconnection mid-match

## Tech stack

| Layer | Tech |
|---|---|
| Client | React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, Tailwind CSS v4, Framer Motion, Lucide, Zustand |
| Server | Node.js, Express 5, Socket.IO 4, Zod, TypeScript (bundled with esbuild) |
| Database | PostgreSQL + Prisma ORM (optional at runtime) |
| Tests | Vitest (unit + Socket.IO integration), Playwright (two-browser end-to-end) |
| Deploy | GitHub + Render Blueprint (`render.yaml`) |

## Run it locally

Requirements: **Node 20.19+ (22 recommended)**. PostgreSQL is optional.

```bash
npm install
npx prisma generate
cp .env.example .env          # optional — edit DATABASE_URL or remove it for memory-only mode
npm run dev                   # server on :3001, client on http://localhost:5173
```

Open http://localhost:5173 in two browser windows (or on your phone via your computer's LAN IP).

With a local database: `docker compose up -d db && npx prisma db push && npm run db:seed`.
Production build: `npm run build && npm start` → http://localhost:3001

## Deploy to Render

1. Push this project to GitHub.
2. Render dashboard → **New → Blueprint** → pick the repo → **Apply**. This creates the `soul-sync` web service and a PostgreSQL database (Singapore region).
3. After the first build (≈3–5 min) the game is live at `https://soul-sync-XXXX.onrender.com`. Check `/api/health`.

| Step | Command |
|---|---|
| Build | `npm install --include=dev && npx prisma generate && npm run build` |
| Start | `sh scripts/render-start.sh` → `prisma db push --accept-data-loss` (non-fatal) → `node dist/server/index.js` |
| Health check | `GET /api/health` |

**Free-tier notes:** free web services sleep after 15 idle minutes (first visit then takes ~1 minute); free Render Postgres expires after 30 days — live games never depend on the database, so only saved history stops; restarts end rooms in progress (live rooms live in server memory).

## How a round works

1. The server picks a question (mode, categories, difficulty, special round, no repeats; adult questions only in confirmed 18+ rooms) and sends it to both players with a server deadline.
2. Each player submits `{ choice, explanation }`. Zod validates it; the server checks room membership, round ID and question ID. Duplicate submissions are idempotent.
3. Your partner only learns that you've locked in — every client gets its **own** snapshot, so answers can't leak through a broadcast.
4. When both have locked, a round **sync code** is generated and a 3-second countdown starts; then both players receive the reveal and the score events in the same tick.
5. If the timer runs out, a connected player without an answer is locked with “no answer”. If a player who still owes an answer disconnects, the timer **pauses** — rounds are never auto-revealed while someone is offline.

## Sync Score

| Event | Points (shared) |
|---|---|
| Same answer | **+10** (15 in Impossible/Mystery, 12 in Chaos rounds) |
| Streak — 2nd, 3rd, 4th… match in a row | **+2, +4, +6…** (cap +10) |
| ❤️ Heart your partner’s reason | **+3** (+4/+5 in Spicy/Romance/Deep Talk, doubled in Heart to Heart) |
| Speed Sync — match fast | up to **+5** |
| Both right on a trivia question | **+5** |
| Final Sync (last round) | **+30** |
| Double or Nothing | **×2**, or **−5** on a miss (never below 0) |

Compatibility = matched rounds ÷ rounds you both answered. Verdicts: 💞 Soulmates (90%+), 🔥 Twin Flames (75%+), 💜 Perfect Pair (60%+), 🌪️ Sweet Chaos (45%+), 🧲 Opposites Attract (30%+), 👀 Beautiful Strangers.

## Question database

Questions live in `server/src/game/questions/packs-*.ts`:

```ts
'What would you do on a completely free day? | Sleep in | Go exploring | Binge a series | Start a hobby',
'Who is the bigger flirt? | Me | You | Both of us | Neither of us',   // Me/You → “who” question
```

IDs come from category + difficulty + position (`ROM-E01`), so **append new questions at the end of a list**. `npm run questions:check` validates format, duplicates and counts; `npm run db:seed` syncs the database.

## Security & fair play

Server-authoritative scores, timers and reveals · strict Zod schemas (unknown fields rejected) · per-player snapshots · room membership and host checks · rate limits on sockets, joins, room creation, reactions and HTTP · anonymous sessions (only a SHA-256 of the token is stored) · minimal personal data with automatic retention cleanup · CSP/HSTS headers in production · 18+ content gated server-side.

## Tests

```bash
npm test               # Vitest: scoring, engine, who-matching, 18+ gating, privacy, timers, reconnection + Socket.IO integration
npm run test:e2e       # Playwright: two real browsers create/join/ready/start/answer/reveal
npm run typecheck
```

GitHub Actions (`.github/workflows/ci.yml`) runs all of the above on every push.

## License

MIT — all code, questions, artwork (procedural) and audio (synthesised) are original to this project.
