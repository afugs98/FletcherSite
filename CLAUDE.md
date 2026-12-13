# ODR Finder

Map of natural ice on public property where people report what's open for skating. Owners: Fletcher (product) and Alec (hosting). Live address: odr.alecfuglem.com.

## Where things stand (13 December 2026)
The MVP is live at https://odr.alecfuglem.com and was checked there: map, adding, reporting, editing, removing, restoring, and several reports saved at the same moment. Fletcher is taking over development on his own laptop. Nothing is half finished.

First time on a new laptop: follow "Run it on your laptop" in `README.md`. The local Mapbox token has to come from Alec.

Open items:
- "Near me" has not been confirmed with a real location on a phone.
- Fletcher has a stylesheet to add. Colors and fonts are variables at the top of `src/styles.css`.
- Netlify's "Powered by Netlify" badge shows on the site. Turning it off reportedly needs a paid plan; Alec decides. Keep map controls out of the bottom right corner, where it sits.
- Have a lawyer review the disclaimer before promoting the site widely.
- Fletcher wants to find more launch spots through skating forums. Check each against an official source before adding it to `netlify/lib/seeds.ts`, and never invent an open or closed status.

## Working agreements
- Every push to `main` goes live on its own in under a minute. Run `npm test` and `npm run build` first.
- Hosting, the domain and both Mapbox tokens are in Alec's accounts. Ask Alec for changes there.
- Commit and push to `main` often. Two people work on this from different laptops, so pull first and keep GitHub current.
- After each meaningful step, edit `status/board.json`, run `npm run board`, and commit both files. Alec keeps `status/StatusBoard.svg` open to follow along.
- Never commit `.env`. The Mapbox token is local only; the live one is in Netlify.

## Product rules (agreed with Fletcher)
- Spots are permanent. Reports (open / closed) expire after 4 hours at most; then the spot shows "no recent report".
- Renewing a report always makes the person recheck the details and pick a new end time. Never carry the old end time over.
- Say "reported open", never "safe". The posted-signage disclaimer shows on every spot and when reporting.
- Open is green, closed is red, no report is gray, each with its own icon. Brand colors are white, light blue and red. Colors only: no stars or other flag symbols.
- Natural ice on public property only. Private property needs a verification process (later).
- Every spot is visible to everyone. No invite-only spots, ever.
- Spots are labeled "community" or "official". Official is for verified governments (later).

## MVP limits (temporary)
- No accounts: anyone can add, edit or remove. Removing hides a spot; the data stays so it can be restored.
- Once accounts exist: only the creator, a verified land owner, or a site admin can remove a spot. Others report a problem for review (the report form was cut from the MVP on purpose).

## Later phases
Open the map on the user's own location (for now it opens on Denver and the foothills, with a "Near me" button); reporting a bad pin for review.

Accounts, favorites and alerts (email/phone); official pins for parks departments; pickup games, events and RSVPs; other sports in warm months; reservations (paid tier); phone app; minimum age and parent accounts.

## Technical notes
- Pins live in Netlify Blobs, one entry per spot. The live site uses the `spots` store; everything else uses `spots-test`. Saves are conditional and retried, so people reporting at once don't overwrite each other. Netlify's local emulator doesn't handle same-moment saves correctly; the live storage does.
- Spots in `seeds.ts` are only created if missing. Editing a seed there doesn't change a spot that already exists live.
- Removing a spot sets `removedAt`. To bring one back: `POST /api/spots/<id>/restore`.
- Writes are limited to 30 a minute per visitor.
- `VITE_MAPBOX_TOKEN` is built into the site, so changing it in Netlify needs a new deploy.
- Local dev must use port 5173 (the token allows 5173 and 4173). After editing `.env`, fully stop and restart `npm run dev`, or pins fail to load.
- Edge functions are switched off in `vite.config.ts` because they crashed the dev server with an older Deno. The site doesn't use them.
- The map can look blank in a hidden browser pane because drawing pauses. Bring it to the front before treating it as a bug.
