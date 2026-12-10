'use strict';
/* =====================================================================
   AVVIO, navigazione, pulsanti e finestre di dialogo.
   Indirizzi:  #/            panoramica
               #/t/ID        dashboard del viaggio
               #/t/ID/edit   pianificazione del viaggio
   ===================================================================== */

const app = document.getElementById('app');
const dlg = document.getElementById('dlg');
function curRoute() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  if (p[0] === 't' && tripById(p[1])) return { view: p[2] === 'edit' ? 'edit' : 'trip', id: p[1] };
  return { view: 'home', id: null };
}
const curTrip = () => { const r = curRoute(); return r.id ? tripById(r.id) : null; };
let lastKey = '';

function render() {
  const r = curRoute(), t = r.id ? tripById(r.id) : null;
  const key = r.view + ':' + (r.id || ''), y = window.scrollY;
  const main = r.view === 'edit' ? editView(t) : r.view === 'trip' ? tripView(eff(t)) : homeView();
  app.innerHTML = `<header class="topbar"><button type="button" class="ib" data-a="nav" aria-label="Menu">${icon('menu', 22)}</button><b>${t ? esc(t.name) : 'I miei viaggi'}</b></header>
    <div class="shell"><aside id="side">${sidebarHTML(t ? t.id : '')}</aside><div class="scrim" data-a="nav"></div><div id="content"><div class="wrap">${main}</div></div></div>`;
  document.title = t ? t.name + ' · Viaggi' : 'I miei viaggi';
  window.scrollTo(0, key === lastKey ? y : 0); lastKey = key;
  if (r.view === 'trip') {
    const tab = UI.tab[t.id];
    if (tab === 'map') initMap(eff(t));
    if (['map', 'km', 'elev'].includes(tab)) ensureRoutes(eff(t));
  }
  if (ITEM && dlg.open) refreshItem();
}
window.addEventListener('hashchange', () => { document.body.classList.remove('nav-open'); render(); });

/* ---------- finestre ---------- */
const dlg2 = document.getElementById('dlg2');                      // finestra sopra la scheda: ricerca luoghi
function openDlg(html) { dlg.className = ''; dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
function openDlg2(html) { dlg2.innerHTML = html; if (!dlg2.open) dlg2.showModal(); }
dlg.addEventListener('click', ev => { if (ev.target === dlg) dlg.close(); });
dlg2.addEventListener('click', ev => { if (ev.target === dlg2) dlg2.close(); });

/* ---------- scheda "Aggiungi / Modifica" (finestra a tutto schermo sul telefono) ----------
   Mostra il modulo di UNA voce. I campi si salvano da soli: "Fatto" chiude e la voce è già nel programma.
   Una voce nuova lasciata vuota, o annullata, sparisce da sola. */
let ITEM = null;                                                    // { kind, path, isNew, snap }
const ITEM_ARR = { day: 'days', leg: 'flights.legs', transport: 'transport', stay: 'stays', cost: 'costs', book: 'book', pack: 'packing', link: 'links', extra: 'extras' };
const ITEM_NAME = { day: 'giorno', leg: 'tratta', opt: 'offerta di volo', transport: 'trasporto', stay: 'alloggio', cost: 'spesa', book: 'voce da prenotare', pack: 'oggetto', link: 'link', extra: 'extra' };
const ITEM_NEW = { day: 'Nuovo giorno', leg: 'Nuova tratta', opt: 'Nuova offerta di volo', transport: 'Nuovo trasporto', stay: 'Nuovo alloggio', cost: 'Nuova spesa', extra: 'Nuovo extra', book: 'Nuova voce da prenotare', pack: 'Nuovo oggetto', link: 'Nuovo link' };
const snapOf = o => JSON.stringify(o, (k, v) => k === 'id' ? undefined : v);
function itemForm(t) {
  const { kind, path } = ITEM;
  if (kind === 'rates') return ratesForm(t);
  if (kind === 'pickday') return `<p class="small">Le tappe (luoghi con la posizione) stanno dentro ogni giorno: scegli il giorno.</p><div class="daylist">${eff(t).days.length ? eff(t).days.map((d, i) => { const dt = dayDate(eff(t), i); return `<button type="button" class="daybtn" data-a="editItem" data-k="day" data-p="${d._p}"><b>Giorno ${i + 1}</b><span class="small">${dt ? fmtDate(dt) : ''} ${esc(d.title || '')}</span><span class="small">${d.stops.length} ${d.stops.length === 1 ? 'tappa' : 'tappe'}</span></button>`; }).join('') : '<p class="small">Prima aggiungi un giorno dalla scheda Itinerario.</p>'}</div>`;
  const o = getPath(t, path); if (!o) return null;
  const i = +path.split('.').pop();
  switch (kind) {
    case 'day': return dayForm(t, o, i);
    case 'leg': return `<div class="grid">${F('Nome tratta', path + '.name', o.name, { ph: 'es. Andata', cls: 'w2' })}${F('Da', path + '.from', o.from, { ph: 'es. Torino' })}${F('A', path + '.to', o.to, { ph: 'es. Marrakech' })}${F('Data', path + '.date', o.date, { type: 'date' })}</div>`;
    case 'opt': return optForm(t, getPath(t, path.replace(/\.opts\.\d+$/, '')), o, path);
    case 'transport': return `<div class="grid">${transportRow(t, o, path)}</div>`;
    case 'stay': return `<div class="grid">${stayRow(t, o, path)}</div>`;
    case 'cost': return `<div class="grid">${costForm(t, o, path, /\.fx\./.test(path))}</div>`;
    case 'extra': return extraForm(t, o, path);
    case 'book': return `<div class="grid">${bookRow(t, o, path)}</div>`;
    case 'pack': return `<div class="grid">${packRow(t, o, path)}</div>`;
    case 'link': return `<div class="grid">${linkRow(t, o, path)}</div>`;
  }
  return null;
}
function itemTitle(t) {
  const { kind, path, isNew } = ITEM;
  if (kind === 'rates') return 'Valute e cambi';
  if (kind === 'pickday') return 'Tappe: scegli il giorno';
  if (isNew) return ITEM_NEW[kind];
  if (kind === 'day') { const E = eff(curTrip()), ei = E.days.findIndex(x => x._p === path); return 'Modifica giorno' + (ei >= 0 ? ' ' + (ei + 1) : ' (nascosto)'); }
  return 'Modifica ' + ITEM_NAME[kind];
}
const sheetData = t => `<datalist id="regions">${[...new Set(t.days.map(d => (d.region || '').trim()).filter(Boolean))].map(r => `<option value="${esc(r)}">`).join('')}</datalist><datalist id="fareNames">${['Base', 'Light', 'Basic', 'Standard', 'Smart', 'Plus', 'Flex', 'Comfort'].map(x => `<option value="${x}">`).join('')}</datalist>`;
function sheetHTML(t) {
  const { kind, path, isNew } = ITEM, real = !!ITEM_NAME[kind] && kind in ITEM_NAME && !['rates', 'pickday'].includes(kind);
  const foot = real ? `<div class="sheet-foot">${kind === 'day' && !isNew ? btn('Duplica il giorno', 'dupDay', `data-i="${path.split('.').pop()}"`, 'ghost') : ''}${isNew ? '' : btn('Elimina', 'delItem', '', 'danger')}</div>` : '';
  return `<div class="sheet"><div class="sheet-head"><button type="button" class="linkbtn" data-a="itemCancel">${isNew ? 'Annulla' : 'Chiudi'}</button><b>${esc(itemTitle(t))}</b><button type="button" class="btn sm" data-a="itemDone">Fatto</button></div>
    <div class="sheet-body" id="sheetbody">${sheetData(t)}${itemForm(t)}</div>${foot}</div>`;
}
function openItem(kind, path, isNew) {
  const t = curTrip(); if (!t) return;
  ITEM = { kind, path, isNew: !!isNew, snap: path && getPath(t, path) ? snapOf(getPath(t, path)) : '' };
  if (itemForm(t) == null) { ITEM = null; return; }
  dlg.className = 'sheetdlg'; dlg.innerHTML = sheetHTML(t); if (!dlg.open) dlg.showModal();
  const sb = document.getElementById('sheetbody'); if (sb) sb.scrollTop = 0;
}
function refreshItem() {                                           // dopo ogni modifica che ridisegna la pagina: ridisegna anche la scheda
  const t = curTrip(); if (!t || !ITEM) return;
  const f = itemForm(t), sb = document.getElementById('sheetbody');
  if (f == null || !sb) { ITEM = null; if (dlg.open) dlg.close(); return; }
  const y = sb.scrollTop; sb.innerHTML = sheetData(t) + f; sb.scrollTop = y;
  const h = dlg.querySelector('.sheet-head b'); if (h) h.textContent = itemTitle(t);
}
function removeAt(t, p, i) {                                       // toglie una voce da un elenco e pulisce i collegamenti
  const arr = getPath(t, p), x = arr[i]; arr.splice(i, 1);
  if (p === 'days') { t.costs.forEach(c => { if (c.day === x.id) c.day = ''; }); (t.extras || []).forEach(e => e.fx.forEach(f => { if (f.day === x.id) f.day = ''; })); }
  if (p === 'extras') t.days.forEach(d => { if (d.showWith === x.id) d.showWith = ''; if (d.hideWith === x.id) d.hideWith = ''; });
  if (/\.fares$/.test(p)) { const o = getPath(t, p.replace(/\.fares$/, '')); if (o.fare === x.id) o.fare = ''; }
  if (/\.opts$/.test(p)) { const leg = getPath(t, p.replace(/\.opts$/, '')); if (leg.chosen === x.id) leg.chosen = null; }
}
dlg.addEventListener('close', () => {
  const it = ITEM; ITEM = null; dlg.className = '';
  if (!it) return;
  const t = curTrip();
  if (t && it.isNew && it.path) {
    const o = getPath(t, it.path);
    if (o && (it.discard || snapOf(o) === it.snap)) { const ix = it.path.lastIndexOf('.'); removeAt(t, it.path.slice(0, ix), +it.path.slice(ix + 1)); save(); }
  }
  render();
});

function openNewTrip() {
  openDlg(`<form data-form="newTrip"><h3 class="disp">Nuovo viaggio</h3>
    <label class="f"><span>Nome</span><input type="text" name="name" required placeholder="es. Islanda in agosto"></label>
    <div class="grid2c"><label class="f"><span>Partenza</span><input type="date" name="start"></label><label class="f"><span>Ritorno</span><input type="date" name="end"></label></div>
    <label class="f" style="width:120px"><span>Persone</span><input type="number" name="people" min="1" value="2"></label>
    <p class="small" style="margin:6px 0 8px"><b>Cosa include?</b> Potrai cambiare tutto dopo.</p>
    <div class="modgrid compact">${MODULES.map(m => `<label class="mod${m.def ? ' on' : ''}"><input type="checkbox" name="m_${m.id}"${m.def ? ' checked' : ''}><span class="mi">${icon(m.ic, 20)}</span><span><b>${m.name}</b></span></label>`).join('')}</div>
    <div class="tplbox"><p class="small"><b>Oppure parti da un modello</b> (un viaggio già compilato):</p><button type="button" class="btn ghost sm" data-a="tpl" data-id="peru">${icon('star', 15)} Perù, 15 giorni con esperienze facoltative</button></div>
    <div class="inl" style="margin-top:16px"><button class="btn" type="submit">Crea e pianifica</button><button type="button" class="btn ghost" data-a="closeDlg">Annulla</button></div></form>`);
}
function openSettings() {
  const c = sbConfig();
  let sync;
  if (!c) sync = `<p>Per tenere i viaggi anche su Drive (e vederli da telefono e computer) serve lo script Google: la guida è nel file <b>README.md</b>. Quando l’hai pubblicato, incolla qui l’indirizzo (finisce con <b>/exec</b>).</p>
    <div class="inl"><input type="text" id="sburl" placeholder="https://script.google.com/macros/s/…/exec" style="flex:1;min-width:220px"><button type="button" class="btn sm" data-a="saveUrl">Salva</button></div>`;
  else if (!c.code) sync = `<p>Script trovato. Crea un codice nuovo (primo dispositivo) oppure incolla quello che hai già.</p>
    <div class="inl"><button type="button" class="btn sm" data-a="syncNew">Crea un nuovo codice</button><input type="text" id="synccode" placeholder="oppure incolla un codice" style="width:240px"><button type="button" class="btn ghost sm" data-a="syncJoin">Collega</button></div>
    <p class="small" data-syncstat>${esc(syncText())}</p>`;
  else sync = `<p><b>${S.sync && S.sync.err ? 'Salvataggio su Drive non collegato.' : 'Salvataggio su Drive attivo.'}</b> <span data-syncstat>${esc(syncText())}</span></p>
    <div class="inl"><button type="button" class="btn sm" data-a="syncRetry">Riprova ora</button></div>
    ${c.fromFile ? '' : `<p class="small">Per collegare un altro dispositivo: apri Impostazioni, incolla lo stesso indirizzo e questo codice:</p><p><code class="code">${esc(S.sync.code)}</code></p>`}
    <p class="small">Per averlo automatico su ogni dispositivo scrivi indirizzo e codice in <b>config.js</b>.</p>
    ${c.fromFile ? '' : `<div class="inl"><button type="button" class="btn ghost sm" data-a="syncOff">Scollega questo dispositivo</button></div>`}`;
  openDlg(`<h3 class="disp">Impostazioni</h3>
    <h4 class="sub">Salvataggio su Google Drive</h4>${sync}
    <h4 class="sub">Copia dei dati</h4><p class="small">Scarica tutti i viaggi in un file, o caricane uno per ripartire da quella copia.</p>
    <div class="inl"><button type="button" class="btn ghost sm" data-a="export">Scarica i dati</button><label class="btn ghost sm filebtn">Carica un file<input type="file" id="impfile" accept="application/json,.json" hidden></label></div>
    <h4 class="sub">Cambi</h4><p class="small">Ultimo aggiornamento: ${S.ratesTs ? new Date(S.ratesTs).toLocaleString('it-IT') : 'mai'}.</p><div class="inl"><button type="button" class="btn ghost sm" data-a="rates">Aggiorna ora</button></div>
    <div class="inl" style="margin-top:18px"><button type="button" class="btn" data-a="closeDlg">Chiudi</button></div>`);
}
async function openPlaceSearch(path) {
  const stop = getPath(curTrip(), path), pre = /^stays\./.test(path) ? [stop.name, stop.city].filter(Boolean).join(' ') : stop.name;
  openDlg2(`<form data-form="geo" data-p="${path}"><h3 class="disp">Cerca il luogo</h3><div class="inl"><input type="text" name="q" value="${esc(pre)}" style="flex:1;min-width:200px" autofocus placeholder="es. Machu Picchu, Perù"><button class="btn" type="submit">Cerca</button></div>
    <ul class="results" id="georesults"></ul><p class="small">Aggiungi lo Stato per essere più preciso. La quota arriva in automatico.</p><button type="button" class="btn ghost sm" data-a="closeDlg">Chiudi</button></form>`);
}
let GEO = { p: '', list: [] };

/* ---------- invio dei moduli nelle finestre ---------- */
document.addEventListener('submit', async ev => {
  const f = ev.target.closest('[data-form]'); if (!f) return;
  ev.preventDefault();
  if (f.dataset.form === 'newTrip') {
    const fd = new FormData(f), mods = {}; MODULES.forEach(m => { mods[m.id] = !!fd.get('m_' + m.id); });
    const t = newTrip({ name: String(fd.get('name')).trim() || 'Nuovo viaggio', start: fd.get('start') || '', end: fd.get('end') || '', people: Math.max(1, parseInt(fd.get('people')) || 2), modules: mods });
    S.trips.push(t); save(); dlg.close(); location.hash = `#/t/${t.id}/edit`;
  } else if (f.dataset.form === 'geo') {
    const q = new FormData(f).get('q'), ul = document.getElementById('georesults'); if (!String(q).trim()) return;
    ul.innerHTML = '<li class="small">Cerco…</li>'; GEO.p = f.dataset.p;
    try {
      GEO.list = await geocode(String(q));
      ul.innerHTML = GEO.list.length ? GEO.list.map((r, i) => `<li><button type="button" data-a="pickPlace" data-i="${i}">${esc(r.display_name)}</button></li>`).join('') : '<li class="small">Nessun risultato: prova con un nome più semplice o scrivi le coordinate a mano.</li>';
    } catch (e) { ul.innerHTML = '<li class="small">Non riesco a cercare ora. Riprova, oppure scrivi le coordinate a mano.</li>'; }
  }
});

/* ---------- campi: salvataggio quando si esce dal campo ---------- */
function sanitizeCurs(t) {
  const ok = new Set(t.curs), fix = o => { if (o && o.cur && !ok.has(o.cur)) o.cur = 'EUR'; };
  t.costs.forEach(fix); (t.extras || []).forEach(e => e.fx.forEach(f => f.costs.forEach(fix))); t.transport.forEach(fix); t.stays.forEach(fix); t.flights.legs.forEach(l => l.opts.forEach(fix));
}
document.addEventListener('change', ev => {
  const el = ev.target;
  if (el.id === 'impfile') return importFile(el);
  const b = el.dataset && el.dataset.b; if (!b) return;
  const t = curTrip(), root = el.dataset.root === 'S' ? S : t; if (!root) return;
  const ty = el.dataset.t; let v;
  if (ty === 'check') v = el.checked;
  else if (ty === 'num') { const n = num(el.value); v = n == null ? '' : n; if (b === 'people' && !(v >= 1)) v = 1; }
  else if (ty === 'curs') {
    const codes = [...new Set(el.value.toUpperCase().split(/[^A-Z]+/).filter(c => c.length === 3 && c !== 'EUR'))];
    t.curs = ['EUR', ...codes]; sanitizeCurs(t); if (codes.length && !Object.keys(S.rates).length) fetchRates(true);
    save(); refreshCurSelects(t); if (ITEM && ITEM.kind === 'rates') render(); return;
  } else if (ty === 'done') { const sv = el.value; v = sv === 'yes' ? true : sv === 'idea' ? false : null; t.idea = sv === 'idea'; }
  else v = el.value;
  setPath(root, b, v);
  if (/\.nstops$/.test(b)) {                                     // adegua l'elenco degli scali
    const o = getPath(root, b.replace(/\.nstops$/, '')), n = Math.max(0, Math.min(4, +v || 0)); o.nstops = n;
    while (o.via.length < n) o.via.push(NEW.via()); o.via.length = n;
  }
  if (/^tz\./.test(b)) setPath(root, b, String(v).trim());
  const fm = b.match(/^(extras\.\d+\.fx\.\d+)\.day$/); if (fm) getPath(root, fm[1]).costs.forEach(c => { c.day = v; });
  if (b === 'done' && v === true) lockRates(t);
  const pm = b.match(/^(.*)\.(paid|acc|paidEur|accEur)$/);                     // pagato o acconto: la voce risulta anche prenotata
  if (pm && v !== '' && v != null) markBooked(root, pm[1]);
  save();
  if (/^(flights|tz)\./.test(b) || b === 'people') softFlights(t);
  if (/\.(fuelL|fuelPrice|fuelExtra)$/.test(b)) { const fp = document.querySelector('[data-fuel]'); if (fp) fp.innerHTML = fuelText(t, getPath(t, b.replace(/\.[^.]+$/, ''))); }
  const sm = b.match(/^(days\.\d+)\.items\.\d+\.t$/);                       // cambia l'orario di una voce: la scaletta si rimette in ordine
  if (sm && sortItems(getPath(root, sm[1]))) { save(); render(); return; }
  const im = b.match(/^days\.(\d+)\.items\./); if (im && el.tagName !== 'SELECT') refreshTimes(t, +im[1]);
  // Select e caselle si aggiornano subito. I campi di testo no: ridisegnare la pagina mentre si passa a un altro campo farebbe perdere il tocco.
  if (el.dataset.r) { if (el.tagName === 'SELECT' || ty === 'check' || ty === 'done') render(); else pendingRender = true; }
});
let pendingRender = false;
function markBooked(root, p) {
  const o = getPath(root, p); if (!o || typeof o !== 'object' || o.status === 'booked') return;
  o.status = 'booked';
  const s = document.querySelector(`select[data-b="${p}.status"]`); if (s) s.value = 'booked';
}
function softFlights(t) {                                         // aggiorna riepiloghi e confronti senza toccare i campi
  document.querySelectorAll('[data-soft]').forEach(el => {
    const d = el.dataset, leg = t.flights.legs.find(l => l.id === d.leg); if (!leg) return;
    const o = leg.opts.find(x => x.id === d.opt);
    if (d.soft === 'cmp') el.innerHTML = cmpInner(t, leg);
    else if (o && d.soft === 'sum') el.innerHTML = flightSum(t, o);
    else if (o && d.soft === 'fare') { const f = o.fares.find(x => x.id === d.fare); if (f) el.innerHTML = fareTot(t, leg, o, f); }
  });
}
function refreshCurSelects(t) {
  document.querySelectorAll('select[data-b$=".cur"]').forEach(sel => {
    const v = sel.value; sel.innerHTML = curOpts(t).map(([c, l]) => `<option value="${c}"${c === v ? ' selected' : ''}>${l}</option>`).join('');
  });
}
document.addEventListener('toggle', ev => {                      // ricorda quali sezioni sono aperte
  const d = ev.target; if (d.dataset && d.dataset.open) { UI.open[d.dataset.open] = d.open; saveUI(); }
}, true);

/* ---------- pulsanti ---------- */
function moveIn(arr, i, dir) { const j = i + dir; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }
function cloneIds(o) { const c = clone(o); const walk = x => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (x.id) x.id = uid(); Object.values(x).forEach(walk); } }; walk(c); return c; }
function exportData() {
  const blob = new Blob([JSON.stringify(payload(), null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'viaggi-' + isoDate(today()) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function importFile(inp) {
  const f = inp.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result); if (!d || !Array.isArray(d.trips)) throw new Error('formato');
      if (!confirm('Sostituire tutti i viaggi di questo dispositivo con quelli del file (' + d.trips.length + ')?')) return;
      const sync = S.sync; S = normalize(d); if (sync) S.sync = sync; save(); dlg.close(); location.hash = '#/'; render(); toast('Dati caricati');
    } catch (e) { toast('Il file non è valido'); }
  };
  rd.readAsText(f);
}

document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, t = curTrip(), D = el.dataset;
  pendingRender = false;
  switch (a) {
    case 'nav': document.body.classList.toggle('nav-open'); break;
    case 'closeDlg': (dlg2.open ? dlg2 : dlg).close(); break;
    case 'newTrip': document.body.classList.remove('nav-open'); openNewTrip(); break;
    case 'settings': document.body.classList.remove('nav-open'); openSettings(); break;
    case 'edit': location.hash = `#/t/${t.id}/edit`; break;
    case 'view': location.hash = `#/t/${t.id}`; break;
    case 'tab': UI.tab[t.id] = D.id; saveUI(); render(); break;
    case 'setEst': UI.noEst = UI.noEst || {}; UI.noEst[t.id] = D.v === '0'; saveUI(); render(); break;
    case 'openAll': t.days.forEach(d => { UI.open[t.id + ':d:' + d.id] = D.v === '1'; }); saveUI(); render(); break;
    case 'elevMode': UI.flt[t.id + ':elev'] = D.v; saveUI(); render(); break;
    case 'color': t.color = D.c; save(); render(); break;
    case 'add': {
      const arr = getPath(t, D.p); const x = NEW[D.k]();
      if (D.k === 'stop' && arr.length) x.mode = arr[arr.length - 1].mode || 'car';
      if (D.k === 'cost' && /\.fx\.\d+\.costs$/.test(D.p)) x.day = getPath(t, D.p.replace(/\.costs$/, '')).day;
      arr.push(x);
      if (D.k === 'day') { UI.open[t.id + ':dy:' + x.id] = true; saveUI(); }
      save(); render(); break;
    }
    case 'del': {
      if (!confirm('Eliminare?')) break;
      removeAt(t, D.p, +D.i); save(); render(); break;
    }
    case 'addItem': {
      const k = D.k, ap = k === 'opt' ? `flights.legs.${D.leg}.opts` : ITEM_ARR[k], arr = getPath(t, ap), x = NEW[k]();
      if (k === 'stay' && arr.length) x.in = arr[arr.length - 1].out || '';
      arr.push(x); save(); openItem(k, `${ap}.${arr.length - 1}`, true); break;
    }
    case 'editItem': openItem(D.k, D.p, false); break;
    case 'toggleExtra': {
      const e = t.extras.find(x => x.id === D.id); if (!e) break;
      e.on = !e.on; if (e.on && e.group) t.extras.forEach(x => { if (x !== e && x.group === e.group) x.on = false; });
      save(); render(); break;
    }
    case 'tpl': { const nt = tplTrip(D.id); if (!nt) break; S.trips.push(nt); save(); dlg.close(); location.hash = `#/t/${nt.id}`; break; }
    case 'openRates': openItem('rates', '', false); break;
    case 'pickDay': openItem('pickday', '', false); break;
    case 'itemDone': dlg.close(); break;
    case 'itemCancel': if (ITEM) ITEM.discard = true; dlg.close(); break;
    case 'delItem': {
      if (!ITEM || !confirm('Eliminare questa voce?')) break;
      const p = ITEM.path, ix = p.lastIndexOf('.'); ITEM = null; dlg.close();
      removeAt(t, p.slice(0, ix), +p.slice(ix + 1)); save(); render(); break;
    }
    case 'mv': moveIn(getPath(t, D.p), +D.i, +D.dir); save(); render(); break;
    case 'mkDays': {
      const n = Math.min(120, Math.max(0, parseInt(document.getElementById('ndays').value) || 0));
      if (!n) { toast('Scrivi quanti giorni'); break; }
      for (let i = 0; i < n; i++) t.days.push(NEW.day());
      save(); render(); break;
    }
    case 'dupDay': { const i = +D.i, c = cloneIds(t.days[i]); c.title = c.title ? c.title + ' (copia)' : ''; t.days.splice(i + 1, 0, c); save(); if (ITEM) { ITEM = null; dlg.close(); } render(); break; }
    case 'sortItems': { const it = t.days[+D.i].items; it.sort((x, y) => (x.t || '99:99') < (y.t || '99:99') ? -1 : (x.t || '99:99') > (y.t || '99:99') ? 1 : 0); save(); render(); break; }
    case 'paidEst': {
      const c = getPath(t, D.p), amt = num(c.amt);
      if (amt == null) { toast('Scrivi prima l’importo'); break; }
      c.paid = +(amt * (c.scope === 'pp' ? t.people : 1) * (num(c.mult) || 1)).toFixed(2); c.status = 'booked'; save(); render(); break;
    }
    case 'chooseOpt': {
      const leg = t.flights.legs.find(l => l.id === D.leg), o = leg.opts.find(x => x.id === D.opt), same = leg.chosen === D.opt && (chosenFare(o) || {}).id === D.fare;
      leg.chosen = same ? null : D.opt; if (!same && D.fare) o.fare = D.fare; save(); render(); break;
    }
    case 'geo': openPlaceSearch(D.p); break;
    case 'pickPlace': {
      const r = GEO.list[+D.i], tt = curTrip(), s = getPath(tt, GEO.p);
      const nm = (r.name || r.display_name.split(',')[0]).trim();
      if (/^stays\./.test(GEO.p)) { if (!s.city) s.city = (r.display_name.split(',')[1] || '').trim(); } else s.name = nm;
      s.lat = +(+r.lat).toFixed(5); s.lng = +(+r.lon).toFixed(5);
      dlg2.close(); save(); render();
      const alt = await elevationAt(s.lat, s.lng);
      if (alt != null) { s.alt = alt; save(); render(); toast(nm + ': ' + nf0.format(alt) + ' m'); } else toast('Luogo aggiunto: la quota non è disponibile, scrivila a mano');
      break;
    }
    case 'togglePaid': {
      const l = totals(t).lines.find(x => x.id === D.id); if (!l) break;
      if (l.isPaid) l.ref.paidEur = '';
      l.ref.paid = l.isPaid ? '' : +((l.amt || 0) * (l.scope === 'pp' ? t.people : 1) * (l.mult || 1)).toFixed(2);
      if (!l.isPaid) l.ref.status = 'booked';
      save(); render(); break;
    }
    case 'rates': await fetchRates(false); if (ITEM) refreshItem(); else if (dlg.open) openSettings(); break;
    case 'lockRates': lockRates(t); save(); render(); toast('Cambio bloccato'); break;
    case 'reroute': t.route = {}; save(); render(); toast('Ricalcolo le strade…'); break;
    case 'dupTrip': { const c = clone(t); c.id = uid(); delete c.mod; c.name += ' (copia)'; c.done = null; S.trips.push(c); save(); location.hash = `#/t/${c.id}/edit`; break; }
    case 'delTrip': if (confirm('Eliminare per sempre il viaggio “' + t.name + '”?')) { S.gone = [...(S.gone || []), t.id]; S.trips = S.trips.filter(x => x !== t); save(); location.hash = '#/'; } break;
    case 'saveUrl': {
      const u = document.getElementById('sburl').value.trim();
      if (u.indexOf('https://script.google.com/') !== 0) { toast('L’indirizzo deve iniziare con https://script.google.com/'); break; }
      S.sync = { ...(S.sync || {}), url: u }; save(); openSettings(); break;
    }
    case 'syncRetry': if (S.sync) { S.sync.err = ''; S.sync.code = ''; } await connect(SB.code, false); openSettings(); break;
    case 'syncNew': await connect(newCode()); openSettings(); break;
    case 'syncJoin': await connect(document.getElementById('synccode').value); openSettings(); break;
    case 'syncOff': S.sync = { url: (S.sync || {}).url }; save(); openSettings(); break;
    case 'export': exportData(); break;
  }
});

/* ---------- avvio ---------- */
render();
(function () {
  if (sbConfig()) {
    if (SB.code && (!S.sync || S.sync.code !== SB.code)) connect(SB.code, true); else pull(true);
  }
  setInterval(() => { if (document.visibilityState === 'visible') pull(true); }, 45000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(true); else if (pushTimer) push(); });
  const old = !S.ratesTs || (Date.now() - new Date(S.ratesTs).getTime()) > 12 * 3600 * 1000;
  const lockPast = () => { let ch = false; S.trips.filter(isPast).forEach(t => { const b = JSON.stringify(t.rateOv); lockRates(t); if (JSON.stringify(t.rateOv) !== b) ch = true; }); if (ch) save(); };
  if (old) fetchRates(true).then(lockPast); else lockPast();
})();

/* ---------- app sul telefono: funziona anche senza rete ---------- */
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(() => { /* senza: il sito funziona lo stesso */ });
