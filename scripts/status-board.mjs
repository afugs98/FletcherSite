// Turns status/board.json into status/StatusBoard.svg. Run: npm run board
import { readFileSync, writeFileSync } from 'node:fs'
const b = JSON.parse(readFileSync('status/board.json', 'utf8'))
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const icon = (k, x, y, s = 1) => `<use href="#${k}" transform="translate(${x} ${y}) scale(${s})"/>`
const t = (x, y, s, cls, extra = '') => `<text x="${x}" y="${y}" class="${cls}" ${extra}>${esc(s)}</text>`
const when = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Denver' }).format(new Date())
const rowsH = 76 + b.rows.length * 44, needY = 372 + rowsH + 16
const footH = 50 + Math.max(b.needs.length, b.later.length) * 28, H = needY + footH + 32
const o = []
const card = (x, y, w, h) => o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" class="card"/>`)

o.push(t(32, 50, 'FLETCHER + ALEC', 'cap'), t(32, 86, 'ODR Finder', 'pri', 'font-size="30" font-weight="700"'))
for (let i = 0; i < 4; i++) o.push(`<use href="#star" transform="translate(${212 + i * 24} 76)"/>`)
const ring = { done: '#0aac23', next: '#41b6e6', wait: '#fbb315' }[b.pillState] ?? '#4d4d4d'
o.push(`<rect x="452" y="40" width="476" height="44" rx="22" fill="#212121" stroke="${ring}" stroke-width="1.5"/>`, icon(b.pillState, 478, 62), t(498, 67, b.pill, 'pri', 'font-size="15" font-weight="600"'))
o.push(t(928, 106, `Updated ${when} Denver`, 'sec', 'font-size="12" text-anchor="end"'))

card(32, 124, 896, 120); o.push(t(52, 150, 'PHASES', 'cap'))
const px = (i) => 120 + i * (720 / (b.phases.length - 1))
b.phases.slice(1).forEach(([, s], i) => o.push(`<line x1="${px(i)}" x2="${px(i + 1)}" y1="184" y2="184" stroke="${{ done: '#0aac23', next: '#41b6e6' }[s] ?? '#3a3a3a'}" stroke-width="3"/>`))
b.phases.forEach(([n, s, sub], i) => {
  o.push(`<circle cx="${px(i)}" cy="184" r="16" fill="#212121"/>`, icon(s, px(i), 184, 1.5))
  o.push(t(px(i), 220, n, 'pri', 'font-size="13" font-weight="600" text-anchor="middle"'), t(px(i), 236, sub, 'sec', 'font-size="11.5" text-anchor="middle"'))
})
b.tiles.forEach(([c, s, v, sub], i) => {
  const x = 32 + i * 228; card(x, 260, 212, 96)
  o.push(t(x + 20, 284, c, 'cap'), icon(s, x + 30, 316, 1.2), t(x + 50, 322, v, 'pri', 'font-size="18" font-weight="700"'), t(x + 20, 344, sub, 'sec', 'font-size="11"'))
})
card(32, 372, 896, rowsH); o.push(t(52, 398, 'WORK', 'cap'))
;[['done', 'Done'], ['next', 'Now'], ['wait', 'Needs you'], ['todo', 'Not started'], ['later', 'Later']].forEach(([k, l], i) => o.push(icon(k, 440 + i * 100, 394, 0.9), t(455 + i * 100, 398, l, 'sec', 'font-size="12"')))
const cx = [600, 690, 780, 870]
;['BUILD', 'TEST', 'GITHUB', 'LIVE'].forEach((h, i) => o.push(t(cx[i], 432, h, 'cap', 'text-anchor="middle"')))
b.rows.forEach(([n, sub, ...st], r) => {
  const y = 464 + r * 44
  o.push(`<line x1="52" x2="908" y1="${y - 22}" y2="${y - 22}" stroke="#2f2f2f"/>`, t(52, y - 3, n, 'pri', 'font-size="14.5" font-weight="600"'), t(52, y + 14, sub, 'sec', 'font-size="11.5"'))
  st.forEach((s, i) => o.push(icon(s, cx[i], y)))
})
card(32, needY, 440, footH); o.push(t(52, needY + 26, 'NEEDS YOU', 'cap'))
if (!b.needs.length) o.push(icon('done', 62, needY + 54), t(82, needY + 59, 'Nothing right now', 'pri', 'font-size="14"'))
b.needs.forEach((s, i) => o.push(icon('wait', 62, needY + 52 + i * 28), t(82, needY + 57 + i * 28, s, 'pri', 'font-size="14"')))
card(488, needY, 440, footH); o.push(t(508, needY + 26, 'LATER PHASES', 'cap'))
b.later.forEach((s, i) => o.push(icon('later', 518, needY + 52 + i * 28), t(538, needY + 57 + i * 28, s, 'pri', 'font-size="14"')))
const star = Array.from({ length: 12 }, (_, i) => { const a = (i * Math.PI) / 6, r = i % 2 ? 4 : 10; return `${(Math.sin(a) * r).toFixed(2)},${(-Math.cos(a) * r).toFixed(2)}` }).join(' ')

writeFileSync('status/StatusBoard.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 ${H}" width="960" height="${H}" role="img" aria-labelledby="t d">
<title id="t">ODR Finder status board</title><desc id="d">${esc(b.pill)}. ${esc(b.needs.length ? 'Needs you: ' + b.needs.join('; ') : 'Nothing needs you right now')}.</desc>
<!-- Generated from board.json by scripts/status-board.mjs. Edit the JSON, not this file. -->
<style>text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}.cap{font-size:11px;font-weight:600;letter-spacing:1.4px;fill:#9c9c9c}.pri{fill:#efefef}.sec{fill:#9c9c9c}.card{fill:#212121;stroke:#2f2f2f}</style>
<defs>
<g id="done"><circle r="9" fill="#0aac23"/><path d="M-4 .5L-1.2 3.3L4.2-2.6" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
<g id="next"><circle r="9" fill="#191919" stroke="#41b6e6" stroke-width="2.5"/><path d="M-2.4-4L4 0L-2.4 4Z" fill="#41b6e6"/></g>
<g id="todo"><circle r="8" fill="none" stroke="#5a5a5a" stroke-width="2"/></g>
<g id="later"><circle r="8" fill="none" stroke="#5a5a5a" stroke-width="2" stroke-dasharray="3 3"/></g>
<g id="wait"><circle r="10" fill="#fbb315"/><path d="M0-5V1.2" stroke="#191919" stroke-width="2.4" stroke-linecap="round"/><circle cy="4.6" r="1.4" fill="#191919"/></g>
<polygon id="star" points="${star}" fill="#e4002b"/>
</defs>
<rect width="960" height="${H}" rx="18" fill="#191919"/>
${o.join('\n')}
</svg>
`)
