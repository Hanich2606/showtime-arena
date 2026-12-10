# Showtime Arena — live competition game show

**Live site:** https://hanich2606.github.io/showtime-arena/ (public display: add `#display` to the URL). Every push to `main` redeploys it automatically.

React + TypeScript + Tailwind + Framer Motion. No backend: everything is stored in the browser (localStorage), so a refresh never loses progress.

## Run it
- Double-click `START-SHOW.bat`, or run `npm install` then `npm run dev` and open http://localhost:5173
- `npm test` runs the engine tests · `npm run build` creates a static build in `dist/`

## Show-day setup (recommended)
1. Extend the laptop display to the projector (Win + P → Extend).
2. On the host screen, click the **monitor icon** (top bar) to open the **Public display** window; drag it to the projector and click Fullscreen.
3. The host window keeps every control and secret; the public window only shows audience-safe content and updates live.
   Single screen? It still works — secrets are blurred until clicked — but blank the projector during the Mr White private reveal.

## Rounds
- **Round 1 · Kahoot** — click players in Kahoot finishing order, validate; points table is configurable (Settings → Kahoot).
- **Round 2 · Mr White** — 3 rounds, default pairs: Amortissement/Provisions, TikTok/LinkedIn, Cabinet/Entreprise.
  Private one-by-one reveal, clues, timed discussion, votes, elimination, Mr White's last guess.
  Points stay secret and are applied in one silent batch at the end; the public leaderboard only ever shows totals.
- **Round 3 · Headphones** — 110-word database. Teams = participants ÷ 2 (odd count → one player + non-scoring guest).
  "Lock teams & allocate words" shuffles the database and locks exactly 10 unique words per team before anyone plays;
  leftovers become the host-only **Stock d'imprévus** (Replace current word / Utiliser un mot de réserve / Restart sequence).
  If teams × 10 exceeds the database, locking is blocked and the host is told how many words to add.
  Keyboard: → or Space = Correct, ← or P = Pass.
- **Finale** — 3rd, 2nd, then champion reveal; export CSV/JSON; restart.
