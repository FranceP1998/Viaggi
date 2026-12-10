'use strict';
/* =====================================================================
   CALCOLI: costi, voli, distanze, quote.
   Un modulo nascosto (switch nel viaggio) non conta nei totali.
   ===================================================================== */

/* ---------- voli ---------- */
const stayNights = s => { const a = parseISO(s.in), b = parseISO(s.out); return a && b && b > a ? daysBetween(a, b) : 0; };

/* ---------- righe di costo (manuali + automatiche dagli altri moduli) ---------- */
const dayIdOf = (t, iso) => { const i = dayIdxOf(t, iso); return i >= 0 ? t.days[i].id : ''; };
function linesOf(t) {
  const L = [], M = t.modules;
  const push = l => { if (l.amt != null || l.paid != null) L.push(l); };
  if (M.costs) t.costs.forEach(c => push({ id: c.id, src: 'costs', cat: c.cat || 'Altro', desc: c.desc || 'Voce senza nome', amt: num(c.amt), cur: c.cur || 'EUR', scope: c.scope || 'pp', mult: num(c.mult) || 1, paid: num(c.paid), acc: num(c.acc), day: c.day, ref: c }));
  if (M.flights) t.flights.legs.forEach(leg => {
    const o = leg.opts.find(x => x.id === leg.chosen), f = o && chosenFare(o); if (!f) return;
    const c = fareCost(t, leg, o, f);
    push({ id: 'f' + o.id, src: 'flights', cat: 'Voli', desc: flightDesc(t, leg, o, f), amt: c.tot, cur: o.cur || 'EUR', scope: 'sh', mult: 1, paid: num(o.paid), acc: num(o.acc), day: dayIdOf(t, (o.dep || '').slice(0, 10) || leg.date), ref: o });
  });
  if (M.transport) t.transport.forEach(x => push({ id: 't' + x.id, src: 'transport', cat: 'Trasporti', desc: (TRANSPORT_TYPES[x.type] || 'Trasporto') + ': ' + (x.from || '?') + ' → ' + (x.to || '?'), amt: num(x.price), cur: x.cur || 'EUR', scope: x.scope || 'pp', mult: 1, paid: num(x.paid), acc: num(x.acc), day: dayIdOf(t, x.date), ref: x }));
  if (M.stays) t.stays.forEach(x => {
    const n = stayNights(x), p = num(x.price);
    push({ id: 's' + x.id, src: 'stays', cat: 'Alloggi', desc: 'Alloggio: ' + (x.name || x.city || 'senza nome'), amt: p == null ? null : (x.mode === 'night' ? p * Math.max(n, 1) : p), cur: x.cur || 'EUR', scope: x.scope || 'sh', mult: 1, paid: num(x.paid), acc: num(x.acc), day: dayIdOf(t, x.in), ref: x });
  });
  return L;
}
const lineEst = (t, l) => toEur(t, l.cur, l.amt || 0) * (l.scope === 'pp' ? t.people : 1) * (l.mult || 1);
const lineEur = (t, l) => l.paid != null ? toEur(t, l.cur, l.paid) : lineEst(t, l);
/* stime: una spesa segnata "È una stima" non è da pagare finché non la segni pagata.
   Si possono vedere i totali con o senza stime (scelta salvata su questo dispositivo). */
const showEst = t => !(UI.noEst && UI.noEst[t.id]);
function totals(t) {
  const sh = showEst(t);
  const lines = linesOf(t).map(l => {
    const isPaid = l.paid != null, accEur = !isPaid && l.acc > 0 ? toEur(t, l.cur, l.acc) : 0, isEst = !!(l.src === 'costs' && l.ref.est) && !isPaid && !accEur;
    return { ...l, est: lineEst(t, l), eur: lineEur(t, l), isPaid, accEur, isEst, off: isEst && !sh };
  });
  const vis = lines.filter(l => !l.off);
  const total = sum(vis, l => l.eur), paid = sum(lines.filter(l => l.isPaid), l => l.eur) + sum(lines, l => l.accEur);
  const estTot = sum(lines.filter(l => l.isEst), l => l.eur), firm = sum(lines.filter(l => !l.isEst), l => l.eur);
  const byCat = {}, byDay = {};
  vis.forEach(l => { byCat[l.cat] = (byCat[l.cat] || 0) + l.eur; if (l.day) byDay[l.day] = (byDay[l.day] || 0) + l.eur; });
  const days = nDays(t);
  const missing = [...new Set(lines.filter(l => l.cur !== 'EUR' && !rateOf(t, l.cur)).map(l => l.cur))];
  return { lines, total, paid, topay: firm - paid, firm, estTot, hasEst: lines.some(l => l.isEst), showEst: sh, byCat, byDay, perPerson: t.people ? total / t.people : total, perDay: days ? total / days : null, missing };
}
/* scadenza della cancellazione gratuita di un alloggio */
function cancelChip(x) {
  const d = parseISO(x.cancelBy); if (!d) return '';
  const out = parseISO(x.out) || parseISO(x.in);
  if (out && daysBetween(today(), out) < 0) return '';                  // soggiorno finito
  const k = daysBetween(today(), d), tm = x.cancelTime ? ' alle ' + x.cancelTime : '';
  if (k < 0) return `<span class="chip">cancellazione gratuita scaduta il ${fmtDateShort(d)}</span>`;
  const when = k === 0 ? 'oggi' + tm : fmtDateShort(d) + tm + ` (tra ${k} g)`;
  return `<span class="chip ${k <= 7 ? 'soon' : 'todo'}">cancella gratis entro ${when}</span>`;
}

/* ---------- da prenotare ---------- */
const effStatus = o => num(o.paid) != null ? 'paid' : (num(o.acc) > 0 || o.status === 'booked' || o.status === 'paid' ? 'booked' : 'todo');
/* righe di "Da prenotare": voci scritte a mano + voli scelti, trasporti, alloggi, attività e ingressi inseriti negli altri moduli */
function bookRows(t) {
  const M = t.modules, R = [];
  const base = (o, extra) => Object.assign({ acc: num(o.acc) > 0 && num(o.paid) == null ? num(o.acc) : null, cur: o.cur || 'EUR', opens: o.opens || '', deadline: o.deadline || '', ref: o.ref || '', notes: '' }, extra);
  const eff = effStatus;
  const dr = (a, b) => { const x = parseISO(a), y = parseISO(b); return x ? fmtDateShort(x) + (y ? ' → ' + fmtDateShort(y) : '') : ''; };
  if (M.book) t.book.forEach((b, i) => R.push(base(b, { key: 'b' + b.id, src: 'book', kind: 'book', path: `book.${i}`, what: b.what || '–', sub: '', notes: b.notes || '', url: b.url || '', status: b.status || 'todo', manual: true })));
  if (M.flights) t.flights.legs.forEach((leg, li) => leg.opts.forEach((o, oi) => {
    if (leg.chosen !== o.id) return; const f = chosenFare(o);
    R.push(base(o, { key: 'f' + o.id, src: 'flights', kind: 'opt', path: `flights.legs.${li}.opts.${oi}`, what: 'Volo ' + (leg.name || '') + ': ' + (o.airline || 'volo') + (f ? ' · ' + fareName(f) : ''), sub: [o.from, o.to].filter(Boolean).map(codeOf).join(' → ') + (o.dep ? ' · ' + fmtDT(o.dep) : ''), url: o.link || '', status: eff(o), lineId: 'f' + o.id }));
  }));
  if (M.transport) t.transport.forEach((x, i) => R.push(base(x, { key: 't' + x.id, src: 'transport', kind: 'transport', path: `transport.${i}`, what: (TRANSPORT_TYPES[x.type] || 'Trasporto') + ': ' + (x.from || '?') + ' → ' + (x.to || '?'), sub: x.date ? fmtDateShort(parseISO(x.date)) + (x.dep ? ' ' + x.dep : '') : '', url: x.url || '', notes: x.notes || '', status: eff(x), lineId: 't' + x.id })));
  if (M.stays) t.stays.forEach((x, i) => R.push(base(x, { key: 's' + x.id, src: 'stays', kind: 'stay', path: `stays.${i}`, what: 'Alloggio: ' + (x.name || x.city || 'senza nome'), cancel: cancelChip(x), sub: dr(x.in, x.out), url: x.url || '', notes: x.notes || '', status: eff(x), lineId: 's' + x.id })));
  if (M.costs) t.costs.forEach((c, i) => { if (BOOK_CATS.includes(c.cat) && !c.est) R.push(base(c, { key: 'c' + c.id, src: 'costs', kind: 'cost', path: `costs.${i}`, what: c.cat + ': ' + (c.desc || 'senza nome'), sub: '', url: '', status: eff(c), lineId: c.id })); });
  R.forEach(r => { r.done = r.status !== 'todo'; r.isPaid = r.status === 'paid'; });
  return R;
}
function bookStats(t) {
  const R = bookRows(t); return { n: R.length, ok: R.filter(r => r.done).length };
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
    const S_ = flightSegs(t, o), n = S_.segs.length;
    S_.segs.forEach((sg, i) => {
      const i1 = dayIdxOf(t, (sg.dep || '').slice(0, 10) || (i === 0 ? leg.date : '')), i2 = dayIdxOf(t, (sg.arr || '').slice(0, 10) || (i === 0 ? leg.date : ''));
      const head = o.airline || '';
      const tail = i === 0 ? (n > 1 ? ' · ' + (n - 1) + (n - 1 === 1 ? ' scalo' : ' scali') : '') + (S_.total != null && !S_.bad ? ' · durata totale ' + fmtMin(S_.total) : '') : '';
      if (i1 >= 0) L.push({ di: i1, start: parseT((sg.dep || '').slice(11)), k: 'flight', src: 'Voli', text: 'Decollo: ' + [head, sg.from + ' → ' + sg.to].filter(Boolean).join(' · ') + (sg.min != null && sg.min > 0 ? ' (' + fmtMin(sg.min) + ' di volo)' : '') + tail, pos: 'end' });
      const lay = i < n - 1 ? S_.lay[i] : null;
      if (i2 >= 0) L.push({ di: i2, start: parseT((sg.arr || '').slice(11)), k: 'flight', src: 'Voli', text: 'Atterraggio a ' + sg.to + (i < n - 1 ? ' · scalo' + (lay != null && lay >= 0 ? ' di ' + fmtMin(lay) : '') : ''), pos: 'end' });
    });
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
