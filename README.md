# Query Pulse Practice

Practice SQL and Linux/DevOps on your phone, straight from the Instagram bio link.
Everything runs **in the browser**: SQL uses [sql.js](https://sql.js.org) (SQLite
compiled to WebAssembly), and the terminal is a scripted simulator. No backend,
no accounts, no running cost.

- 20 SQL challenges (beginner → window functions), each with a sample schema,
  editor, results table and automatic answer check
- 5 simulated on-call terminal scenarios (disk full, CPU hog, nginx down,
  permissions, Docker port conflict). Nothing actually executes.
- Spanish by default, English toggle
- Progress saved in `localStorage` (per device)
- Mobile-first layout

![screens](docs/screenshots/2-sql-challenge-es.jpg)

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
```

`index.html` can't be opened directly from disk (the WebAssembly file needs an
HTTP server); use `npm run dev`, or `npm run build && npm run preview`.

## Check every challenge

```bash
npm test
```

For each SQL challenge this runs the reference solution, makes sure it passes the
checker (also wrapped and re-ordered), makes sure a known-wrong query is rejected
and that the starter code doesn't already pass. Every terminal scenario is played
through with its solution commands.

## How answers are checked

`src/check.js` runs the user's SQL and the reference solution on two fresh copies
of the schema and compares the rows. Column names are ignored (any alias works),
numbers are compared to 2 decimals, and row order only matters when the
challenge sets `ordered: true`.

## Add content

- SQL challenge: add an object to `src/data/challenges.js` (both `es` and `en`
  texts, `solution`, a plausible `wrong` query). Schemas live in
  `src/data/schemas.js`.
- Terminal scenario: add to `src/data/scenarios.js`. Each step has a goal, a
  hint, `accept` regexes and the output to print.
- Run `npm test`.

## Deploy to GitHub Pages (free)

1. Create an empty repo on GitHub, e.g. `querypulse-app` (public repos get
   Pages for free).
2. Push this folder:
   ```bash
   git remote add origin git@github.com:<your-user>/querypulse-app.git
   git push -u origin main
   ```
3. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub
   Actions**.
4. The workflow in `.github/workflows/deploy.yml` tests, builds and publishes on
   every push to `main`. The site appears at
   `https://<your-user>.github.io/querypulse-app/`.
5. Put that link in the Instagram bio (optionally with `?utm_source=instagram`
   so you can tell traffic apart later).

The build uses relative paths (`base: './'` in `vite.config.js`), so it works
under any sub-path or custom domain without changes.

## Later: App Store / Google Play

The app is a static bundle, so it can be wrapped with
[Capacitor](https://capacitorjs.com) (`npx cap add ios` / `android`, pointing
`webDir` at `dist`). Premium content would need a paywall (e.g. in-app
purchases via RevenueCat) — not part of this MVP.
