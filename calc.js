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
function linesOf(t) {
  const L = [], M = t.modules;
  const push = l => { if (l.amt != null || l.paid != null) L.push(l); };
  if (M.costs) t.costs.forEach(c => push({ id: c.id, src: 'costs', cat: c.cat || 'Altro', desc: c.desc || 'Voce senza nome', amt: num(c.amt), cur: c.cur || 'EUR', scope: c.scope || 'pp', mult: num(c.mult) || 1, paid: num(c.paid), day: c.day, ref: c }));
  if (M.flights) t.flights.legs.forEach(leg => {
    const o = leg.opts.find(x => x.id === leg.chosen);
    if (o && has(o.price)) push({ id: 'f' + o.id, src: 'flights', cat: 'Voli', desc: (leg.name || 'Tratta') + ': ' + (o.airline || 'volo'), amt: flightTotal(leg, o), cur: o.cur || 'EUR', scope: o.scope || 'pp', mult: 1, paid: num(o.paid), ref: o });
  });
  if (M.transport) t.transport.forEach(x => push({ id: 't' + x.id, src: 'transport', cat: 'Trasporti', desc: (TRANSPORT_TYPES[x.type] || 'Trasporto') + ': ' + (x.from || '?') + ' → ' + (x.to || '?'), amt: num(x.price), cur: x.cur || 'EUR', scope: x.scope || 'pp', mult: 1, paid: num(x.paid), ref: x }));
  if (M.stays) t.stays.forEach(x => {
    const n = stayNights(x), p = num(x.price);
    push({ id: 's' + x.id, src: 'stays', cat: 'Alloggi', desc: 'Alloggio: ' + (x.name || x.city || 'senza nome'), amt: p == null ? null : (x.mode === 'night' ? p * Math.max(n, 1) : p), cur: x.cur || 'EUR', scope: x.scope || 'sh', mult: 1, paid: num(x.paid), ref: x });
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
  const st = []; t.days.forEach((d, di) => d.stops.forEach(s => st.push({ s, di })));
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
  t.days.forEach((d, di) => d.stops.forEach(s => {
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
