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
  t = eff(t);
  const L = [], M = t.modules;
  const push = l => { if (l.amt != null || l.paid != null) L.push(l); };
  if (M.costs) t.costs.forEach(c => push({ id: c.id, src: 'costs', cat: c.cat || 'Altro', desc: c.desc || 'Voce senza nome', amt: num(c.amt), cur: c.cur || 'EUR', scope: c.scope || 'pp', mult: c.perDay ? Math.max(1, nDays(t)) : (num(c.mult) || 1), ...payOf(c), day: c.day, ref: c }));
  if (M.flights) t.flights.legs.forEach(leg => {
    const o = leg.opts.find(x => x.id === leg.chosen), f = o && chosenFare(o); if (!f) return;
    const c = fareCost(t, leg, o, f);
    push({ id: 'f' + o.id, src: 'flights', cat: 'Voli', desc: flightDesc(t, leg, o, f), amt: c.tot, cur: o.cur || 'EUR', scope: 'sh', mult: 1, ...payOf(o), day: dayIdOf(t, (o.dep || '').slice(0, 10) || leg.date), ref: o });
  });
  if (M.transport) t.transport.forEach(x => push({ id: 't' + x.id, src: 'transport', cat: 'Trasporti', desc: transportName(x) + (x.rt && x.type !== 'car' ? ' (andata e ritorno)' : ''), amt: num(x.price), cur: x.cur || 'EUR', scope: x.scope || 'pp', mult: x.rt && x.type !== 'car' && x.rtMode === 'each' ? 2 : 1, ...payOf(x), day: dayIdOf(t, x.date), ref: x }));
  if (M.transport) t.transport.forEach(x => {                          // carburante stimato per le auto a noleggio
    const f = fuelOf(t, x); if (!f || !(f.cost > 0)) return;
    L.push({ id: 'fuel' + x.id, src: 'fuel', cat: 'Carburante', desc: 'Carburante stimato: ' + (x.from || x.to || 'auto') + ' (' + nf0.format(f.km) + ' km, ' + f.l100 + ' l/100 km)', amt: f.cost, cur: f.cur, scope: 'sh', mult: 1, paid: null, acc: null, accEur: null, paidEur: null, day: '', ref: { est: true }, tref: x });
  });
  if (M.stays) t.stays.forEach(x => {
    const n = stayNights(x), p = num(x.price);
    push({ id: 's' + x.id, src: 'stays', cat: 'Alloggi', desc: 'Alloggio: ' + (x.name || x.city || 'senza nome'), amt: p == null ? null : (x.mode === 'night' ? p * Math.max(n, 1) : p), cur: x.cur || 'EUR', scope: x.scope || 'sh', mult: 1, ...payOf(x), day: dayIdOf(t, x.in), ref: x });
  });
  return L;
}
/* carburante di un'auto a noleggio: km in auto dell'itinerario (strada vera, stima o scritti a mano) × consumo × prezzo al litro.
   Se il noleggio ha data di ritiro e di riconsegna conta solo il periodo; altrimenti tutti i tragitti in auto. */
const transportName = x => x.type === 'car' ? 'Auto a noleggio' + (x.operator ? ' ' + x.operator : '') + (x.from ? ': ' + x.from + (x.diffDrop && x.to ? ' → ' + x.to : '') : '') : (TRANSPORT_TYPES[x.type] || 'Trasporto') + ': ' + (x.from || '?') + ' → ' + (x.to || '?');
function fuelOf(t, x) {
  if (x.type !== 'car') return null;
  const l100 = num(x.fuelL), pr = num(x.fuelPrice), cur = x.fuelCur || x.cur || 'EUR'; if (!(l100 > 0) || !(pr > 0)) return null;
  const E = eff(t), a = dayIdxOf(E, x.date), b = dayIdxOf(E, x.retDate);
  let km = 0, missing = 0, n = 0;
  legsOf(E).forEach(l => {
    if (l.mode !== 'car') return;
    if (a >= 0 && b >= 0 && (l.di < a || l.di > b)) return;
    const i = legInfo(E, l); n++; if (i.km == null) missing++; else km += i.km;
  });
  const extra = num(x.fuelExtra) || 0; km += extra;
  const liters = km * l100 / 100;
  return { km, n, missing, extra, l100, liters, cost: liters * pr, price: pr, cur };
}
const lineEst = (t, l) => toEur(t, l.cur, l.amt || 0) * (l.scope === 'pp' ? t.people : 1) * (l.mult || 1);
/* Acconto e saldo: se hai pagato in valuta straniera puoi scrivere quanti euro ti hanno addebitato davvero (il cambio di quel giorno).
   Altrimenti il sito converte col cambio impostato. Totale in euro = acconto in euro + saldo in euro. */
/* pagamenti di una voce: si può scrivere l'importo in valuta, gli euro addebitati davvero, o entrambi */
const payOf = x => ({ paid: num(x.paid) != null ? num(x.paid) : (num(x.paidEur) != null ? 0 : null), acc: num(x.acc), accEur: num(x.accEur), paidEur: num(x.paidEur) });
const isPaidObj = x => num(x.paid) != null || num(x.paidEur) != null;
const hasAcc = x => num(x.acc) > 0 || num(x.accEur) > 0;
function accText(x) {                                               // "acconto 100 USD (92 €)" per le schede
  if (isPaidObj(x) || !hasAcc(x)) return '';
  const cur = x.cur || 'EUR', a = num(x.acc) > 0 ? money(cur, num(x.acc)) : '', e = num(x.accEur) > 0 && cur !== 'EUR' ? eur(num(x.accEur)) : '';
  return 'acconto ' + [a, e && (a ? '(' + e + ')' : e)].filter(Boolean).join(' ');
}
const isPaidReal = l => l.cur !== 'EUR' && (l.paidEur != null || l.accEur != null);
const accOf = l => l.acc > 0 ? l.acc : 0;
const accEurOf = (t, l) => l.accEur > 0 ? l.accEur : accOf(l) ? toEur(t, l.cur, accOf(l)) : 0;
const lineEur = (t, l) => {
  if (l.paid == null) return lineEst(t, l);
  const rest = l.paidEur != null ? l.paidEur : toEur(t, l.cur, Math.max(l.paid - accOf(l), 0));
  return accEurOf(t, l) + rest;
};
/* stime: una spesa segnata "È una stima" non è da pagare finché non la segni pagata.
   Si possono vedere i totali con o senza stime (scelta salvata su questo dispositivo). */
const showEst = t => !(UI.noEst && UI.noEst[t.id]);
function totals(t) {
  t = eff(t);
  const sh = showEst(t);
  const lines = linesOf(t).map(l => {
    const isPaid = l.paid != null, accEur = !isPaid ? accEurOf(t, l) : 0, real = isPaidReal(l), isEst = !!((l.src === 'costs' || l.src === 'fuel') && l.ref.est) && !isPaid && !accEur;
    return { ...l, est: lineEst(t, l), eur: lineEur(t, l), isPaid, accEur, real, isEst, off: isEst && !sh };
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
/* cancellazione gratuita (alloggi, trasporti, voli, attività…): compare solo se spuntata */
function cancelChip(x) {
  if (!x.freeCancel) return '';
  const d = parseISO(x.cancelBy); if (!d) return '<span class="chip todo">cancellazione gratuita (scadenza da indicare)</span>';
  const out = parseISO(x.out) || parseISO(x.retDate) || parseISO(x.date) || parseISO(x.in) || parseISO((x.dep || '').slice(0, 10));
  if (out && daysBetween(today(), out) < 0) return '';                  // soggiorno finito
  const k = daysBetween(today(), d), tm = x.cancelTime ? ' alle ' + x.cancelTime : '';
  if (k < 0) return `<span class="chip">cancellazione gratuita scaduta il ${fmtDateShort(d)}</span>`;
  const when = k === 0 ? 'oggi' + tm : fmtDateShort(d) + tm + ` (tra ${k} g)`;
  return `<span class="chip ${k <= 7 ? 'soon' : 'todo'}">cancella gratis entro ${when}</span>`;
}

/* percorso di una spesa nel viaggio vero: tra le spese, oppure dentro un effetto di un extra */
function costPath(real, c) {
  const i = real.costs.indexOf(c); if (i >= 0) return 'costs.' + i;
  for (let a = 0; a < (real.extras || []).length; a++) for (let b = 0; b < real.extras[a].fx.length; b++) {
    const j = real.extras[a].fx[b].costs.indexOf(c); if (j >= 0) return `extras.${a}.fx.${b}.costs.${j}`;
  }
  return '';
}
/* quanto cambia scegliendo (o togliendo) un extra: euro a testa e giorni */
function extraImpact(real, e) {
  const was = real.extras.map(x => x.on), on = !e.on;
  const cost = E => (E.modules.costs || E.modules.flights || E.modules.transport || E.modules.stays) ? totals(E).perPerson : 0;
  const E0 = buildEff(real), c0 = cost(E0), n0 = nDays(E0);
  e.on = on; if (on && e.group) real.extras.forEach(x => { if (x !== e && x.group === e.group) x.on = false; });
  const E1 = buildEff(real), c1 = cost(E1), n1 = nDays(E1);
  real.extras.forEach((x, i) => { x.on = was[i]; });
  return { on, eur: c1 - c0, days: n1 - n0 };
}
/* ---------- da prenotare ---------- */
const effStatus = o => isPaidObj(o) ? 'paid' : (hasAcc(o) || o.status === 'booked' || o.status === 'paid' ? 'booked' : 'todo');
/* righe di "Da prenotare": voci scritte a mano + voli scelti, trasporti, alloggi, attività e ingressi inseriti negli altri moduli */
function bookRows(t) {
  const real = t._real || t; t = eff(t);
  const M = t.modules, R = [];
  const base = (o, extra) => Object.assign({ cancel: cancelChip(o), accTxt: accText(o), cur: o.cur || 'EUR', opens: o.opens || '', deadline: o.deadline || '', ref: o.ref || '', notes: '' }, extra);
  const es = effStatus;
  const dr = (a, b) => { const x = parseISO(a), y = parseISO(b); return x ? fmtDateShort(x) + (y ? ' → ' + fmtDateShort(y) : '') : ''; };
  if (M.book) t.book.forEach((b, i) => R.push(base(b, { key: 'b' + b.id, src: 'book', kind: 'book', path: `book.${i}`, what: b.what || '–', sub: '', notes: b.notes || '', url: b.url || '', status: b.status || 'todo', manual: true })));
  if (M.flights) t.flights.legs.forEach((leg, li) => leg.opts.forEach((o, oi) => {
    if (leg.chosen !== o.id) return; const f = chosenFare(o);
    R.push(base(o, { key: 'f' + o.id, src: 'flights', kind: 'opt', path: `flights.legs.${li}.opts.${oi}`, what: 'Volo ' + (leg.name || '') + ': ' + (o.airline || 'volo') + (f ? ' · ' + fareName(f) : ''), sub: [o.from, o.to].filter(Boolean).map(codeOf).join(' → ') + (o.dep ? ' · ' + fmtDT(o.dep) : ''), url: o.link || '', status: es(o), lineId: 'f' + o.id }));
  }));
  if (M.transport) t.transport.forEach((x, i) => R.push(base(x, { key: 't' + x.id, src: 'transport', kind: 'transport', path: `transport.${i}`, what: transportName(x), sub: (x.date ? fmtDateShort(parseISO(x.date)) + (x.dep ? ' ' + x.dep : '') : '') + (x.type === 'car' ? ' → ' + (x.retDate ? fmtDateShort(parseISO(x.retDate)) : '?') + (x.retDep ? ' ' + x.retDep : '') : x.rt ? ' · ritorno ' + (x.retDate ? fmtDateShort(parseISO(x.retDate)) : '?') + (x.retDep ? ' ' + x.retDep : '') : ''), url: x.url || '', notes: x.notes || '', status: es(x), lineId: 't' + x.id })));
  if (M.stays) t.stays.forEach((x, i) => R.push(base(x, { key: 's' + x.id, src: 'stays', kind: 'stay', path: `stays.${i}`, what: 'Alloggio: ' + (x.name || x.city || 'senza nome'), cancel: cancelChip(x), sub: dr(x.in, x.out), url: x.url || '', notes: x.notes || '', status: es(x), lineId: 's' + x.id })));
  if (M.costs) t.costs.forEach(c => { if ((BOOK_CATS.includes(c.cat) || c.toBook) && !c.est) R.push(base(c, { key: 'c' + c.id, src: 'costs', kind: 'cost', path: costPath(real, c), what: c.cat + ': ' + (c.desc || 'senza nome'), sub: '', url: c.url || '', notes: c.notes || '', status: es(c), lineId: c.id })); });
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
/* mette in ordine di orario le voci di un giorno: una voce senza orario resta attaccata a quella prima (parte quando finisce); ritorna true se ha cambiato qualcosa */
function sortItems(day) {
  const groups = []; let cur = null;
  day.items.forEach(it => {
    const k = parseT(it.t);
    if (k != null || !cur) { cur = { k: k == null ? -1 : k, list: [] }; groups.push(cur); }
    cur.list.push(it);
  });
  const sorted = groups.map((g, i) => ({ g, i })).sort((a, b) => a.g.k - b.g.k || a.i - b.i).flatMap(x => x.g.list);
  const changed = sorted.some((it, i) => it !== day.items[i]);
  if (changed) day.items = sorted;
  return changed;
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
      const tail = i === 0 && n > 1 ? ' · ' + (n - 1) + (n - 1 === 1 ? ' scalo' : ' scali') + (S_.total != null && !S_.bad ? ' · durata totale ' + fmtMin(S_.total) : '') : '';   // volo diretto: la durata c'è già nelle parentesi
      if (i1 >= 0) L.push({ di: i1, start: parseT((sg.dep || '').slice(11)), k: 'flight', src: 'Voli', text: 'Decollo: ' + [head, sg.from + ' → ' + sg.to].filter(Boolean).join(' · ') + (sg.min != null && sg.min > 0 ? ' (' + fmtMin(sg.min) + ' di volo)' : '') + tail, pos: 'end' });
      const lay = i < n - 1 ? S_.lay[i] : null;
      if (i2 >= 0) L.push({ di: i2, start: parseT((sg.arr || '').slice(11)), k: 'flight', src: 'Voli', text: 'Atterraggio a ' + placeOf(sg.to) + (i < n - 1 ? ' · scalo' + (lay != null && lay >= 0 ? ' di ' + fmtMin(lay) : '') : ''), pos: 'end' });
    });
  });
  if (M.transport) t.transport.forEach(x => {
    const i = dayIdxOf(t, x.date);
    if (x.type === 'car') {                                             // auto a noleggio: ritiro e riconsegna (si arriva un po' prima)
      const op = x.operator ? ' · ' + x.operator : '', pick = x.from ? ' · ' + x.from : '', drop = x.diffDrop ? (x.to ? ' · ' + x.to : '') : pick;
      if (i >= 0) L.push({ di: i, start: parseT(x.dep), k: 'move', src: 'Trasporti', text: 'Ritiro auto a noleggio' + op + pick, pos: 'end' });
      const r = dayIdxOf(t, x.retDate); if (r < 0) return;
      const rd = parseT(x.retDep);
      L.push({ di: r, start: rd == null ? null : Math.max(0, rd - CAR_RETURN_BUFFER), k: 'move', src: 'Trasporti', text: rd == null ? 'Riconsegna auto a noleggio' + op + drop : `Essere alla riconsegna dell’auto (riconsegna alle ${fmtClock(rd)}, ${CAR_RETURN_BUFFER} min prima)` + op + drop, pos: 'end' });
      return;
    }
    if (i < 0) return;
    const s = parseT(x.dep); let e = parseT(x.arr); if (e != null && s != null && e < s) e += 1440;
    L.push({ di: i, start: s, end: e, k: 'move', src: 'Trasporti', text: (TRANSPORT_TYPES[x.type] || 'Trasporto') + ': ' + (x.from || '?') + ' → ' + (x.to || '?') + (x.operator ? ' · ' + x.operator : ''), pos: 'end' });
  });
  if (M.transport) t.transport.forEach(x => {                          // il ritorno compare nel suo giorno
    if (!x.rt || x.type === 'car') return; const i = dayIdxOf(t, x.retDate); if (i < 0) return;
    const s = parseT(x.retDep); let e = parseT(x.retArr); if (e != null && s != null && e < s) e += 1440;
    L.push({ di: i, start: s, end: e, k: 'move', src: 'Trasporti', text: (TRANSPORT_TYPES[x.type] || 'Trasporto') + ' (ritorno): ' + (x.to || '?') + ' → ' + (x.from || '?') + (x.operator ? ' · ' + x.operator : ''), pos: 'end' });
  });
  const bfDay = []; // alloggio con colazione inclusa per ogni giorno (dalla prima mattina al check-out)
  if (M.stays) t.stays.forEach((x, si) => {
    const a = dayIdxOf(t, x.in); if (a < 0) return;
    const o = parseISO(x.out), b = o ? daysBetween(startDate(t), o) : a + 1, nm = (x.name || 'Alloggio') + (x.city ? ', ' + x.city : '');
    L.push({ di: a, start: parseT(x.inTime), k: 'sleep', src: 'Alloggi', text: 'Check-in: ' + nm, pos: 'end', edit: `stays.${si}.inTime` });
    for (let d = a; d < b && d < t.days.length; d++) L.push({ di: d, start: null, k: 'sleep', src: 'Alloggi', text: 'Pernottamento: ' + nm, pos: 'end' });
    if (b > a && b < t.days.length) L.push({ di: b, start: parseT(x.outTime), k: 'sleep', src: 'Alloggi', text: 'Check-out: ' + nm, pos: 'start', edit: `stays.${si}.outTime` });
    if (x.breakfast) for (let d = a + 1; d <= b && d < t.days.length; d++) {
      bfDay[d] = x;
      const manual = t.days[d].items.some(i => i.k === 'food' && /colazion/i.test(i.x || ''));
      if (!manual) L.push({ di: d, start: parseT(x.breakfastTime), k: 'food', src: 'Alloggi', text: 'Colazione in hotel (inclusa)', pos: 'start', edit: `stays.${si}.breakfastTime` });
    }
  });
  t.days.forEach((d, di) => {                                          // sveglia: scritta da te, oppure calcolata
    if (d.noWake) return;
    const dp = d._p || 'days.' + di, tms = dayTimes(d.items);
    let w = parseT(d.wake), text = 'Sveglia';
    if (w == null) {
      let bt = null;
      d.items.forEach((i, j) => { if (bt == null && i.k === 'food' && /colazion/i.test(i.x || '') && tms[j].start != null) bt = tms[j].start; });
      if (bt == null) { const hb = L.find(l => l.di === di && /^Colazione in hotel/.test(l.text) && l.start != null); if (hb) bt = hb.start; }
      if (bt != null) { const h = !!bfDay[di]; w = bt - (h ? WAKE_HOTEL : WAKE_OUT); }
      else {
        let first = null; const cand = [];
        d.items.forEach((i, j) => { if (tms[j].start != null && i.k !== 'tip') cand.push(tms[j].start); });
        L.forEach(l => { if (l.di === di && l.start != null && !/^Check-in/.test(l.text)) cand.push(l.start); });
        if (cand.length) first = Math.min(...cand);
        if (first != null) { w = first - WAKE_OUT; }
      }
    }
    if (w != null && w >= 0) L.push({ di, start: w, k: 'wake', src: 'Sveglia', text, pos: 'start', edit: dp + '.wake' });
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
