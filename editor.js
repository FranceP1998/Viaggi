'use strict';
/* =====================================================================
   MODALITÀ PIANIFICA: tutti i moduli si compilano da qui.
   Ogni campo ha data-b="percorso" (dove va scritto nel viaggio):
   il salvataggio avviene quando esci dal campo (gestito in main.js).
   ===================================================================== */

/* ---------- campi ---------- */
function F(label, path, val, o = {}) {
  const type = o.type || 'text';
  const attrs = `data-b="${path}" data-t="${type === 'check' ? 'check' : (o.num ? 'num' : 'str')}"${o.r ? ' data-r="1"' : ''}${o.root ? ` data-root="${o.root}"` : ''}`;
  let inner;
  if (type === 'textarea') inner = `<textarea ${attrs} rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}">${esc(val)}</textarea>`;
  else if (type === 'select') inner = `<select ${attrs}>${o.opts.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(val == null ? '' : val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (type === 'check') inner = `<input type="checkbox" ${attrs}${val ? ' checked' : ''}>`;
  else inner = `<input type="${o.num ? 'text' : type}"${o.num ? ' inputmode="decimal"' : ''} ${attrs} value="${esc(val)}" placeholder="${esc(o.ph || '')}"${o.list ? ` list="${o.list}"` : ''}>`;
  if (type === 'check') return `<label class="chk ${o.cls || ''}">${inner}<span>${esc(label)}</span></label>`;
  return `<label class="f ${o.cls || ''}"><span>${esc(label)}</span>${inner}</label>`;
}
/* pagamenti: acconto (versato in parte) e pagato tutto. Scrivere un importo segna anche la voce come prenotata. */
const foreign = x => x.cur && x.cur !== 'EUR';
const curTag = x => foreign(x) ? ' in ' + x.cur : '';
const payNote = x => foreign(x) ? `<p class="small w-all">Se hai pagato da Revolut o altro, scrivi negli spazi “euro addebitati” quanti euro ti sono stati tolti davvero: conta il cambio di quel giorno. Per il saldo conta solo la parte pagata dopo l'acconto. Se li lasci vuoti il sito converte col suo cambio.</p>` : '';
const accEurF = (p, x) => foreign(x) ? F('Acconto: euro addebitati', p + '.accEur', x.accEur, { num: true, cls: 'sm' }) : '';
const paidEurF = (p, x) => foreign(x) ? F('Saldo: euro addebitati', p + '.paidEur', x.paidEur, { num: true, cls: 'sm' }) : '';
const payFields = (p, x) => F('Acconto versato' + curTag(x), p + '.acc', x.acc, { num: true, cls: 'sm' }) + accEurF(p, x)
  + F('Pagato tutto' + curTag(x) + ' (acconto compreso)', p + '.paid', x.paid, { num: true, cls: 'sm' }) + paidEurF(p, x) + payNote(x);
const optsOf = obj => Object.entries(obj);
const xOpts = t => [['', '–']].concat((t.extras || []).map(e => [e.id, e.title || 'Extra senza nome']));
const curOpts = t => t.curs.map(c => [c, c]);
const dayOpts = t => { const E = eff(t); return [['', '–']].concat(t.days.map(d => { const ei = E.days.findIndex(x => x.id === d.id); return [d.id, (ei >= 0 ? 'Giorno ' + (ei + 1) : 'Giorno non in uso') + (d.title ? ': ' + d.title.slice(0, 24) : '')]; })); };
const btn = (label, a, attrs = '', cls = '') => `<button type="button" class="btn sm ${cls}" data-a="${a}" ${attrs}>${label}</button>`;
const rowActs = (p, i, n) => `<div class="rc-act">
  <button type="button" class="ib" title="Su" data-a="mv" data-p="${p}" data-i="${i}" data-dir="-1"${i === 0 ? ' disabled' : ''}>${icon('up', 16)}</button>
  <button type="button" class="ib" title="Giù" data-a="mv" data-p="${p}" data-i="${i}" data-dir="1"${i === n - 1 ? ' disabled' : ''}>${icon('down', 16)}</button>
  <button type="button" class="ib del" title="Elimina" data-a="del" data-p="${p}" data-i="${i}">${icon('trash', 16)}</button></div>`;
const addBtn = (label, p, k, extra = '') => `<button type="button" class="btn ghost sm" data-a="add" data-p="${p}" data-k="${k}" ${extra}>${icon('plus', 15)} ${label}</button>`;

function sec(t, id, title, ic, body, sub = '') {
  const k = t.id + ':' + id, open = UI.open[k] !== false;
  return `<details class="sec" data-open="${k}"${open ? ' open' : ''}><summary>${icon(ic, 20)}<h2>${title}</h2>${sub ? `<span class="small">${sub}</span>` : ''}</summary><div class="secbody">${body}</div></details>`;
}

/* ---------- fabbriche di nuove voci ---------- */
const NEW = {
  day: () => ({ id: uid(), region: '', title: '', desc: '', items: [], stops: [] }),
  item: () => ({ id: uid(), t: '', dur: '', arr: '', arrNext: false, k: 'visit', x: '' }),
  stop: () => ({ id: uid(), name: '', lat: '', lng: '', alt: '', mode: 'car', night: false, km: '', hrs: '' }),
  cost: () => ({ id: uid(), desc: '', cat: 'Altro', est: false, amt: '', cur: 'EUR', scope: 'pp', mult: 1, perDay: false, toBook: false, paid: '', day: '', status: 'todo', opens: '', deadline: '', ref: '', url: '', notes: '' }),
  extra: () => ({ id: uid(), title: '', blurb: '', group: '', on: false, fx: [] }),
  fx: () => ({ id: uid(), day: '', desc: '', hide: {}, drop: {}, adds: [], costs: [] }),
  xadd: () => ({ id: uid(), t: '', dur: '', arr: '', arrNext: false, k: 'visit', x: '', after: '' }),
  book: () => ({ id: uid(), what: '', status: 'todo', opens: '', deadline: '', url: '', ref: '', notes: '' }),
  leg: () => ({ id: uid(), name: '', from: '', to: '', date: '', want: { cabin: '', hold: '', seat: '' }, chosen: null, opts: [] }),
  opt: () => ({ id: uid(), airline: '', from: '', to: '', dep: '', arr: '', nstops: 0, via: [], dur: '', cur: 'EUR', fares: [NEW.fare('Base')], fare: '', status: 'todo', opens: '', deadline: '', link: '', notes: '', paid: '', ref: '' }),
  fare: name => ({ id: uid(), name: name || '', price: '', incCabin: false, incHold: false, incSeat: false, addCabin: '', addHold: '', addSeat: '', incl: '' }),
  via: () => ({ id: uid(), code: '', arr: '', dep: '' }),
  transport: () => ({ id: uid(), type: 'train', from: '', to: '', date: '', dep: '', arr: '', diffDrop: false, rt: false, retDate: '', retDep: '', retArr: '', rtMode: 'one', fuelL: '', fuelPrice: '', fuelCur: '', fuelExtra: '', freeCancel: false, cancelBy: '', cancelTime: '', operator: '', price: '', cur: 'EUR', scope: 'pp', status: 'todo', ref: '', url: '', notes: '', paid: '' }),
  stay: () => ({ id: uid(), name: '', city: '', lat: '', lng: '', alt: '', in: '', out: '', price: '', mode: 'total', cur: 'EUR', scope: 'sh', status: 'todo', freeCancel: false, cancelBy: '', cancelTime: '', inTime: '', outTime: '', breakfast: false, breakfastTime: '', ref: '', url: '', address: '', notes: '', paid: '' }),
  pack: () => ({ id: uid(), group: '', text: '', done: false }),
  link: () => ({ id: uid(), label: '', url: '', note: '' })
};

/* ---------- pagina di pianificazione ---------- */
function editView(t) {
  const M = t.modules;
  const regions = [...new Set(t.days.map(d => (d.region || '').trim()).filter(Boolean))];
  let h = `<datalist id="regions">${regions.map(r => `<option value="${esc(r)}">`).join('')}</datalist>
  <div class="edhead">
    <div><p class="eyebrow">${icon('gear', 15)} Impostazioni</p><h1 class="disp">${esc(t.name)}</h1></div>
    <div class="inl"><button type="button" class="btn" data-a="view">${icon('check', 16)} Fatto: torna al viaggio</button></div>
  </div>
  <p class="lead">Qui ci sono solo le informazioni generali e le schede da mostrare. Tutto si salva da solo. Giorni, voli, trasporti, alloggi, spese e il resto si aggiungono e si modificano dalle singole schede, coi pulsanti “Aggiungi” e “Modifica”.</p>`;
  h += sec(t, 'general', 'Generale', 'flag', generalEd(t));
  h += sec(t, 'modules', 'Cosa include il viaggio', 'gear', modulesEd(t));
  h += `<div class="edfoot"><button type="button" class="btn" data-a="view">${icon('check', 16)} Fatto: torna al viaggio</button></div>`;
  return h;
}

function generalEd(t) {
  const st = t.done === true ? 'yes' : (t.idea ? 'idea' : '');
  return `<div class="grid">
    ${F('Nome del viaggio', 'name', t.name, { cls: 'w2', r: true })}
    ${F('Partenza', 'start', t.start, { type: 'date', r: true })}
    ${F('Ritorno', 'end', t.end, { type: 'date', r: true })}
    ${F('Persone', 'people', t.people, { num: true, r: true })}
    <label class="f"><span>Valute usate (oltre all’euro)</span><input type="text" data-b="curs" data-t="curs" value="${esc(t.curs.filter(c => c !== 'EUR').join(', '))}" placeholder="es. USD, PEN"></label>
    <label class="f"><span>Stato</span><select data-b="done" data-t="done" data-r="1">
      <option value=""${st === '' ? ' selected' : ''}>In programma</option>
      <option value="idea"${st === 'idea' ? ' selected' : ''}>Progetto (non ancora in programma)</option>
      <option value="yes"${st === 'yes' ? ' selected' : ''}>Fatto</option></select></label>
  </div>
  <p class="small">“In programma” diventa “Fatto” da solo il giorno dopo il ritorno. “Progetto” è per un viaggio solo pensato: sta in una sezione a parte e non conta nei costi previsti.</p>
  ${F('Descrizione (appare in cima alla dashboard)', 'intro', t.intro, { type: 'textarea', rows: 2 })}
  <div class="f"><span>Colore</span><div class="swatches">${TRIP_COLORS.map(c => `<button type="button" class="sw${c === t.color ? ' on' : ''}" style="background:${c}" data-a="color" data-c="${c}" aria-label="Colore ${c}"></button>`).join('')}</div></div>
  <div class="inl" style="margin-top:14px">${btn('Duplica questo viaggio', 'dupTrip', '', 'ghost')} ${btn('Elimina il viaggio', 'delTrip', '', 'danger')}</div>`;
}

function modulesEd(t) {
  return `<div class="modgrid">${MODULES.map(m => `<label class="mod${t.modules[m.id] ? ' on' : ''}"><input type="checkbox" data-b="modules.${m.id}" data-t="check" data-r="1"${t.modules[m.id] ? ' checked' : ''}>
    <span class="mi">${icon(m.ic, 22)}</span><span><b>${m.name}</b><small>${m.desc}</small></span></label>`).join('')}</div>
  <p class="small">Nascondere una scheda non cancella i dati: tornano se la riattivi. I suoi costi non contano più nei totali finché è nascosta.</p>`;
}

/* ---------- itinerario ---------- */
function itinEd(t) {
  let h = '';
  if (!t.days.length) {
    const n = nDays(t);
    h += `<div class="empty"><p>Ancora nessun giorno. ${n ? `Dalle date che hai scelto escono <b>${n} giorni</b>.` : 'Dì quanti giorni dura il viaggio, oppure imposta partenza e ritorno in “Generale”.'}</p>
      <div class="inl"><label class="f" style="width:110px"><span>Quanti giorni</span><input type="text" inputmode="numeric" id="ndays" value="${n || ''}"></label>${btn('Crea i giorni', 'mkDays')}</div></div>`;
  }
  h += t.days.map((d, i) => dayEd(t, d, i)).join('');
  h += `<div class="inl" style="margin-top:12px">${addBtn('Aggiungi un giorno', 'days', 'day')}</div>`;
  if (['map', 'elev', 'km'].some(k => t.modules[k]) && !t.days.some(d => d.stops.length)) h += `<p class="hint">Mappa, altimetria e km usano le “Tappe” di ogni giorno: aggiungine almeno due.</p>`;
  return h;
}

function dayEd(t, d, i) {
  const k = t.id + ':dy:' + d.id, open = UI.open[k] === true, dt = dayDate(t, i), p = `days.${i}`;
  return `<details class="dayed" data-open="${k}"${open ? ' open' : ''}>
  <summary><span class="dn">Giorno ${i + 1}</span><span class="small">${dt ? fmtDate(dt) : ''}</span><b class="dtt">${esc(d.title) || '<i>senza titolo</i>'}</b>${d.region ? `<span class="chip" style="background:${regionColor(t, d.region)}22;color:${regionColor(t, d.region)}">${esc(d.region)}</span>` : ''}</summary>
  <div class="daybody">${dayForm(t, d, i)}
    <div class="inl dayfoot">${btn('Sposta su', 'mv', `data-p="days" data-i="${i}" data-dir="-1"`, 'ghost')}${btn('Sposta giù', 'mv', `data-p="days" data-i="${i}" data-dir="1"`, 'ghost')}${btn('Duplica il giorno', 'dupDay', `data-i="${i}"`, 'ghost')}${btn('Elimina il giorno', 'del', `data-p="days" data-i="${i}"`, 'danger')}</div>
  </div></details>`;
}
function dayForm(t, d, i) {
  const p = `days.${i}`;
  return `<div class="grid">
      ${F('Titolo del giorno', p + '.title', d.title, { cls: 'w2', ph: 'es. Da Lima a Cusco' })}
      ${F('Zona / tappa principale', p + '.region', d.region, { list: 'regions', r: true, ph: 'es. Cusco' })}
    </div>
    ${F('Descrizione', p + '.desc', d.desc, { type: 'textarea', rows: 4, ph: 'Racconta la giornata. Una riga vuota separa i paragrafi.' })}
    ${(t.extras || []).length ? `<div class="grid">${F('Il giorno compare solo se è scelto', p + '.showWith', d.showWith || '', { type: 'select', opts: xOpts(t), r: true })}${F('Il giorno sparisce se è scelto', p + '.hideWith', d.hideWith || '', { type: 'select', opts: xOpts(t), r: true })}</div>` : ''}
    ${(() => { const E = eff(t), ei = E === t ? +p.split('.').pop() : E.days.findIndex(x => x._p === p); return ei < 0 ? '' : autoBox(E, ei); })()}
    <div class="grid">${F('Sveglia (se vuota la calcolo io)', p + '.wake', d.wake || '', { type: 'time', cls: 'sm', r: true })}${F('Niente sveglia questo giorno', p + '.noWake', !!d.noWake, { type: 'check', r: true })}</div>
    <h4 class="sub">Scaletta</h4>
    ${(() => { const tms = dayTimes(d.items); return d.items.map((x, j) => itemEd(p, x, j, d.items.length, i, tms[j])).join(''); })()}
    <div class="inl">${addBtn('Aggiungi una voce', p + '.items', 'item')}</div>
    <h4 class="sub">Tappe <span class="small">(per mappa, altimetria e km: dalla seconda in poi indica come arrivi dalla precedente)</span></h4>
    ${d.stops.map((s, j) => stopEd(t, p, s, j, d.stops.length)).join('')}
    <div class="inl">${addBtn('Aggiungi una tappa', p + '.stops', 'stop')}</div>`;
}

function autoBox(t, di) {
  const a = autoItems(t).filter(x => x.di === di);
  ((t.days[di] || {}).items || []).forEach(i => { if (i._x) a.push({ start: parseT(i.t), end: null, text: i.x, src: 'extra: ' + i._x }); });   // voci portate dagli extra scelti
  if (!a.length) return '';
  a.sort((u, v) => (u.start == null ? (u.pos === 'start' ? -1 : 1e4) : u.start) - (v.start == null ? (v.pos === 'start' ? -1 : 1e4) : v.start));
  return `<div class="autobox"><b>Inserito in automatico dagli altri moduli</b> <span class="small">(gli orari con l’orologio si cambiano qui)</span><ul>${a.map(x => `<li>${x.edit ? `<input type="time" class="tinline" data-b="${x.edit}" data-t="str" data-r="1" value="${x.start != null ? fmtClock(x.start) : ''}">` + ' · ' : x.start != null ? fmtClock(x.start) + (x.end != null ? ' – ' + fmtClock(x.end) : '') + ' · ' : ''}${esc(x.text)} <span class="small">(${x.src})</span></li>`).join('')}</ul></div>`;
}
function itemEd(p, x, j, n, di, tm) {
  const fl = x.k === 'flight', q = `${p}.items.${j}`;
  return `<div class="rowcard slim" data-item="${di}.${j}"><div class="rc-main"><div class="grid items">
    ${F(fl ? 'Decollo' : 'Inizio', q + '.t', x.t, { type: 'time', cls: 'sm' })}
    ${fl ? F('Atterraggio', q + '.arr', x.arr, { type: 'time', cls: 'sm' }) : (x.k === 'tip' ? '<span></span>' : F('Durata', q + '.dur', x.dur, { cls: 'sm', ph: 'es. 2h, 1h30, 45m' }))}
    ${F('Tipo', q + '.k', x.k, { type: 'select', opts: optsOf(KINDS), cls: 'sm', r: true })}
    ${F('Cosa', q + '.x', x.x, { cls: 'grow' })}
    ${fl ? F('Atterra il giorno dopo', q + '.arrNext', x.arrNext, { type: 'check', cls: 'w-all' }) : ''}
  </div><p class="tcalc small">${esc(calcText(x, tm))}</p></div>${rowActs(p + '.items', j, n)}</div>`;
}
function refreshTimes(t, di) {              // aggiorna le scritte degli orari senza ridisegnare la pagina
  const d = t.days[di]; if (!d) return;
  const tms = dayTimes(d.items);
  d.items.forEach((x, j) => { const el = document.querySelector(`[data-item="${di}.${j}"] .tcalc`); if (el) el.textContent = calcText(x, tms[j]); });
}
function stopEd(t, dp, s, j, n) {
  const p = `${dp}.stops.${j}`;
  return `<div class="rowcard"><div class="grid">
    <div class="f w2"><span>Luogo</span><div class="inl tight"><input type="text" data-b="${p}.name" data-t="str" value="${esc(s.name)}" placeholder="es. Machu Picchu" style="flex:1;min-width:120px"><button type="button" class="btn sm" data-a="geo" data-p="${p}">${icon('search', 15)} Cerca</button></div></div>
    ${F('Latitudine', p + '.lat', s.lat, { num: true, cls: 'sm' })}${F('Longitudine', p + '.lng', s.lng, { num: true, cls: 'sm' })}
    ${F('Quota (m)', p + '.alt', s.alt, { num: true, cls: 'sm' })}
    ${F('Come ci arrivi', p + '.mode', s.mode || 'car', { type: 'select', opts: optsOf(MODES), cls: 'sm' })}
    ${F('Km (se li sai)', p + '.km', s.km, { num: true, cls: 'sm' })}${F('Ore (se le sai)', p + '.hrs', s.hrs, { num: true, cls: 'sm' })}
    ${F('Ci dormi', p + '.night', s.night, { type: 'check' })}
  </div>${rowActs(dp + '.stops', j, n)}</div>`;
}

/* ---------- liste generiche ---------- */
function listEd(t, key, kind, rowFn, addLabel) {
  const arr = t[key];
  return (arr.length ? arr.map((x, i) => `<div class="rowcard"><div class="grid">${rowFn(t, x, `${key}.${i}`)}</div>${rowActs(key, i, arr.length)}</div>`).join('') : '<p class="small">Ancora niente.</p>')
    + `<div class="inl">${addBtn(addLabel, key, kind)}</div>`;
}
const statusOpts = optsOf(BOOK_STATUS);
const statusOpts2 = [['todo', BOOK_STATUS.todo], ['booked', 'Prenotato']];
const cancelFields = (p, x) => F('Cancellazione gratuita', p + '.freeCancel', !!x.freeCancel, { type: 'check', cls: 'w-all', r: true })
  + (x.freeCancel ? F('Gratis fino al', p + '.cancelBy', x.cancelBy, { type: 'date' }) + F('Entro le (ora, facoltativa)', p + '.cancelTime', x.cancelTime, { type: 'time', cls: 'sm' }) : '');
const bookFields = (p, x) => F('Stato della prenotazione', p + '.status', x.status === 'paid' ? 'booked' : (x.status || 'todo'), { type: 'select', opts: statusOpts2, r: true }) + F('Si apre il', p + '.opens', x.opens, { type: 'date' }) + F('Prenota entro', p + '.deadline', x.deadline, { type: 'date', r: true }) + cancelFields(p, x);
const bookRow = (t, b, p) => F('Cosa', p + '.what', b.what, { cls: 'w2', ph: 'es. Ingresso Machu Picchu' }) + F('A che punto sei', p + '.status', b.status, { type: 'select', opts: statusOpts, r: true })
  + F('Apre il', p + '.opens', b.opens, { type: 'date' }) + F('Prenota entro', p + '.deadline', b.deadline, { type: 'date', r: true }) + F('Link', p + '.url', b.url, { type: 'url', ph: 'https://…' })
  + cancelFields(p, b) + F('Codice prenotazione', p + '.ref', b.ref) + F('Note', p + '.notes', b.notes, { cls: 'w2' });
function fuelText(t, x) {
  const f = fuelOf(t, x);
  if (!f) return 'Scrivi il consumo e il prezzo del carburante: la spesa compare nei costi come stima.';
  return `Carburante stimato: <b>${money(f.cur, f.cost)}</b> · ${nf0.format(f.km)} km × ${f.l100} l/100 km = ${nf0.format(f.liters)} litri.`
    + (f.n ? ` Km presi da ${f.n} ${f.n === 1 ? 'tragitto' : 'tragitti'} in auto dell’itinerario${f.missing ? `, ma per ${f.missing} manca la posizione: cerca il luogo nelle tappe o scrivi i km a mano` : ''}.` : ' Nell’itinerario non ci sono tragitti in auto: scrivili come tappe “Auto” o aggiungi i km sotto.');
}
const fuelFields = (t, x, p) => F('Consumo medio (litri ogni 100 km)', p + '.fuelL', x.fuelL, { num: true, cls: 'sm', r: true, ph: 'es. 6,5' })
  + F('Prezzo carburante al litro', p + '.fuelPrice', x.fuelPrice, { num: true, cls: 'sm', r: true, ph: 'es. 1,85' }) + F('Valuta del carburante', p + '.fuelCur', x.fuelCur || x.cur || 'EUR', { type: 'select', opts: curOpts(t), cls: 'sm', r: true })
  + F('Km extra (facoltativo)', p + '.fuelExtra', x.fuelExtra, { num: true, cls: 'sm', r: true })
  + '<p class="small w-all">I km extra sono quelli che farai in più rispetto agli spostamenti scritti nelle tappe: giri locali, gite in giornata non inserite, uscite serali. Si sommano ai km dell’itinerario per stimare il carburante. Se hai già scritto tutto nelle tappe, lascia vuoto.</p>'
  + `<p class="small w-all" data-fuel>${fuelText(t, x)}</p>`;
const carRow = (t, x, p) => F('Mezzo', p + '.type', x.type, { type: 'select', opts: optsOf(TRANSPORT_TYPES), r: true }) + F('Noleggiatore', p + '.operator', x.operator, { ph: 'es. Hertz' })
  + F(x.diffDrop ? 'Luogo di ritiro' : 'Dove ritiri e riconsegni (facoltativo)', p + '.from', x.from, { cls: 'w2' })
  + F('Riconsegna in un altro luogo', p + '.diffDrop', !!x.diffDrop, { type: 'check', cls: 'w-all', r: true })
  + (x.diffDrop ? F('Luogo di riconsegna', p + '.to', x.to, { cls: 'w2' }) : '')
  + F('Data di ritiro', p + '.date', x.date, { type: 'date' }) + F('Ora di ritiro', p + '.dep', x.dep, { type: 'time', cls: 'sm' })
  + F('Data di riconsegna', p + '.retDate', x.retDate, { type: 'date' }) + F('Ora di riconsegna', p + '.retDep', x.retDep, { type: 'time', cls: 'sm' })
  + `<p class="small w-all">Nel programma compare di essere alla riconsegna ${CAR_RETURN_BUFFER} minuti prima dell’orario.</p>`
  + fuelFields(t, x, p)
  + F('Prezzo del noleggio', p + '.price', x.price, { num: true, cls: 'sm' }) + F('Valuta', p + '.cur', x.cur, { type: 'select', opts: curOpts(t), r: true, cls: 'sm' })
  + F('Il prezzo è', p + '.scope', x.scope || 'sh', { type: 'select', opts: [['sh', 'in totale'], ['pp', 'a testa']] }) + bookFields(p, x)
  + payFields(p, x) + F('Codice', p + '.ref', x.ref) + F('Link', p + '.url', x.url, { type: 'url' }) + F('Note', p + '.notes', x.notes, { cls: 'w2' });
const transportRow = (t, x, p) => x.type === 'car' ? carRow(t, x, p) : F('Mezzo', p + '.type', x.type, { type: 'select', opts: optsOf(TRANSPORT_TYPES), r: true }) + F('Da', p + '.from', x.from) + F('A', p + '.to', x.to)
  + F('Data', p + '.date', x.date, { type: 'date' }) + F('Partenza', p + '.dep', x.dep, { type: 'time', cls: 'sm' }) + F('Arrivo', p + '.arr', x.arr, { type: 'time', cls: 'sm' })
  + F(x.type === 'car' ? 'Riconsegna in un altro giorno' : 'Andata e ritorno', p + '.rt', !!x.rt, { type: 'check', cls: 'w-all', r: true })
  + (x.rt && x.type === 'car' ? F('Data di riconsegna', p + '.retDate', x.retDate, { type: 'date' }) : '')
  + (x.rt && x.type !== 'car' ? F('Data del ritorno', p + '.retDate', x.retDate, { type: 'date' }) + F('Partenza (ritorno)', p + '.retDep', x.retDep, { type: 'time', cls: 'sm' }) + F('Arrivo (ritorno)', p + '.retArr', x.retArr, { type: 'time', cls: 'sm' }) + F('Il prezzo è', p + '.rtMode', x.rtMode || 'one', { type: 'select', opts: [['one', 'una tariffa unica per andata e ritorno'], ['each', 'per ogni tratta (si conta due volte)']], r: true, cls: 'w2' }) : '')
  + (x.type === 'car' ? fuelFields(t, x, p) : '')
  + F('Compagnia / linea', p + '.operator', x.operator) + F('Prezzo', p + '.price', x.price, { num: true, cls: 'sm' }) + F('Valuta', p + '.cur', x.cur, { type: 'select', opts: curOpts(t), r: true, cls: 'sm', r: true })
  + F('Il prezzo è', p + '.scope', x.scope, { type: 'select', opts: [['pp', 'a testa'], ['sh', 'in totale']] }) + bookFields(p, x)
  + payFields(p, x) + F('Codice', p + '.ref', x.ref) + F('Link', p + '.url', x.url, { type: 'url' }) + F('Note', p + '.notes', x.notes, { cls: 'w2' });
const stayRow = (t, x, p) => F('Nome', p + '.name', x.name, { cls: 'w2', ph: 'es. Hotel Casa Andina' }) + F('Città', p + '.city', x.city) + F('Check-in', p + '.in', x.in, { type: 'date', r: true }) + F('Check-out', p + '.out', x.out, { type: 'date', r: true })
  + F('Ora del check-in', p + '.inTime', x.inTime, { type: 'time', cls: 'sm' }) + F('Ora del check-out', p + '.outTime', x.outTime, { type: 'time', cls: 'sm' })
  + F('Colazione inclusa', p + '.breakfast', !!x.breakfast, { type: 'check', cls: 'w-all', r: true })
  + (x.breakfast ? F('Colazione in hotel alle', p + '.breakfastTime', x.breakfastTime, { type: 'time', cls: 'sm' }) + '<p class="small w-all">Con la colazione in hotel di solito il check-out è più tardi. Gli orari compaiono nel programma e si possono cambiare anche da lì.</p>' : '')
  + F('Prezzo', p + '.price', x.price, { num: true, cls: 'sm' }) + F('Il prezzo è', p + '.mode', x.mode, { type: 'select', opts: [['total', 'per tutto il soggiorno'], ['night', 'a notte']] }) + F('Valuta', p + '.cur', x.cur, { type: 'select', opts: curOpts(t), r: true, cls: 'sm', r: true })
  + F('Importo riferito a', p + '.scope', x.scope, { type: 'select', opts: [['sh', 'tutti insieme'], ['pp', 'ogni persona']] }) + bookFields(p, x)
  + payFields(p, x) + F('Codice', p + '.ref', x.ref) + F('Indirizzo', p + '.address', x.address, { cls: 'w2' })
  + `<div class="f"><span>Posizione sulla mappa</span><div class="inl tight"><button type="button" class="btn sm" data-a="geo" data-p="${p}">${icon('search', 15)} Cerca</button><span class="small">${hasLL(x) ? 'trovata' : 'non impostata'}</span></div></div>` + F('Latitudine', p + '.lat', x.lat, { num: true, cls: 'sm' }) + F('Longitudine', p + '.lng', x.lng, { num: true, cls: 'sm' }) + F('Quota (m)', p + '.alt', x.alt, { num: true, cls: 'sm' }) + F('Link', p + '.url', x.url, { type: 'url' }) + F('Note', p + '.notes', x.notes, { cls: 'w2' })
  + (stayNights(x) ? `<p class="small w-all">${stayNights(x)} notti</p>` : '');
const packRow = (t, x, p) => F('Fatto', p + '.done', x.done, { type: 'check' }) + F('Oggetto', p + '.text', x.text, { cls: 'w2' }) + F('Gruppo', p + '.group', x.group, { ph: 'es. Documenti, Abbigliamento' });
const linkRow = (t, x, p) => F('Nome', p + '.label', x.label, { cls: 'w2' }) + F('Indirizzo', p + '.url', x.url, { type: 'url', cls: 'w2' }) + F('Nota', p + '.note', x.note, { cls: 'w2' });

/* ---------- esperienze facoltative ---------- */
function extraForm(t, e, p) {
  const groups = [...new Set(t.extras.map(x => (x.group || '').trim()).filter(Boolean))];
  return `<datalist id="xgroups">${groups.map(g => `<option value="${esc(g)}">`).join('')}</datalist>
  <div class="grid">${F('Nome', p + '.title', e.title, { cls: 'w2', ph: 'es. Notte a Lima' })}
    ${F('Gruppo (facoltativo)', p + '.group', e.group, { list: 'xgroups', ph: 'es. Machu Picchu: percorso', r: true, cls: 'w2' })}</div>
  ${F('Descrizione', p + '.blurb', e.blurb, { type: 'textarea', rows: 3, ph: 'Cosa comporta, perché sceglierla' })}
  <p class="small">Extra dello stesso gruppo sono alternative: sceglierne una toglie le altre.</p>
  ${F('Scelto (attivo nel programma)', p + '.on', !!e.on, { type: 'check', r: true })}
  <h4 class="sub">Cosa cambia quando è scelto <span class="small">(ogni effetto riguarda un giorno)</span></h4>
  ${e.fx.length ? e.fx.map((f, j) => fxEd(t, e, f, `${p}.fx.${j}`, j)).join('') : '<p class="small">Nessun effetto: l’extra serve solo ad attivare i giorni che dipendono da lui (nel giorno scegli “compare solo se è scelto”).</p>'}
  <div class="inl">${addBtn('Aggiungi un effetto', p + '.fx', 'fx')}</div>`;
}
function fxEd(t, e, f, p, j) {
  const day = t.days.find(d => d.id === f.day), its = day ? day.items : [], cs = t.costs.filter(c => c.day === f.day);
  const title = day ? 'Giorno: ' + (day.title || 'senza titolo') : 'Nuovo effetto';
  const afterOpts = [['', 'in fondo'], ['__first', 'all’inizio']].concat(its.map(i => [i.id, 'dopo: ' + ((i.t ? i.t + ' ' : '') + (i.x || '')).slice(0, 36)]));
  return `<details class="rowcard fxcard" data-open="${t.id}:fx:${f.id}"${UI.open[t.id + ':fx:' + f.id] === false ? '' : ' open'}><summary><b>${esc(title)}</b> <span class="small">· ${f.adds.length} aggiunte · ${Object.values(f.hide).filter(Boolean).length} tolte · ${f.costs.length} costi</span></summary>
    <div class="grid">${F('Giorno', p + '.day', f.day, { type: 'select', opts: dayOpts(t), r: true, cls: 'w2' })}</div>
    ${f.day ? `${F('Testo da aggiungere alla descrizione del giorno', p + '.desc', f.desc, { type: 'textarea', rows: 2 })}
    ${its.length ? `<h5 class="sub">Voci della scaletta da togliere</h5>${its.map(i => F(((i.t ? i.t + ' · ' : '') + (i.x || 'voce')).slice(0, 70), `${p}.hide.${i.id}`, !!f.hide[i.id], { type: 'check' })).join('')}` : ''}
    ${cs.length ? `<h5 class="sub">Spese del giorno da togliere</h5>${cs.map(c => F((c.desc || 'spesa') + ' (' + (c.amt === '' ? '–' : c.amt) + ' ' + (c.cur || '') + ')', `${p}.drop.${c.id}`, !!f.drop[c.id], { type: 'check' })).join('')}` : ''}
    <h5 class="sub">Voci da aggiungere alla scaletta</h5>
    ${f.adds.map((a, k) => `<div class="rowcard slim"><div class="rc-main"><div class="grid items">${F('Dove', `${p}.adds.${k}.after`, a.after || '', { type: 'select', opts: afterOpts, cls: 'w2' })}${F('Inizio', `${p}.adds.${k}.t`, a.t, { type: 'time', cls: 'sm' })}${F('Durata', `${p}.adds.${k}.dur`, a.dur, { cls: 'sm', ph: '2h' })}${F('Tipo', `${p}.adds.${k}.k`, a.k, { type: 'select', opts: optsOf(KINDS), cls: 'sm' })}${F('Cosa', `${p}.adds.${k}.x`, a.x, { cls: 'grow' })}</div></div>${rowActs(p + '.adds', k, f.adds.length)}</div>`).join('')}
    <div class="inl">${addBtn('Aggiungi una voce', p + '.adds', 'xadd')}</div>
    <h5 class="sub">Spese da aggiungere</h5>
    ${f.costs.map((c, k) => `<div class="rowcard"><div class="grid">${costForm(t, c, `${p}.costs.${k}`, true)}</div>${rowActs(p + '.costs', k, f.costs.length)}</div>`).join('')}
    <div class="inl">${addBtn('Aggiungi una spesa', p + '.costs', 'cost')}</div>` : '<p class="small">Scegli prima il giorno.</p>'}
    <div class="inl dayfoot">${btn('Elimina questo effetto', 'del', `data-p="${p.replace(/\.\d+$/, '')}" data-i="${j}"`, 'danger')}</div></details>`;
}

/* ---------- costi ---------- */
function costForm(t, c, p, inFx) {
  const bk = BOOK_CATS.includes(c.cat) || c.toBook;
  return `${F('Voce', `${p}.desc`, c.desc, { cls: 'w2', ph: 'es. Pranzi' })}${F('Categoria', `${p}.cat`, c.cat, { type: 'select', opts: COST_CATS.map(x => [x, x]), r: true })}
    ${F('Importo', `${p}.amt`, c.amt, { num: true, cls: 'sm', r: true })}${F('Valuta', `${p}.cur`, c.cur, { type: 'select', opts: curOpts(t), cls: 'sm', r: true })}
    ${F('È', `${p}.scope`, c.scope, { type: 'select', opts: [['pp', 'a testa'], ['sh', 'in totale']], r: true })}
    ${c.perDay ? '' : F('Volte', `${p}.mult`, c.mult, { num: true, cls: 'sm', r: true })}
    ${F('Ogni giorno del viaggio (si moltiplica per i giorni)', `${p}.perDay`, !!c.perDay, { type: 'check', cls: 'w-all', r: true })}
    ${inFx ? '' : F('Giorno', `${p}.day`, c.day, { type: 'select', opts: dayOpts(t) })}
    ${F('È una stima (non è ancora da pagare)', `${p}.est`, c.est, { type: 'check', cls: 'w-all', r: true })}
    ${BOOK_CATS.includes(c.cat) ? '' : F('Compare in “Da prenotare”', `${p}.toBook`, !!c.toBook, { type: 'check', cls: 'w-all', r: true })}
    ${F('Acconto versato' + curTag(c), `${p}.acc`, c.acc, { num: true, cls: 'sm' })}${accEurF(p, c)}
    <div class="f"><span>Pagato tutto${curTag(c)} (acconto compreso)</span><div class="inl tight"><input type="text" inputmode="decimal" data-b="${p}.paid" data-t="num" data-r="1" value="${esc(c.paid)}" style="width:90px">${btn('Calcola', 'paidEst', `data-p="${p}"`, 'ghost')}</div></div>${paidEurF(p, c)}${payNote(c)}
    ${bk ? bookFields(p, c) + F('Codice prenotazione', `${p}.ref`, c.ref) + F('Link', `${p}.url`, c.url || '', { type: 'url' }) : ''}
    ${F('Note', `${p}.notes`, c.notes || '', { cls: 'w2' })}`;
}
function costsEd(t) {
  const T = totals(t), others = T.lines.filter(l => l.src !== 'costs');
  let h = `<p class="small">Importi “a testa” si moltiplicano per le persone (${t.people}). “Volte” serve per cose ripetute, per esempio i pasti per ogni giorno.</p>`;
  h += t.costs.map((c, i) => `<div class="rowcard"><div class="grid">${costForm(t, c, `costs.${i}`)}</div>${rowActs('costs', i, t.costs.length)}</div>`).join('');
  h += `<div class="inl">${addBtn('Aggiungi una spesa', 'costs', 'cost')}</div>`;
  if (others.length) h += `<h4 class="sub">Calcolate dagli altri moduli</h4><table class="mini">${others.map(l => `<tr><td>${esc(l.desc)}</td><td class="small">${{ flights: 'Voli', transport: 'Trasporti', stays: 'Alloggi', fuel: 'Carburante' }[l.src]}</td><td>${eur(l.eur)}${l.isPaid ? ' <span class="paidtag">pagato</span>' : ''}</td></tr>`).join('')}</table>`;
  h += ratesBlock(t, T);
  return h;
}

function ratesBlock(t, T) {
  let h = '';
  const foreign = t.curs.filter(c => c !== 'EUR');
  if (foreign.length) {
    h += `<h4 class="sub">Cambio <span class="small">(quante unità per 1 €)</span></h4><div class="grid">${foreign.map(c => `<label class="f"><span>${c}</span><input type="text" inputmode="decimal" data-b="rateOv.${c}" data-t="num" data-r="1" value="${esc(t.rateOv[c] || '')}" placeholder="${S.rates[c] ? nfp.format(S.rates[c]) + ' (di mercato)' : 'non disponibile'}"></label>`).join('')}</div>
    <div class="inl">${btn('Aggiorna i cambi di mercato', 'rates', '', 'ghost')}${btn('Blocca il cambio di oggi per questo viaggio', 'lockRates', '', 'ghost')}</div>
    <p class="small">Se lasci il campo vuoto si usa il cambio di mercato, che cambia ogni giorno. “Blocca” lo fissa: utile per i viaggi già fatti, così le spese non variano più.${T.missing.length ? ` <b class="warnt">Manca il cambio per ${T.missing.join(', ')}.</b>` : ''}</p>`;
  }
  return h;
}
function ratesForm(t) {
  return `<label class="f"><span>Valute usate (oltre all’euro)</span><input type="text" data-b="curs" data-t="curs" value="${esc(t.curs.filter(c => c !== 'EUR').join(', '))}" placeholder="es. USD, MAD"></label>
  <p class="small">Scrivi i codici di tre lettere separati da virgola. Poi imposti il cambio qui sotto, oppure lasci quello di mercato.</p>` + ratesBlock(t, totals(t));
}

/* ---------- voli ---------- */

function flightsEd(t) {
  const legs = t.flights.legs;
  let h = `<p class="small">Una “tratta” è un viaggio da A a B (per esempio Andata e Ritorno). Dentro inserisci le offerte che trovi: per ognuna indichi orari, scali e una o più <b>tariffe</b> (Base, Light, Smart…) con prezzo a testa, cosa include e quanto costano gli extra. Poi dici cosa vuoi portare e il sito calcola quale conviene. Il volo scelto entra nell’itinerario e nei costi.</p>
  <datalist id="fareNames">${['Base', 'Light', 'Basic', 'Standard', 'Smart', 'Plus', 'Flex', 'Comfort'].map(x => `<option value="${x}">`).join('')}</datalist>`;
  h += legs.map((l, i) => {
    const p = `flights.legs.${i}`;
    return `<div class="legcard"><div class="grid">
      ${F('Nome tratta', p + '.name', l.name, { ph: 'es. Andata', cls: 'w2' })}${F('Da', p + '.from', l.from, { ph: 'es. Torino' })}${F('A', p + '.to', l.to, { ph: 'es. Marrakech' })}${F('Data', p + '.date', l.date, { type: 'date' })}</div>
      ${l.opts.map((o, j) => optEd(t, l, o, `${p}.opts.${j}`, j, l.opts.length)).join('')}
      <div class="inl">${addBtn('Aggiungi un’offerta', p + '.opts', 'opt')}</div>
      ${flightCompare(t, l, true)}
      <div class="inl dayfoot">${btn('Sposta su', 'mv', `data-p="flights.legs" data-i="${i}" data-dir="-1"`, 'ghost')}${btn('Sposta giù', 'mv', `data-p="flights.legs" data-i="${i}" data-dir="1"`, 'ghost')}${btn('Elimina la tratta', 'del', `data-p="flights.legs" data-i="${i}"`, 'danger')}</div>
    </div>`;
  }).join('');
  h += `<div class="inl">${addBtn('Aggiungi una tratta', 'flights.legs', 'leg')}</div>`;
  return h;
}

const STOP_OPTS = [[0, 'Nessuno scalo'], [1, '1 scalo'], [2, '2 scali'], [3, '3 scali'], [4, 'Più di 3 (4)']];
function flightInfo(t, o, p, leg) {
  const s = (o.from && o.to && o.dep && o.arr) ? flightSegs(t, o) : null;
  const tzfix = s && s.missing.length ? `<p class="warn">${icon('flag', 15)} Non conosco il fuso orario di ${s.missing.map(esc).join(', ')}. Scrivilo qui sotto (es. Europe/Rome) e lo ricordo.</p><div class="grid">${s.missing.map(c => F('Fuso di ' + c, 'tz.' + c, (t.tz || {})[c] || '', { ph: 'es. Europe/Rome' })).join('')}</div>` : '';
  return `<div class="flinfo"><div data-soft="sum" data-leg="${leg.id}" data-opt="${o.id}">${flightSum(t, o, p)}</div>${tzfix}</div>`;
}
function flightSum(t, o, p) {                       // riepilogo calcolato: tratti, soste, durata con i fusi orari
  if (!o.from || !o.to || !o.dep || !o.arr) return '<p class="small">Inserisci i codici degli aeroporti (es. TRN, RAK) e gli orari: il sito calcola da solo la durata, con i fusi orari e l’ora legale.</p>';
  const s = flightSegs(t, o); let h = '';
  s.segs.forEach((sg, i) => {
    h += `<p>${icon('plane', 14)} <b>${esc(sg.from || '?')} → ${esc(sg.to || '?')}</b> <span class="small">${esc(fmtDT(sg.dep) || '–')} → ${esc(fmtDT(sg.arr) || '–')}${sg.min != null ? ' · ' + (sg.min > 0 ? fmtMin(sg.min) + ' di volo' : '<b class="bad">orari da controllare</b>') : ''}</span></p>`;
    if (i < s.segs.length - 1) h += `<p class="small lay">scalo a ${esc(sg.to || '?')}: ${s.lay[i] == null ? '–' : s.lay[i] >= 0 ? fmtMin(s.lay[i]) : '<b class="bad">ripartenza prima dell’arrivo</b>'}</p>`;
  });
  if (s.total != null && !s.bad) h += `<p class="tot"><b>Durata totale: ${fmtMin(s.total)}</b> <span class="small">(ora locale di partenza ${s.tzFrom}, di arrivo ${s.tzTo})</span></p>`;
  else if (s.bad) h += '<p class="warn">Gli orari non tornano: controlla date e ore.</p>';
  else if (!s.missing.length) h += '<p class="small">Durata non calcolabile.</p>';
  return h;
}
function fareTot(t, leg, o, f) {
  const c = fareCost(t, leg, o, f);
  return has(f.price) ? `Con le tue scelte (${esc(wantsText(t, leg))}): <b>${money(o.cur || 'EUR', c.tot)}</b>${c.missing.length ? ` <span class="bad">· manca il prezzo di: ${c.missing.join(', ')}</span>` : ''}` : 'Inserisci il prezzo a testa.';
}
function fareEd(t, leg, o, f, p, j, n) {
  return `<div class="farecard"><div class="grid">
    ${F('Nome tariffa', p + '.name', f.name, { list: 'fareNames', ph: 'es. Light', r: true })}${F('Prezzo a testa', p + '.price', f.price, { num: true, cls: 'sm', r: true })}
    ${F('Bagaglio a mano incluso', p + '.incCabin', f.incCabin, { type: 'check', r: true })}${F('Bagaglio in stiva incluso', p + '.incHold', f.incHold, { type: 'check', r: true })}${F('Posto scelto incluso', p + '.incSeat', f.incSeat, { type: 'check', r: true })}
    ${F('Aggiunta bagaglio a mano', p + '.addCabin', f.addCabin, { num: true, cls: 'sm', r: true, ph: 'a pezzo' })}${F('Aggiunta bagaglio in stiva', p + '.addHold', f.addHold, { num: true, cls: 'sm', r: true, ph: 'a pezzo' })}${F('Aggiunta posto scelto', p + '.addSeat', f.addSeat, { num: true, cls: 'sm', r: true, ph: 'a persona' })}
    ${F('Cosa è incluso (note)', p + '.incl', f.incl, { cls: 'w2', ph: 'es. zaino piccolo, check-in online gratis' })}
  </div><p class="small faretot" data-soft="fare" data-leg="${leg.id}" data-opt="${o.id}" data-fare="${f.id}">${fareTot(t, leg, o, f)}</p>
  <div class="inl">${n > 1 ? btn('Elimina questa tariffa', 'del', `data-p="${p.replace(/\.\d+$/, '')}" data-i="${j}"`, 'danger') : ''}</div></div>`;
}
function optForm(t, leg, o, p) {
  const via = (o.via || []).map((v, i) => `<div class="grid viarow"><div class="f viahd"><span>Scalo ${i + 1}</span></div>${F('Aeroporto', `${p}.via.${i}.code`, v.code, { cls: 'sm', ph: 'es. MAD', r: true })}${F('Arrivo nello scalo', `${p}.via.${i}.arr`, v.arr, { type: 'datetime-local', r: true })}${F('Ripartenza', `${p}.via.${i}.dep`, v.dep, { type: 'datetime-local', r: true })}</div>`).join('');
  return `<div class="optbody">
    <div class="grid">
    ${F('Compagnia', p + '.airline', o.airline, { r: true })}${F('Da (aeroporto)', p + '.from', codeOf(o.from) || o.from, { cls: 'sm', ph: 'es. TRN', r: true })}${F('A (aeroporto)', p + '.to', o.to, { cls: 'sm', ph: 'es. RAK', r: true })}
    ${F('Partenza (ora locale)', p + '.dep', o.dep, { type: 'datetime-local', r: true })}${F('Arrivo (ora locale)', p + '.arr', o.arr, { type: 'datetime-local', r: true })}
    ${F('Scali', p + '.nstops', o.nstops || 0, { type: 'select', opts: STOP_OPTS, cls: 'sm', r: true })}${F('Valuta', p + '.cur', o.cur, { type: 'select', opts: curOpts(t), cls: 'sm', r: true })}</div>
    ${via}${flightInfo(t, o, p, leg)}
    ${F('Durata a mano (solo se non si calcola da sola)', p + '.dur', o.dur, { cls: 'w2', ph: 'es. 9h 40' })}
    <h4 class="sub">Tariffe di questa offerta</h4>
    ${(o.fares || []).map((f, k) => fareEd(t, leg, o, f, `${p}.fares.${k}`, k, o.fares.length)).join('')}
    <div class="inl">${addBtn('Aggiungi tariffa', p + '.fares', 'fare')}</div>
    <div class="grid" style="margin-top:10px">${bookFields(p, o)}${payFields(p, o)}${F('Codice prenotazione', p + '.ref', o.ref)}${F('Link', p + '.link', o.link, { type: 'url' })}${F('Note', p + '.notes', o.notes, { cls: 'w2' })}</div>
  </div>`;
}
function optEd(t, leg, o, p, j, n) {
  return `<div class="rowcard">${optForm(t, leg, o, p)}${rowActs(p.replace(/\.\d+$/, ''), j, n)}</div>`;
}
function wantsBox(t, leg) {
  const i = t.flights.legs.indexOf(leg), p = `flights.legs.${i}.want`, L = { cabin: 'Bagagli a mano', hold: 'Bagagli in stiva', seat: 'Posti scelti' };
  return `<div class="wantbox"><b>Cosa vuoi portare in questa tratta</b> <span class="small">· ${t.people} ${t.people === 1 ? 'persona' : 'persone'}. Scrivi quanti ne vuoi in totale (anche solo 1 su 2 persone): se la tariffa li include già non paghi nulla.</span><div class="grid">${EXTRAS.map(x => F(L[x.k], `${p}.${x.k}`, (leg.want || {})[x.k], { num: true, cls: 'sm', r: true, ph: '0' })).join('')}</div></div>`;
}
function flightCompare(t, leg, edit) {
  if (!edit && !flightRows(t, leg).length) return '<p class="small">Nessuna offerta con il prezzo.</p>';
  return wantsBox(t, leg) + `<div data-soft="cmp" data-leg="${leg.id}">${cmpInner(t, leg)}</div>`;
}
function cmpInner(t, leg) {
  const rows = flightRows(t, leg);
  if (!rows.length) return '';
  const best = rows[0], second = rows[1];
  const verdict = `<p class="verdict">${icon('check', 16)} Con <b>${esc(wantsText(t, leg))}</b> conviene <b>${esc(best.o.airline || 'volo')} · ${esc(fareName(best.f))}</b>: <b>${eur(best.eur)}</b>${second ? ` <span class="small">(la successiva, ${esc(second.o.airline || 'volo')} · ${esc(fareName(second.f))}, costa ${eur(second.eur - best.eur)} in più)</span>` : ''}</p>`;
  return verdict + `<div class="tblwrap"><table class="tbl"><thead><tr><th>Offerta e tariffa</th><th>Orari</th><th>Durata</th><th>Incluso</th><th class="r">Totale</th><th></th></tr></thead><tbody>
  ${rows.map(r => { const o = r.o, f = r.f, chosen = leg.chosen === o.id && (chosenFare(o) || {}).id === f.id, ns = (o.via || []).length;
    const inc = [f.incCabin ? 'a mano' : '', f.incHold ? 'stiva' : '', f.incSeat ? 'posto' : ''].filter(Boolean).join(', ');
    return `<tr class="${chosen ? 'chosen' : ''}"><td><b>${esc(o.airline || '–')}</b> · ${esc(fareName(f))}${r.cheapest ? ' <span class="chip ok">più economico</span>' : ''}${r.fastShow ? ' <span class="chip">più veloce</span>' : ''}${o.link ? ` <a href="${esc(o.link)}" target="_blank" rel="noopener">link</a>` : ''}</td>
    <td>${o.from || o.to ? esc(codeOf(o.from) + ' → ' + codeOf(o.to)) + '<br>' : ''}<span class="small">${fmtDT(o.dep) || '–'}${o.arr ? ' → ' + fmtDT(o.arr) : ''}<br>${ns ? ns + (ns === 1 ? ' scalo' : ' scali') : 'diretto'}</span></td>
    <td>${r.dur != null ? fmtMin(r.dur) : '–'}</td>
    <td class="small">${esc(inc || 'solo zaino piccolo')}${f.incl ? '<br>' + esc(f.incl) : ''}</td>
    <td class="r"><b>${eur(r.eur)}</b>${r.cur !== 'EUR' ? `<br><span class="small">${money(r.cur, r.c.tot)}</span>` : ''}<br><span class="small">${r.c.P} × ${money(r.cur, num(f.price) || 0)}${r.c.parts.length ? ' + ' + esc(r.c.parts.join(' + ')) : ''}</span>${r.c.missing.length ? `<br><span class="small bad">manca il prezzo di: ${r.c.missing.join(', ')}</span>` : ''}</td>
    <td class="r"><button type="button" class="btn sm${chosen ? '' : ' ghost'}" data-a="chooseOpt" data-leg="${leg.id}" data-opt="${o.id}" data-fare="${f.id}">${chosen ? icon('check', 14) + ' Scelto' : 'Scegli'}</button></td></tr>`; }).join('')}
  </tbody></table></div>`;
}
