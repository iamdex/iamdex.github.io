// The tavern's site: two languages, a room that answers, a night to scrub through, the guests, and a walk.
/** Fill in when the apps are in the stores; until then they say "soon". */
const STORES = { 'App Store': null, 'Google Play': null };
const T = {
  it: {},
  en: {
    skip: 'Skip to content', brand: 'The Tavern', navRoom: 'The tavern', navNight: 'At night', navGuests: 'The guests', navTrip: 'The journey', play: 'Play',
    title: 'The Gobblins’ Tavern', lead: 'A haunted inn on the shell of a giant tortoise, with six little jelly monsters behind the bar.',
    playNow: 'Play now', playNote: 'In your browser, no sign-up',
    roomTitle: 'Come in, we are open', roomText: 'This is the tavern, and it works: touch the Gobblins to serve the guests, nudge the furniture to see who answers. Make enough of a racket and the party starts.',
    landAsk: 'Choose where to stop:',
    nightTitle: 'You sleep, they don’t', nightText: 'The tavern stays open with the game closed, for up to twelve hours. Move the moon and see who drops by.',
    guestsTitle: 'Twenty-four guests, none of them normal', guestsText: 'Everyone you meet goes in the album and makes you earn more, for ever. Light the candle: touch a shadow to find out who it is.',
    tripTitle: 'Then the tortoise wakes up', tripText: 'And the tavern leaves with it. You start again in a new land, but with Moons in your pocket: each one makes everything earn 10% more, for ever.',
    shotsTitle: 'The real thing', endTitle: 'The bar is yours', endText: 'Start in the browser. With an email you find the same tavern on your other devices.',
    other: 'The other Gobblins game', contact: 'Help and contact',
  },
};
const MORE = {
  it: {
    lands: ['La prima terra. Nebbia viola, candele e ragnatele: casa.', 'Radici, muschio e funghi che bisbigliano quando passi.', 'Ghiaccio ovunque. Il succo si serve a blocchetti.', 'Lava sotto il pavimento. Nessuno chiede mai il camino acceso.'],
    party: 'Festa! Tutto vale ×3', slept: (h) => (h === 0 ? 'Buonanotte…' : h >= 12 ? '12 ore: ora dorme anche Ciccio' : `${time(h)} di sonno`), soon: 'presto', who: 'Chi sarà?', touch: 'Tocca un’ombra qui sotto.', hours: 'Ore di sonno',
    shots: ['Servi e guadagna', 'Compra ed evolvi', 'Riempi l’album', 'Incassa al risveglio'], shadow: 'Ombra misteriosa',
  },
  en: {
    lands: ['The first land. Violet mist, candles and cobwebs: home.', 'Roots, moss and mushrooms that whisper as you pass.', 'Ice everywhere. Juice is served in cubes.', 'Lava under the floor. Nobody ever asks for the fire to be lit.'],
    party: 'Party! Everything pays ×3', slept: (h) => (h === 0 ? 'Good night…' : h >= 12 ? '12 hours: now Chubs is asleep too' : `${time(h)} of sleep`), soon: 'soon', who: 'Who could it be?', touch: 'Touch a shadow below.', hours: 'Hours of sleep',
    shots: ['Serve and earn', 'Buy and evolve', 'Fill the album', 'Wake up richer'], shadow: 'Mysterious shadow',
  },
};
const $ = (q) => document.querySelector(q);
const time = (h) => `${Math.floor(h)}h${h % 1 ? ` ${(h % 1) * 60}m` : ''}`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
for (const e of document.querySelectorAll('[data-t]')) T.it[e.dataset.t] ??= e.textContent;

let lang = localStorage.getItem('site.lang') ?? (navigator.language.startsWith('it') ? 'it' : 'en');
let land = 0;
let picked = -1;
const met = new Set();
const number = (n) => Math.floor(n).toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB');

// ── the cover: windows light up once the picture is there
for (const pic of document.querySelectorAll('.pic')) {
  const name = pic.dataset.cover;
  const { w, h, windows } = DATA.covers[name];
  // The one this screen does not show is not downloaded.
  if (getComputedStyle(pic).display === 'none') continue;
  const night = el('img', { src: `assets/${name}-night.webp`, alt: '' });
  pic.append(night);
  windows.forEach((b, n) => {
    const i = el('img', { src: `assets/${name}-window-${n + 1}.webp`, alt: '', className: 'win' });
    i.style.cssText = `left:${(b.x / w) * 100}%;top:${(b.y / h) * 100}%;width:${(b.w / w) * 100}%;height:${(b.h / h) * 100}%;--at:${0.5 + n * 0.24}s`;
    pic.append(i);
  });
  const light = el('img', { src: `assets/${name}-light.webp`, alt: '', className: 'awake' });
  light.style.setProperty('--at', '2s');
  pic.append(light);
  Promise.all([night.decode(), light.decode()]).catch(() => {}).then(() => $('#sky').classList.add('ready'));
}
addEventListener('scroll', () => $('#nav').classList.toggle('on', scrollY > 40), { passive: true });

// ── the room
const floor = $('#floor');
let coins = 0, taps = 0, party = 0;
const pct = (v, of) => `${(v / of) * 100}%`;
function place(node, { x, y, w, h, z }) {
  Object.assign(node.style, { left: pct(x, 900), top: pct(y, 1612), width: pct(w, 900), height: pct(h, 1612), zIndex: z });
  return node;
}
const replay = (node, name) => { node.classList.remove(name); void node.offsetWidth; node.classList.add(name); };
function tell(text) {
  const sign = $('#sign');
  sign.lastElementChild.textContent = text;
  sign.classList.add('down');
  clearTimeout(tell.id);
  tell.id = setTimeout(() => sign.classList.remove('down'), 3200);
}
function serve(node) {
  const pay = party > Date.now() ? 3 : 1;
  coins += pay;
  $('#coins').textContent = number(coins);
  replay(node, 'hop');
  const plus = el('span', { className: 'plus', textContent: `+${pay}` });
  plus.style.left = `${node.offsetLeft + node.offsetWidth / 2}px`;
  plus.style.top = `${node.offsetTop}px`;
  plus.onanimationend = () => plus.remove();
  floor.append(plus);
  taps += 1;
  if (taps % 20 === 0) {
    party = Date.now() + 8000;
    floor.classList.add('party');
    tell(MORE[lang].party);
    setTimeout(() => floor.classList.remove('party'), 8000);
  }
}
const bg = el('img', { className: 'bg', alt: '', src: 'assets/room-0.webp' });
floor.append(bg);
const props = DATA.stations.map((s, i) => {
  const b = place(el('button', { className: 'prop', type: 'button', tabIndex: -1 }, el('img', { alt: '', draggable: false })), s);
  floor.append(b);
  return b;
});
DATA.gobblins.forEach((g, i) => {
  const b = place(el('button', { className: 'gob', type: 'button' }, el('img', { alt: '', src: `assets/gobblin-${i}-2.webp`, draggable: false })), g);
  b.style.setProperty('--d', `${-i * 0.37}s`);
  floor.append(b);
});
// The pictures of the furniture have wide see-through edges that lie over the Gobblins: the touch goes to the nearest
// Gobblin under the finger, and to the furniture only when there is none. Clicks, so that scrolling serves nobody.
const gobs = [...floor.querySelectorAll('.gob')];
floor.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  // From the keyboard there is no finger.
  if (e.detail === 0) return button?.classList.contains('gob') && serve(button);
  const r = floor.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  const near = gobs
    .map((g) => ({ g, dx: Math.abs(x - g.offsetLeft - g.offsetWidth / 2) / (g.offsetWidth / 2 + 4), dy: Math.abs(y - g.offsetTop - g.offsetHeight * 0.55) / (g.offsetHeight / 2 + 4) }))
    .filter(({ dx, dy }) => dx < 1 && dy < 1)
    .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))[0];
  if (near) serve(near.g);
  else if (button) replay(button, 'lean');
});
function go(to) {
  land = to;
  bg.src = `assets/room-${land}.webp`;
  props.forEach((b, i) => { b.firstElementChild.src = `assets/station-${land}-${i}.webp`; if (!calm) replay(b, 'lean'); });
  drawLands();
}
function drawLands() {
  [...$('#lands').children].forEach((b, i) => { b.textContent = DATA[lang].lands[i]; b.setAttribute('aria-pressed', i === land); });
  $('#landText').textContent = MORE[lang].lands[land];
}
['#b48cff', '#8fd88a', '#8fd3ff', '#ff9a5c'].forEach((color, i) => {
  const b = el('button', { type: 'button', onclick: () => go(i) });
  b.style.setProperty('--land', color);
  $('#lands').append(b);
});

// ── the night
const VISITS = [0, 8, 3, 13, 10, 16, 23, 20];
for (const g of VISITS) $('#queue').append(el('img', { src: `assets/guest-${g}.webp`, alt: '', loading: 'lazy' }));
function sleep() {
  const h = Number($('#hours').value);
  const p = h / 12;
  $('.sleep').style.setProperty('--p', p);
  $('.sleep').style.setProperty('--up', Math.sin(Math.PI * p));
  $('#slept').textContent = MORE[lang].slept(h);
  $('#hours').setAttribute('aria-valuetext', MORE[lang].slept(h));
  $('#earned').textContent = number(h * 3600 * 214);
  [...$('#queue').children].forEach((i, n) => i.classList.toggle('in', h >= 1 + n * 1.5));
}
$('#hours').oninput = () => { sleep.touched = true; sleep(); };
// The first time it is seen, the night goes by on its own.
new IntersectionObserver(([e], io) => {
  if (!e.isIntersecting) return;
  io.disconnect();
  if (calm) { $('#hours').value = 8; return sleep(); }
  const from = performance.now();
  (function tick(now) {
    if (sleep.touched) return;
    const p = Math.min(1, Math.max(0, (now - from) / 2600));
    $('#hours').value = 8 * (1 - (1 - p) ** 3);
    sleep();
    if (p < 1) requestAnimationFrame(tick);
  })(from);
}, { threshold: 0.6 }).observe($('.sleep'));

// ── the guests
const RARE = ['#a596d6', '#6fd07b', '#6bb4ff', '#ffd23f'];
for (let g = 0; g < 24; g++) {
  const b = el('button', { type: 'button', onclick: () => { met.add(g); picked = g; drawGuests(); } }, el('img', { src: `assets/guest-${g}.webp`, alt: '', loading: 'lazy' }));
  b.style.setProperty('--rare', RARE[Math.floor(g / 6)]);
  $('#faces').append(b);
}
function drawGuests() {
  [...$('#faces').children].forEach((b, g) => {
    b.classList.toggle('met', met.has(g));
    b.setAttribute('aria-pressed', g === picked);
    b.setAttribute('aria-label', met.has(g) ? DATA[lang].guests[g].name : `${MORE[lang].shadow} ${g + 1}`);
  });
  const told = $('#told');
  const { name, story } = DATA[lang].guests[picked];
  const r = Math.floor(picked / 6);
  told.style.setProperty('--rare', RARE[r]);
  told.replaceChildren(el('img', { src: `assets/guest-${picked}.webp`, alt: '' }), el('div', {}, el('small', { textContent: DATA[lang].rarities[r] }), el('strong', { textContent: name }), el('p', { textContent: story })));
}
met.add(4); picked = 4;

// ── the journey: the road goes by at the pace of the tortoise's feet
for (const [i, g] of [0, 1, 2, 3, 4].entries()) {
  const img = el('img', { src: `assets/gobblin-${g}-1.webp`, alt: '', loading: 'lazy' });
  img.style.setProperty('--d', `${-i * 0.13}s`);
  $('#crew').append(img);
}
const layers = [...document.querySelectorAll('[data-pace]')].map((node) => ({ node, pace: Number(node.dataset.pace), round: 1 }));
function measure() {
  for (const l of layers) {
    l.round = l.node.clientHeight * Number(l.node.dataset.ratio);
    l.node.style.width = `calc(100% + ${Math.ceil(l.round)}px)`;
  }
}
measure();
addEventListener('resize', measure);
let road = 0, walking = false, lastT = 0;
function walk(t) {
  if (!walking) return;
  const dt = Math.min(50, t - lastT);
  lastT = t;
  road += (dt / 1000) * ($('.walker').clientWidth || 300) * 0.15;
 for (const l of layers) l.node.style.transform = `translate3d(${-((road * l.pace) % l.round)}px, 0, 0)`;
  requestAnimationFrame(walk);
}
new IntersectionObserver(([e]) => {
  const on = e.isIntersecting && !calm;
  $('#stage').classList.toggle('still', !on);
  if (on && !walking) { walking = true; lastT = performance.now(); requestAnimationFrame(walk); }
  else if (!on) walking = false;
}).observe($('#stage'));

// ── words
function speak() {
  document.documentElement.lang = lang;
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = T[lang][e.dataset.t] ?? T.it[e.dataset.t];
  document.title = lang === 'it' ? 'La Locanda dei Gobblins · Un idle game dark fantasy dal cuore tenero' : 'The Gobblins’ Tavern · A dark fantasy idle game with a soft heart';
  $('#lang').textContent = lang === 'it' ? 'EN' : 'IT';
  $('#lang').setAttribute('aria-label', lang === 'it' ? 'Switch to English' : 'Passa all’italiano');
  $('#hours').setAttribute('aria-label', MORE[lang].hours);
  [...floor.querySelectorAll('.gob')].forEach((b, i) => b.setAttribute('aria-label', DATA[lang].gobblins[i]));
  $('#coins').textContent = number(coins);
  drawLands(); sleep(); drawGuests();
  $('#strip').replaceChildren(...MORE[lang].shots.map((text, n) => el('figure', {}, el('img', { src: `assets/shot-${lang}-${n + 1}.webp`, alt: text, loading: 'lazy', width: 585, height: 1266 }), el('figcaption', { textContent: text }))));
  $('#stores').replaceChildren(...Object.entries(STORES).map(([name, href]) => (href ? el('a', { href, textContent: name }) : el('span', { textContent: `${name}: ${MORE[lang].soon}` }))));
}
$('#lang').onclick = () => { lang = lang === 'it' ? 'en' : 'it'; localStorage.setItem('site.lang', lang); speak(); };
go(0);
speak();
