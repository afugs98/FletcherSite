# ODR Finder

Map of natural ice on public property where people report what's open for skating. Owners: Fletcher (product) and Alec (hosting). Live address: odr.alecfuglem.com.

## Working agreements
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
