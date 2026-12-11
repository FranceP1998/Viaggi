'use strict';
/* =====================================================================
   NUCLEO: dati, utilità, icone, geografia e salvataggio su Google Drive.
   Tutti i viaggi stanno in un unico oggetto S, salvato nel browser
   (localStorage) e, se collegato, anche su Drive tramite Apps Script.
   ===================================================================== */

const KEY = 'viaggi-v1';
const UIKEY = 'viaggi-ui-v1';
const ROUTEKEY = 'viaggi-routes-v1';

/* ---------- moduli attivabili per ogni viaggio ---------- */
const MODULES = [
  { id: 'itin',      name: 'Itinerario',           ic: 'cal',      def: true,  desc: 'Giorno per giorno: scaletta oraria, descrizioni, tappe.' },
  { id: 'extras',    name: 'Esperienze facoltative', ic: 'star',   def: false, desc: 'Attività e alternative a scelta: cambiano programma, giorni e costi.' },
  { id: 'flights',   name: 'Voli',                 ic: 'plane',    def: false, desc: 'Confronta le offerte per ogni tratta e scegli la migliore.' },
  { id: 'transport', name: 'Treni, bus e altro',   ic: 'train',    def: false, desc: 'Biglietti di treni, bus, traghetti, noleggi, transfer.' },
  { id: 'stays',     name: 'Alloggi',              ic: 'bed',      def: false, desc: 'Hotel e case: date, notti, prezzo, prenotazione.' },
  { id: 'costs',     name: 'Costi',                ic: 'wallet',   def: true,  desc: 'Spese, valute, pagato e da pagare, totale a testa.' },
  { id: 'book',      name: 'Da prenotare',         ic: 'ticket',   def: true,  desc: 'Cosa prenotare, entro quando, a che punto sei.' },
  { id: 'map',       name: 'Mappa',                ic: 'map',      def: false, desc: 'Le tappe dell’itinerario sulla mappa, con i mezzi.' },
  { id: 'elev',      name: 'Altimetria',           ic: 'mountain', def: false, desc: 'Profilo delle quote lungo il viaggio.' },
  { id: 'km',        name: 'Km e tempi',           ic: 'route',    def: false, desc: 'Chilometri e ore di spostamento per ogni giorno.' },
  { id: 'packing',   name: 'Valigia',              ic: 'bag',      def: false, desc: 'Lista di cose da portare, da spuntare.' },
  { id: 'links',     name: 'Link e documenti',     ic: 'link',     def: false, desc: 'Siti ufficiali, conferme, numeri utili.' }
];
const MOD = Object.fromEntries(MODULES.map(m => [m.id, m]));

const MODES = { car: 'Auto', bus: 'Bus', train: 'Treno', plane: 'Aereo', boat: 'Barca', foot: 'A piedi', bike: 'Bici' };
const MODE_STYLE = {
  plane: { color: '#B83D6A', weight: 2.5, dashArray: '6 8' },
  boat:  { color: '#1D7390', weight: 3.5, dashArray: '1 7', lineCap: 'round' },
  train: { color: '#17272F', weight: 3, dashArray: '10 5 2 5' },
  bus:   { color: '#1D7390', weight: 4, opacity: .85 },
  car:   { color: '#17272F', weight: 3, opacity: .85 },
  foot:  { color: '#586870', weight: 2 },
  bike:  { color: '#2F7D4F', weight: 2.5, dashArray: '4 4' }
};
const SPEED = { plane: 700, car: 70, bus: 55, train: 85, boat: 25, foot: 4.5, bike: 15 };   // km/h indicativi
const DETOUR = { plane: 1, boat: 1.15, train: 1.2, car: 1.3, bus: 1.3, foot: 1.3, bike: 1.3 };  // da linea d'aria a strada
const KINDS = { visit: 'Visita', act: 'Attività', free: 'Tempo libero', move: 'Spostamento', flight: 'Volo', food: 'Pasto', sleep: 'Notte', tip: 'Nota' };
const TRANSPORT_TYPES = { train: 'Treno', bus: 'Bus', boat: 'Traghetto / barca', car: 'Auto a noleggio', taxi: 'Taxi / transfer', other: 'Altro' };
const BOOK_STATUS = { todo: 'Da prenotare', booked: 'Prenotato', paid: 'Prenotato e pagato' };
const BOOK_CATS = ['Attività', 'Ingressi'];            // le spese di queste categorie compaiono anche in "Da prenotare"
const COST_CATS = ['Voli', 'Trasporti', 'Carburante', 'Alloggi', 'Attività', 'Ingressi', 'Pasti', 'Assicurazioni', 'Shopping', 'Altro'];
const REGION_COLORS = ['#4F6A86', '#C48A1F', '#9B3F55', '#1D7390', '#3F7F5B', '#7A5BA6', '#B8603A', '#5E7F2A', '#B83D6A', '#6B7480'];
const TRIP_COLORS = ['#1D7390', '#9B3F55', '#3F7F5B', '#C48A1F', '#7A5BA6', '#4F6A86', '#B8603A', '#B83D6A'];

/* ---------- icone (stile lineare, sobrio) ---------- */
const ICONS = {
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  plane: '<path d="M12 3c.8 0 1.5.9 1.5 2v5l8 4.5v2l-8-2.2v4l2.2 1.7v1.5L12 20.5l-3.7 1V20l2.2-1.7v-4l-8 2.2v-2l8-4.5V5c0-1.1.7-2 1.5-2z"/>',
  car: '<path d="M3.5 16.5v-3.8c0-.5.1-1 .3-1.4l1.8-3.7c.3-.6.9-1 1.6-1h9.6c.7 0 1.3.4 1.6 1l1.8 3.7c.2.4.3.9.3 1.4v3.8"/><path d="M3.5 16.5h2M9.5 16.5h5M18.5 16.5h2M4 11.2h16"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>',
  taxi: '<path d="M3.5 16.5v-3.8c0-.5.1-1 .3-1.4l1.8-3.7c.3-.6.9-1 1.6-1h9.6c.7 0 1.3.4 1.6 1l1.8 3.7c.2.4.3.9.3 1.4v3.8"/><path d="M9.5 4.5V3h5v1.5M3.5 16.5h2M9.5 16.5h5M18.5 16.5h2"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>',
  bus: '<rect x="5" y="3.5" width="14" height="14" rx="2.5"/><path d="M5 12h14M7.5 17.5V20M16.5 17.5V20"/><circle cx="8.6" cy="14.8" r=".7" fill="currentColor"/><circle cx="15.4" cy="14.8" r=".7" fill="currentColor"/>',
  train: '<rect x="6" y="3" width="12" height="14" rx="3.5"/><path d="M6 11h12M8 21l2.2-4M16 21l-2.2-4"/><circle cx="9.5" cy="14.2" r=".7" fill="currentColor"/><circle cx="14.5" cy="14.2" r=".7" fill="currentColor"/>',
  boat: '<path d="M12 3v13.5M12 4.5 18 14.5h-6"/><path d="M3 17.5h18l-2.6 3.5H5.6z"/>',
  foot: '<circle cx="13.5" cy="4.5" r="1.7"/><path d="M13 8.2l-3 2.4-.6 3.1M13 8.2l2.4 3.4 2.6.6M12.2 12.2l-1.6 3.6L8.5 20M12.8 12.6l2 3.2.6 4.2"/>',
  bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-7h5l3 7M10 9l3 7M9 6h3"/>',
  other: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  moon: '<path d="M20 14.2A8 8 0 1 1 9.8 4a6.3 6.3 0 0 0 10.2 10.2z"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  bed: '<path d="M3 18V7M3 14h18v4M21 14v-2.5a2.5 2.5 0 0 0-2.5-2.5H11v5"/><circle cx="7" cy="11" r="1.6"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3"/><rect x="4" y="8" width="16" height="11" rx="2"/><circle cx="16" cy="13.5" r="1"/>',
  ticket: '<path d="M4 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v1.5h16V16a2 2 0 0 1 0-4v0a2 2 0 0 0 0-4V6.5H4z"/><path d="M10 7v10" stroke-dasharray="2 2"/>',
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
  mountain: '<path d="M2.5 19 9 7l4 7 2.5-4 6 9z"/>',
  route: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16"/>',
  bag: '<rect x="5" y="8" width="14" height="12" rx="2"/><path d="M9 8V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V8M5 13h14"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.5 10.5v6M13.5 10.5v6"/>',
  up: '<path d="M6 14l6-6 6 6"/>',
  down: '<path d="M6 10l6 6 6-6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  home: '<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M5 16V6a2 2 0 0 1 2-2h8"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  pin: '<path d="M12 21s6.5-5.8 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.2 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.2"/>',
  flag: '<path d="M6 21V4M6 5h11l-2 4 2 4H6"/>'
};
const icon = (name, size = 18) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.other}</svg>`;

/* ---------- utilità ---------- */
const clone = o => JSON.parse(JSON.stringify(o));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nfp = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 });
const CAR_RETURN_BUFFER = 45;                                     // minuti di anticipo alla riconsegna dell'auto
const WAKE_HOTEL = 30, WAKE_OUT = 45;                              // minuti di sveglia prima della colazione (in hotel / fuori) e prima della prima attività
const nf0 = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0 });
const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
const has = v => v !== '' && v != null && !isNaN(+v);
function money(cur, a, dec) {
  if (a == null || isNaN(a)) return '–';
  try { return new Intl.NumberFormat('it-IT', { style: 'currency', currency: cur || 'EUR', minimumFractionDigits: dec == null ? 0 : dec, maximumFractionDigits: dec == null ? 0 : dec }).format(a); }
  catch (e) { return nfp.format(a) + ' ' + cur; }
}
const eur = (a, dec) => money('EUR', a, dec);

const parseISO = s => { if (!s) return null; const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
const isoDate = d => d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : '';
const addDays = (d, n) => d ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + n) : null;
const daysBetween = (a, b) => Math.round((b - a) / 86400000);
const today = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
const fmtDate = d => d ? d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
const fmtDateShort = d => d ? d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : '';
const fmtDateLong = d => d ? d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const fmtDT = s => { if (!s) return ''; const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); };
const fmtMin = m => m == null || isNaN(m) ? '–' : (m >= 60 ? Math.floor(m / 60) + ' h ' + String(Math.round(m % 60)).padStart(2, '0') : Math.round(m) + ' min');
function parseDur(s) {                      // "14:30", "14h 30", "2.5" -> minuti
  if (s == null || s === '') return null;
  const t = String(s).trim().toLowerCase();
  let m = t.match(/^(\d+)\s*[:h]\s*(\d{1,2})?\s*m?$/);
  if (m) return +m[1] * 60 + (+m[2] || 0);
  const n = num(t); return n == null ? null : Math.round(n * 60);
}
function setPath(o, path, v) { const p = path.split('.'); let t = o; for (let i = 0; i < p.length - 1; i++) { if (t[p[i]] == null) t[p[i]] = {}; t = t[p[i]]; } t[p[p.length - 1]] = v; }
function getPath(o, path) { return path.split('.').reduce((a, k) => a == null ? a : a[k], o); }
const sum = (a, f) => a.reduce((x, y) => x + (f ? f(y) : y), 0);
const regionColor = (t, name) => {
  if (!name) return '#6B7480';
  const names = [...new Set(t.days.map(d => (d.region || '').trim()).filter(Boolean))];
  const i = names.indexOf(name.trim()); return REGION_COLORS[(i < 0 ? 0 : i) % REGION_COLORS.length];
};
function hav(a, b) {
  const R = 6371, rad = x => x * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* ---------- stato ---------- */
const DEFAULT = { v: 1, trips: [], rates: {}, ratesTs: null, gone: [] };
function newTrip(o = {}) {
  const modules = {}; MODULES.forEach(m => { modules[m.id] = o.modules ? !!o.modules[m.id] : m.def; });
  return {
    id: uid(), name: o.name || 'Nuovo viaggio', start: o.start || '', end: o.end || '', people: o.people || 2,
    color: o.color || TRIP_COLORS[Math.floor(Math.random() * TRIP_COLORS.length)],
    curs: ['EUR'], rateOv: {}, done: null, idea: false, intro: '', modules, extras: [],
    days: [], costs: [], book: [], flights: { legs: [] }, transport: [], stays: [], packing: [], links: [], route: {}, tz: {}
  };
}
function fixOpt(t, o) {                    // porta le offerte vecchie (un solo prezzo) al nuovo modello a tariffe
  if (!Array.isArray(o.fares)) {
    const p = num(o.price), pp = p == null ? '' : (o.scope === 'sh' ? +(p / Math.max(1, t.people || 1)).toFixed(2) : p);
    o.fares = [{ id: uid(), name: 'Standard', price: pp, incCabin: o.cabin !== false, incHold: !!o.hold, incSeat: false, addCabin: '', addHold: o.holdFee == null ? '' : o.holdFee, addSeat: '', incl: '' }];
  }
  if (!Array.isArray(o.via)) { o.via = []; if (o.stops) o.notes = (o.notes ? o.notes + '\n' : '') + 'Scali: ' + o.stops; }
  o.nstops = o.via.length; if (o.fare === undefined) o.fare = '';
  if (!o.status || o.status === 'paid') o.status = o.status === 'paid' ? 'booked' : 'todo';
}
function fixTrip(t) {
  const d = newTrip(); d.id = t.id || d.id;
  for (const k in d) if (t[k] === undefined) t[k] = d[k];
  for (const m of MODULES) if (t.modules[m.id] === undefined) t.modules[m.id] = m.def;
  if (!t.curs.includes('EUR')) t.curs.unshift('EUR');
  if (!t.flights.legs) t.flights.legs = [];
  t.flights.legs.forEach(l => {
    l.want = l.want || { cabin: '', hold: '', seat: '' };
    if (l.needHold && l.want.hold === '') l.want.hold = t.people;      // vecchio "mi serve la stiva"
    l.opts.forEach(o => fixOpt(t, o));
  });
  t.stays.forEach(x => { if (x.freeCancel === undefined) x.freeCancel = !!x.cancelBy; });   // prima la scadenza bastava a segnarla
  if (t.done === false && !t.idea) t.done = null;                    // “In programma” ora diventa “Fatto” da solo dopo il ritorno
  t.days.forEach(x => { x.items = x.items || []; x.stops = x.stops || []; sortItems(x); });
  t.extras.forEach(e => { e.fx = e.fx || []; e.fx.forEach(f => { f.hide = f.hide || {}; f.drop = f.drop || {}; f.adds = f.adds || []; f.costs = f.costs || []; }); });
  return t;
}
function normalize(s) {
  s = Object.assign(clone(DEFAULT), s || {});
  s.trips = (s.trips || []).map(fixTrip);
  return s;
}
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) return normalize(s); } catch (e) { /* stato non leggibile: si riparte da zero */ }
  return normalize({});
}
function loadUI() {
  try { const u = JSON.parse(localStorage.getItem(UIKEY)); if (u) return Object.assign({ tab: {}, open: {}, flt: {} }, u); } catch (e) { /* ignora */ }
  return { tab: {}, open: {}, flt: {} };
}
let S = load();
let UI = loadUI();
const saveUI = () => { try { localStorage.setItem(UIKEY, JSON.stringify(UI)); } catch (e) { /* ignora */ } };
/* Ogni viaggio ricorda quando è stato modificato l'ultima volta (mod): serve a unire le modifiche di due dispositivi senza perdere niente. */
let REV = 0, SNAP = {};
const tripSig = t => JSON.stringify(t, (k, v) => k === 'mod' ? undefined : v);
function snapAll() { SNAP = {}; S.trips.forEach(t => { SNAP[t.id] = tripSig(t); }); }
snapAll();
function save() {
  REV++; const now = Date.now();
  S.trips.forEach(t => { const g = tripSig(t); if (SNAP[t.id] !== g) { SNAP[t.id] = g; t.mod = now; } });
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage pieno o bloccato */ }
  schedulePush();
}
const tripById = id => S.trips.find(t => t.id === id);

/* ---------- date e stato di un viaggio ---------- */
const startDate = t => parseISO(t.start);
/* ---------- esperienze facoltative: il viaggio "effettivo" ----------
   Gli extra scelti cambiano il programma (voci aggiunte o tolte, testo), i giorni che compaiono e i costi.
   eff(t) restituisce una copia di lavoro del viaggio con tutto già applicato: le schede in sola lettura e i calcoli usano quella.
   Ogni giorno effettivo ricorda dove sta nel viaggio vero (_p), per poterlo modificare. */
const extraOn = (t, id) => !!(t.extras || []).find(x => x.id === id && x.on);
const dayShown = (t, d) => !(d.showWith && !extraOn(t, d.showWith)) && !(d.hideWith && extraOn(t, d.hideWith));
function buildEff(t) {
  const act = (t.extras || []).filter(e => e.on), days = [];
  t.days.forEach((d, ri) => {
    if (!dayShown(t, d)) return;
    let items = d.items, desc = d.desc;
    act.forEach(e => (e.fx || []).forEach(f => {
      if (f.day !== d.id) return;
      if (items === d.items) items = d.items.slice();
      items = items.filter(i => !(f.hide || {})[i.id]);
      (f.adds || []).forEach(a => {
        const it = { ...a, _x: e.title }; delete it.after;
        if (a.after === '__first') items.unshift(it);
        else { const ix = a.after ? items.findIndex(i => i.id === a.after) : -1; if (ix < 0) items.push(it); else items.splice(ix + 1, 0, it); }
      });
      if (f.desc) desc = (desc ? desc + '\n\n' : '') + f.desc;
    }));
    days.push({ ...d, items, desc, _p: 'days.' + ri });
  });
  const shown = new Set(days.map(d => d.id)), known = new Set(t.days.map(d => d.id)), drop = new Set();
  act.forEach(e => (e.fx || []).forEach(f => { for (const k in f.drop || {}) if (f.drop[k]) drop.add(k); }));
  const costs = t.costs.filter(c => !drop.has(c.id) && (!c.day || shown.has(c.day) || !known.has(c.day)));
  act.forEach(e => (e.fx || []).forEach(f => { if (shown.has(f.day)) (f.costs || []).forEach(c => costs.push(c)); }));
  return { ...t, days, costs, _eff: true, _real: t };
}
const EFFC = new WeakMap();
function eff(t) {
  if (t._eff || (!(t.extras || []).length && !t.days.some(d => d.showWith || d.hideWith))) return t;
  const c = EFFC.get(t); if (c && c.rev === REV) return c.e;
  const e = buildEff(t); EFFC.set(t, { rev: REV, e }); return e;
}
const isIdea = t => t.idea === true && t.done !== true;
function endDate(t) {
  t = eff(t);
  const s = startDate(t);
  if (s && t.days.length) return addDays(s, t.days.length - 1);
  return parseISO(t.end) || s;
}
const dayDate = (t, i) => { const s = startDate(t); return s ? addDays(s, i) : null; };
const nDays = t => { t = eff(t); return t.days.length || (startDate(t) && parseISO(t.end) ? daysBetween(startDate(t), parseISO(t.end)) + 1 : 0); };
function isPast(t) {
  if (t.done === true) return true;
  if (t.done === false) return false;
  const e = endDate(t); return !!e && e < today();
}
function rangeText(t) {
  const s = startDate(t), e = endDate(t);
  if (!s) return 'Date da decidere';
  if (!e || +e === +s) return fmtDateLong(s);
  const sameY = s.getFullYear() === e.getFullYear();
  return (sameY ? fmtDateShort(s) : fmtDateLong(s)) + ' – ' + fmtDateLong(e);
}

/* ---------- cambi ---------- */
const rateOf = (t, cur) => cur === 'EUR' ? 1 : ((t.rateOv && t.rateOv[cur]) || S.rates[cur] || null);
const toEur = (t, cur, a) => a / (rateOf(t, cur) || 1);
async function fetchRates(silent) {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/EUR');
    const j = await r.json();
    if (j.result === 'success' && j.rates) {
      S.rates = j.rates; S.ratesTs = new Date().toISOString();
      save(); if (!silent) { render(); toast('Cambi aggiornati'); } else softRender();
      return true;
    }
    throw new Error('risposta non valida');
  } catch (e) { if (!silent) toast('Non riesco ad aggiornare i cambi: uso gli ultimi salvati'); return false; }
}
function lockRates(t) {                    // congela il cambio attuale per le valute del viaggio
  t.curs.filter(c => c !== 'EUR').forEach(c => { if (!t.rateOv[c] && S.rates[c]) t.rateOv[c] = +S.rates[c].toFixed(4); });
}

/* ---------- luoghi, quote, strade ---------- */
async function geocode(q) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=it&q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function elevationAt(lat, lng) {
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lng}`);
    const j = await r.json(); const v = j.elevation && j.elevation[0];
    return v == null ? null : Math.round(v);
  } catch (e) { return null; }
}
const geoCache = () => { try { return JSON.parse(localStorage.getItem(ROUTEKEY)) || {}; } catch (e) { return {}; } };
async function roadRoute(a, b) {          // percorso stradale da OSRM (servizio pubblico), ricordato nel browser
  const key = legKey(a, b, 'car');
  const c = geoCache();
  if (c[key]) return c[key];
  const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=simplified&geometries=geojson`;
  const r = await fetch(url); const j = await r.json();
  if (!j.routes || !j.routes[0]) throw new Error('nessun percorso');
  const rt = j.routes[0];
  const out = { km: rt.distance / 1000, min: rt.duration / 60, line: rt.geometry.coordinates.map(p => [+p[1].toFixed(4), +p[0].toFixed(4)]) };
  const keys = Object.keys(c); if (keys.length > 250) delete c[keys[0]];
  c[key] = out;
  try { localStorage.setItem(ROUTEKEY, JSON.stringify(c)); } catch (e) { /* cache piena */ }
  return out;
}
const hasLL = s => has(s.lat) && has(s.lng) && s.lat !== '' && s.lng !== '';
const legKey = (a, b, mode) => `${mode === 'bus' ? 'car' : mode}|${(+a.lat).toFixed(3)},${(+a.lng).toFixed(3)}|${(+b.lat).toFixed(3)},${(+b.lng).toFixed(3)}`;

function softRender() {                    // ridisegna solo se non si sta scrivendo in un campo
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (typeof render === 'function') render();
}

/* ---------- avvisi ---------- */
function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.body.appendChild(t); setTimeout(() => t.remove(), 2800);
}

/* ---------- salvataggio condiviso su Google Drive (Apps Script) ---------- */
let SB = null;           // { url, code }: da config.js oppure inseriti dalle impostazioni
function sbConfig() {
  const c = (typeof DRIVE_SYNC !== 'undefined' && DRIVE_SYNC) || {};
  const url = (c.url && c.url.indexOf('https://') === 0) ? c.url : (S.sync && S.sync.url) || '';
  const code = c.code || (S.sync && S.sync.code) || '';
  SB = url ? { url, code, fromFile: !!(c.url && c.url.indexOf('https://') === 0) } : null;
  return SB;
}
let pushTimer = null;
const canSync = () => !!(sbConfig() && SB.code && S.sync && S.sync.code === SB.code);
const payload = () => { const p = clone(S); delete p.sync; return p; };
async function api(action, body) {
  // Testo semplice: così il browser non fa la richiesta preliminare che gli script Google non gestiscono.
  const r = await fetch(SB.url, { method: 'POST', body: JSON.stringify({ action, ...body }) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const txt = await r.text();
  try { return JSON.parse(txt); } catch (e) { throw new Error('risposta non valida'); }
}
function adopt(remote, version) {
  const sync = S.sync;
  S = normalize(remote); S.sync = { ...sync, version, status: 'ok', ts: Date.now() }; snapAll();
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignora */ }
}
function humanErr(m) {
  m = String(m || '');
  if (/codice errato/.test(m)) return 'lo script è già legato a un altro codice (nelle proprietà dello script cancella CODICE, VERSIONE e FILE_ID: vedi README)';
  if (/risposta non valida/.test(m)) return 'lo script non risponde come dovrebbe: controlla che la distribuzione sia su “Chiunque” e di avere incollato l’indirizzo /exec';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'non riesco a raggiungere lo script (connessione assente o accesso bloccato)';
  if (/Authorization|permission|autorizz/i.test(m)) return 'lo script non ha l’autorizzazione per Drive: riesegui la distribuzione e autorizza l’accesso';
  return m;
}
function syncText() {
  if (!sbConfig()) return 'Non collegato: i viaggi restano solo su questo dispositivo.';
  if (S.sync && S.sync.err) return 'Non collegato: ' + humanErr(S.sync.err) + '.';
  if (!S.sync || !S.sync.code) return 'Collegamento in corso…';
  if (S.sync.status === 'offline') return 'Non riesco a raggiungere Drive: riprovo da solo. Le modifiche sono salvate qui.' + (S.sync.lastErr ? ' (' + humanErr(S.sync.lastErr) + ')' : '');
  return S.sync.ts ? 'Salvato su Drive alle ' + new Date(S.sync.ts).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) + '.' : 'Collegato a Drive.';
}
function paintSync() {
  document.querySelectorAll('[data-syncstat]').forEach(el => { el.textContent = syncText(); });
}
function schedulePush() {
  if (!canSync()) return;
  clearTimeout(pushTimer); pushTimer = setTimeout(() => { pushTimer = null; push(); }, 1200);
}
/* unisce i dati di questo dispositivo con quelli su Drive: per ogni viaggio vince la modifica più recente, nessun viaggio si perde */
function mergeData(loc, rem) {
  const out = normalize(clone(rem)), gone = [...new Set([...(loc.gone || []), ...(rem.gone || [])])];
  loc.trips.forEach(lt => {
    const i = out.trips.findIndex(x => x.id === lt.id);
    if (i < 0) { if (!gone.includes(lt.id)) out.trips.push(lt); }
    else if ((lt.mod || 0) >= (out.trips[i].mod || 0)) out.trips[i] = lt;
  });
  out.trips = out.trips.filter(t => !gone.includes(t.id)); out.gone = gone;
  return out;
}
let pushing = false;
async function push() {
  if (!canSync()) return;
  if (pushing) return;                                              // un salvataggio è già in corso: alla fine ne parte un altro con tutto
  pushing = true; clearTimeout(pushTimer); pushTimer = null;      // (le modifiche fatte durante il salvataggio le rimanda il ciclo qui sotto)
  try {
    for (let i = 0; i < 5; i++) {
      const sent = REV;
      const res = await api('save', { code: S.sync.code, data: payload(), base: S.sync.version || 0 });
      if (res.ok) {
        S.sync.version = res.version; S.sync.status = 'ok'; S.sync.ts = Date.now(); S.sync.lastErr = '';
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignora */ }
        if (REV === sent) break;                                    // nel frattempo hai modificato altro: lo mando subito
      } else if (res.conflict) {                                    // su Drive c'è una versione più nuova: unisco senza perdere le tue modifiche
        const sync = S.sync; S = mergeData(S, res.data); S.sync = { ...sync, version: res.version, status: 'ok' }; snapAll();
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignora */ }
        render(); toast('Ho unito le modifiche fatte da un altro dispositivo');
      } else { toast('Salvataggio su Drive non riuscito' + (res.error ? ': ' + res.error : '')); break; }
    }
  } catch (e) { if (S.sync) { S.sync.status = 'offline'; S.sync.lastErr = e.message; } }
  pushing = false;
  if (pushTimer === null && S.sync && S.sync.status === 'offline') schedulePush2();
  paintSync();
}
function schedulePush2() { clearTimeout(pushTimer); pushTimer = setTimeout(() => { pushTimer = null; push(); }, 20000); }       // senza rete riprova da solo
async function pull(silent) {
  if (!canSync() || pushTimer || pushing) return;
  const a = document.activeElement;
  if (silent && a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;     // non interrompere chi sta scrivendo
  if (silent && document.querySelector('dialog[open]')) return;               // né chi ha una scheda aperta
  const rev0 = REV;
  try {
    const v = await api('ver', { code: S.sync.code });
    if (!v.ok) { S.sync.status = 'offline'; S.sync.lastErr = v.error || 'errore del servizio'; if (!silent) toast(humanErr(v.error) || 'Errore del servizio'); }
    else if (v.version === 0) await push();                                    // niente ancora su Drive: parte da questo dispositivo
    else if (v.version !== (S.sync.version || 0)) {
      const g = await api('get', { code: S.sync.code });
      // se nel frattempo hai modificato qualcosa, NON sostituisco niente: il salvataggio unirà le due versioni
      if (g.ok && g.exists && rev0 === REV && !pushTimer && !pushing) { adopt(g.data, g.version); render(); if (!silent) toast('Aggiornato con le ultime modifiche'); }
    } else { S.sync.status = 'ok'; S.sync.ts = Date.now(); }
  } catch (e) { S.sync.status = 'offline'; S.sync.lastErr = e.message; }
  paintSync();
}
async function connect(code, quiet) {
  code = String(code || '').trim();
  if (!sbConfig()) { toast('Prima inserisci l’indirizzo dello script'); return; }
  if (code.length < 16) { toast('Il codice deve avere almeno 16 caratteri'); return; }
  S.sync = { ...(S.sync || {}), code, version: 0, status: 'ok', ts: null, err: '' };
  try {
    const g = await api('get', { code });
    if (!g.ok) { S.sync.code = ''; S.sync.err = g.error || 'risposta non valida'; toast('Non riesco a collegarmi: ' + humanErr(S.sync.err)); }
    else if (g.exists) {                                             // i viaggi già presenti su questo dispositivo non si perdono: si aggiungono a quelli di Drive
      const mine = S.trips.filter(t => !((g.data && g.data.trips) || []).some(r => r.id === t.id));
      adopt(g.data, g.version);
      if (mine.length) { S.trips.push(...mine); save(); await push(); }
      if (!quiet) toast('Collegato: ho caricato i viaggi salvati su Drive');
    }
    else { await push(); if (!quiet) toast('Collegato: i viaggi sono ora salvati su Drive'); }
  } catch (e) { S.sync.status = 'offline'; S.sync.lastErr = e.message; if (!quiet) toast('Non riesco a collegarmi: ' + humanErr(e.message)); }
  save(); render();
}
const newCode = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789', r = new Uint8Array(24); crypto.getRandomValues(r); return [...r].map(x => a[x % a.length]).join(''); };
