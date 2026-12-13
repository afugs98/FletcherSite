# ODR Finder

A map of natural ice on public property, where skaters report what's open. React, TypeScript and Vite, with pins stored in Netlify Blobs. Product rules and the roadmap are in [CLAUDE.md](CLAUDE.md). Progress is in [status/StatusBoard.svg](status/StatusBoard.svg).

## Run it on your laptop

You need Node 24 or newer and access to this repo.

1. `git clone git@github.com:afugs98/FletcherSite.git`, then `cd FletcherSite`
2. `npm install`
3. `cp .env.example .env`, then paste in the local Mapbox token. Get it from Alec; it isn't in GitHub.
4. `npm run dev`, then open http://localhost:5173

Good to know:
- Keep port 5173. The local Mapbox token only allows certain ports.
- After changing `.env`, stop the server with Ctrl+C and start it again. Its automatic restart loses the pin storage.
- Pins you add locally stay on your laptop. They never reach the live site.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the site, its functions and local pin storage |
| `npm test` | Checks the report and spot rules |
| `npm run build` | Checks types and builds for production |
| `npm run board` | Redraws the status board from `status/board.json` |

## Where things are

| Path | What's there |
| --- | --- |
| `shared/spots.ts` | Rules used by both the site and the server: types, 4-hour limit, duplicate distance |
| `netlify/functions/` | The API that reads and saves spots |
| `netlify/lib/seeds.ts` | The spots the map starts with |
| `src/App.tsx`, `src/MapView.tsx`, `src/forms.tsx` | Lists and spot pages, the map, the forms |
| `src/styles.css` | The look. Colors and fonts are at the top |

## Going live on Netlify

Pushing to `main` deploys the site once it's connected.

1. Import this repo as a new Netlify project. Build settings come from `netlify.toml`.
2. Add the environment variable `VITE_MAPBOX_TOKEN` with the live token. It's built into the site, so if you add or change it after a deploy, deploy again.
3. Add the domain `odr.alecfuglem.com`.
4. Turn on form detection under Forms, then deploy again. Add an email notification for the `spot-problem` form.

The live token only works on the official address, so the map stays blank on Netlify's own `.netlify.app` and preview addresses. Preview deploys use separate test pins.
