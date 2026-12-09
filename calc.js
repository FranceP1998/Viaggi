'use strict';
/* =====================================================================
   CALCOLI: costi, voli, distanze, quote.
   Un modulo nascosto (switch nel viaggio) non conta nei totali.
   ===================================================================== */

/* ---------- voli ---------- */
const flightTotal = (leg, o) => (num(o.price) || 0) + (leg.needHold && !o.hold ? (num(o.holdFee) || 0) : 0);
function flightRows(t, leg) {
  const rows = leg.opts.filter(o => has(o.price)).map(o => {
    const tot = flightTotal(leg, o), cur = o.cur || 'EUR', scope = o.scope || 'pp';
    const pp = toEur(t, cur, tot);
    return { o, tot, cur, pp, all: scope === 'pp' ? pp * t.people : pp, dur: parseDur(o.dur) };
  });
  const minP = Math.min(...rows.map(r => r.pp)), durs = rows.map(r => r.dur).filter(d => d != null), minD = durs.length ? Math.min(...durs) : null;
  rows.forEach(r => { r.cheapest = rows.length > 1 && r.pp === minP; r.fastest = rows.length > 1 && minD != null && r.dur === minD; });
  rows.sort((a, b) => a.pp - b.pp);
  return rows;
}
const stayNights = s => { const a = parseISO(s.in), b = parseISO(s.out); return a && b && b > a ? daysBetween(a, b) : 0; };

/* ---------- righe di costo (manuali + automatiche dagli altri moduli) ---------- */
const dayIdOf = (t, iso) => { const i = dayIdxOf(t, iso); return i >= 0 ? t.days[i].id : ''; };
function linesOf(t) {
  const L = [], M = t.modules;
  const push = l => { if (l.amt != null || l.paid != null) L.push(l); };
  if (M.costs) t.costs.forEach(c => push({ id: c.id, src: 'costs', cat: c.cat || 'Altro', desc: c.desc || 'Voce senza nome', amt: num(c.amt), cur: c.cur || 'EUR', scope: c.scope || 'pp', mult: num(c.mult) || 1, paid: num(c.paid), day: c.day, ref: c }));
  if (M.flights) t.flights.legs.forEach(leg => {
    const o = leg.opts.find(x => x.id === leg.chosen);
    if (o && has(o.price)) push({ id: 'f' + o.id, src: 'flights', cat: 'Voli', desc: (leg.name || 'Tratta') + ': ' + (o.airline || 'volo'), amt: flightTotal(leg, o), cur: o.cur || 'EUR', scope: o.scope || 'pp', mult: 1, paid: num(o.paid), day: dayIdOf(t, (o.dep || '').slice(0, 10) || leg.date), ref: o });
  });
  if (M.transport) t.transport.forEach(x => push({ id: 't' + x.id, src: 'transport', cat: 'Trasporti', desc: (TRANSPORT_TYPES[x.type] || 'Trasporto') + ': ' + (x.from || '?') + ' → ' + (x.to || '?'), amt: num(x.price), cur: x.cur || 'EUR', scope: x.scope || 'pp', mult: 1, paid: num(x.paid), day: dayIdOf(t, x.date), ref: x }));
  if (M.stays) t.stays.forEach(x => {
    const n = stayNights(x), p = num(x.price);
    push({ id: 's' + x.id, src: 'stays', cat: 'Alloggi', desc: 'Alloggio: ' + (x.name || x.city || 'senza nome'), amt: p == null ? null : (x.mode === 'night' ? p * Math.max(n, 1) : p), cur: x.cur || 'EUR', scope: x.scope || 'sh', mult: 1, paid: num(x.paid), day: dayIdOf(t, x.in), ref: x });
  });
  return L;
}
const lineEst = (t, l) => toEur(t, l.cur, l.amt || 0) * (l.scope === 'pp' ? t.people : 1) * (l.mult || 1);
const lineEur = (t, l) => l.paid != null ? toEur(t, l.cur, l.paid) : lineEst(t, l);
function totals(t) {
  const lines = linesOf(t).map(l => ({ ...l, est: lineEst(t, l), eur: lineEur(t, l), isPaid: l.paid != null }));
  const total = sum(lines, l => l.eur), paid = sum(lines.filter(l => l.isPaid), l => l.eur);
  const byCat = {}, byDay = {};
  lines.forEach(l => { byCat[l.cat] = (byCat[l.cat] || 0) + l.eur; if (l.day) byDay[l.day] = (byDay[l.day] || 0) + l.eur; });
  const days = nDays(t);
  const missing = [...new Set(lines.filter(l => l.cur !== 'EUR' && !rateOf(t, l.cur)).map(l => l.cur))];
  return { lines, total, paid, topay: total - paid, byCat, byDay, perPerson: t.people ? total / t.people : total, perDay: days ? total / days : null, missing };
}

/* ---------- da prenotare ---------- */
function bookStats(t) {
  const n = t.book.length, ok = t.book.filter(b => b.status === 'booked' || b.status === 'paid').length;
  return { n, ok };
}
function deadlineChip(b) {
  if (b.status && b.status !== 'todo') return '';
  const d = parseISO(b.deadline); if (!d) return '';
  const k = daysBetween(today(), d);
  if (k < 0) return `<span class="chip soon">scaduto ${-k} g fa</span>`;
  if (k === 0) return '<span class="chip soon">entro oggi</span>';
  return `<span class="chip ${k <= 14 ? 'soon' : 'todo'}">entro ${fmtDateShort(d)} (tra ${k} g)</span>`;
}

/* ---------- itinerario: tappe, tragitti, km, quote ---------- */
function legsOf(t) {
  const st = []; t.days.forEach((d, di) => dayStops(t, di).forEach(s => st.push({ s, di })));
  const legs = [];
  for (let i = 1; i < st.length; i++) legs.push({ a: st[i - 1].s, b: st[i].s, di: st[i].di, mode: st[i].s.mode || 'car' });
  return legs;
}
function legInfo(t, l) {
  const { a, b, mode } = l;
  let km = null, min = null, src = '';
  if (hasLL(a) && hasLL(b)) {
    const rt = (mode === 'car' || mode === 'bus') && t.route[legKey(a, b, mode)];
    if (rt) { km = rt.km; min = rt.min * (mode === 'bus' ? 1.2 : 1); src = 'strada'; }
    else { km = hav({ lat: +a.lat, lng: +a.lng }, { lat: +b.lat, lng: +b.lng }) * DETOUR[mode]; min = km / SPEED[mode] * 60; src = 'stima'; }
  }
  if (has(b.km)) { km = +b.km; if (!has(b.hrs)) min = km / SPEED[mode] * 60; src = 'manuale'; }
  if (has(b.hrs)) { min = +b.hrs * 60; if (!src) src = 'manuale'; }
  return { km, min, src };
}
function kmByDay(t) {
  const out = t.days.map(() => ({ km: 0, min: 0, legs: [], est: false }));
  legsOf(t).forEach(l => {
    const i = legInfo(t, l);
    const o = out[l.di]; o.legs.push({ ...l, ...i });
    if (i.km != null) o.km += i.km; if (i.min != null) o.min += i.min;
    if (i.src === 'stima') o.est = true;
  });
  return out;
}
function elevPoints(t) {
  const pts = []; let cum = 0, first = true, prev = null;
  t.days.forEach((d, di) => dayStops(t, di).forEach(s => {
    if (!first) { const i = legInfo(t, { a: prev, b: s, mode: s.mode || 'car' }); if (i.km != null) cum += i.km; }
    first = false; prev = s;
    if (has(s.alt)) pts.push({ x: cum, y: +s.alt, name: s.name || '?', night: !!s.night, di });
  }));
  return pts;
}
let routing = {};
async function ensureRoutes(t) {          // calcola in automatico i tragitti su strada mancanti
  if (routing[t.id]) return; routing[t.id] = true;
  let changed = false;
  for (const l of legsOf(t)) {
    if ((l.mode !== 'car' && l.mode !== 'bus') || !hasLL(l.a) || !hasLL(l.b)) continue;
    const key = legKey(l.a, l.b, l.mode);
    if (t.route[key]) continue;
    try { const r = await roadRoute({ lat: +l.a.lat, lng: +l.a.lng }, { lat: +l.b.lat, lng: +l.b.lng }); t.route[key] = { km: +r.km.toFixed(1), min: Math.round(r.min) }; changed = true; }
    catch (e) { /* servizio non raggiungibile: restano le stime */ }
  }
  routing[t.id] = false;
  if (changed) { save(); softRender(); }
}

/* ---------- scaletta: inizio + durata = fine, e la voce dopo parte da lì ---------- */
const parseT = s => { const m = String(s || '').match(/^(\d{1,2}):(\d{2})/); return m ? (+m[1]) * 60 + (+m[2]) : null; };
function parseDurMin(s) {                  // "2h", "1h30", "1:30", "45m", "45" (minuti), "1,5" (ore) -> minuti
  let t = String(s == null ? '' : s).trim().toLowerCase().replace(',', '.');
  if (!t) return null;
  let m = t.match(/^(\d+(?:\.\d+)?)\s*(?:h|ore|ora)\s*(?:e\s*)?(\d+)?\s*(?:m|min|minuti)?$/);
  if (m) return Math.round(parseFloat(m[1]) * 60 + (m[2] ? +m[2] : 0));
  m = t.match(/^(\d+)\s*:\s*(\d{1,2})$/); if (m) return +m[1] * 60 + (+m[2]);
  m = t.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|minuti)$/); if (m) return Math.round(parseFloat(m[1]));
  m = t.match(/^\d+$/); if (m) return +t;
  m = t.match(/^\d+\.\d+$/); if (m) return Math.round(parseFloat(t) * 60);
  return null;
}
function fmtClock(min) {
  const d = Math.floor(min / 1440), mm = ((Math.round(min) % 1440) + 1440) % 1440;
  return String(Math.floor(mm / 60)).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0') + (d > 0 ? ' (+' + d + ')' : '');
}
function dayTimes(items) {
  let cur = null;                           // minuti dalla mezzanotte, dove finisce la voce precedente
  return items.map(it => {
    if (it.k === 'tip') return { start: parseT(it.t), end: null, dur: null, inherited: false };
    const own = parseT(it.t), inherited = own == null && cur != null, start = own != null ? own : cur;
    let end = null, dur = null;
    if (it.k === 'flight') {
      const a = parseT(it.arr);
      if (a != null && start != null) { end = a + (it.arrNext ? 1440 : 0); if (end < start) end += 1440; }
    } else {
      const d = parseDurMin(it.dur);
      if (d != null) { dur = d; if (start != null) end = start + d; }
    }
    cur = end;
    return { start, end, dur, inherited };
  });
}
function calcText(it, tm) {
  if (it.k === 'tip') return '';
  if (tm.start == null) return it.k === 'flight' ? '' : 'Scrivi l’orario di inizio qui, oppure la durata della voce prima: questa partirà da quando finisce.';
  if (it.k === 'flight') return 'Decollo ' + fmtClock(tm.start) + (tm.end != null ? ' → atterraggio ' + fmtClock(tm.end) : '');
  return fmtClock(tm.start) + (tm.end != null ? ' – ' + fmtClock(tm.end) : '') + (tm.inherited ? '  (parte quando finisce la voce prima)' : '') + (tm.end == null ? '  (aggiungi la durata per vedere quando finisce)' : '');
}

/* ---------- collegamenti automatici: voli, trasporti e alloggi finiscono nell'itinerario ---------- */
function dayIdxOf(t, iso) {
  const s = startDate(t), d = parseISO(iso);
  if (!s || !d || !t.days.length) return -1;
  const i = daysBetween(s, d); return i >= 0 && i < t.days.length ? i : -1;
}
function autoItems(t) {
  const L = [], M = t.modules; if (!M.itin) return L;
  if (M.flights) t.flights.legs.forEach(leg => {
    const o = leg.opts.find(x => x.id === leg.chosen); if (!o) return;
    const dd = (o.dep || '').slice(0, 10) || leg.date, ad = (o.arr || '').slice(0, 10) || dd;
    const to = o.to || leg.to, route = [o.airline, [o.from || leg.from, to].filter(Boolean).join(' → ')].filter(Boolean).join(' · ');
    const i1 = dayIdxOf(t, dd), i2 = dayIdxOf(t, ad);
    if (i1 >= 0) L.push({ di: i1, start: parseT((o.dep || '').slice(11)), k: 'flight', src: 'Voli', text: 'Decollo: ' + route + (o.stops ? ' · ' + o.stops : ''), pos: 'end' });
    if (i2 >= 0) L.push({ di: i2, start: parseT((o.arr || '').slice(11)), k: 'flight', src: 'Voli', text: 'Atterraggio' + (to ? ' a ' + to : ''), pos: 'end' });
  });
  if (M.transport) t.transport.forEach(x => {
    const i = dayIdxOf(t, x.date); if (i < 0) return;
    const s = parseT(x.dep); let e = parseT(x.arr); if (e != null && s != null && e < s) e += 1440;
    L.push({ di: i, start: s, end: e, k: 'move', src: 'Trasporti', text: (TRANSPORT_TYPES[x.type] || 'Trasporto') + ': ' + (x.from || '?') + ' → ' + (x.to || '?') + (x.operator ? ' · ' + x.operator : ''), pos: 'end' });
  });
  if (M.stays) t.stays.forEach(x => {
    const a = dayIdxOf(t, x.in); if (a < 0) return;
    const o = parseISO(x.out), b = o ? daysBetween(startDate(t), o) : a + 1, nm = (x.name || 'Alloggio') + (x.city ? ', ' + x.city : '');
    L.push({ di: a, start: null, k: 'sleep', src: 'Alloggi', text: 'Check-in e notte: ' + nm, pos: 'end' });
    for (let d = a + 1; d < b && d < t.days.length; d++) L.push({ di: d, start: null, k: 'sleep', src: 'Alloggi', text: 'Notte: ' + nm, pos: 'end' });
    if (b > a && b < t.days.length) L.push({ di: b, start: null, k: 'sleep', src: 'Alloggi', text: 'Check-out: ' + nm, pos: 'start' });
  });
  return L;
}
function dayStops(t, di) {                 // tappe del giorno: quelle scritte + gli alloggi con posizione
  const st = t.days[di].stops.map(s => ({ ...s }));
  if (!t.modules.stays) return st;
  t.stays.forEach(sy => {
    if (!hasLL(sy)) return;
    const a = dayIdxOf(t, sy.in); if (a < 0) return;
    const o = parseISO(sy.out), b = o ? daysBetween(startDate(t), o) : a + 1;
    if (di < a || di >= Math.max(b, a + 1)) return;
    const P = { lat: +sy.lat, lng: +sy.lng };
    const near = st.find(s => hasLL(s) && hav({ lat: +s.lat, lng: +s.lng }, P) < 3);
    if (near) { near.night = true; return; }
    if (di === a || st.length) st.push({ id: 'sy' + sy.id + '_' + di, name: sy.name || 'Alloggio', lat: sy.lat, lng: sy.lng, alt: sy.alt, mode: 'car', night: true, km: '', hrs: '', derived: true });
  });
  return st;
}
