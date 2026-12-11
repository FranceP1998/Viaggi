'use strict';
/* =====================================================================
   DASHBOARD: menu dei viaggi, panoramica e le schede di ogni viaggio.
   ===================================================================== */

const tripSort = (a, b) => (a.start || '9999') < (b.start || '9999') ? -1 : 1;
const countdown = t => {
  const s = startDate(t), e = endDate(t);
  if (isIdea(t)) return { big: 'Progetto', small: 'non ancora in programma' };
  if (isPast(t)) return { big: 'Concluso', small: e ? 'il ' + fmtDateShort(e) : '' };
  if (!s) return { big: 'Da pianificare', small: 'scegli le date' };
  const k = daysBetween(today(), s);
  if (k > 0) return { big: k + (k === 1 ? ' giorno' : ' giorni'), small: 'alla partenza' };
  return { big: 'In corso', small: e ? 'fino al ' + fmtDateShort(e) : '' };
};
const tripTotal = t => t.modules.costs || t.modules.flights || t.modules.transport || t.modules.stays ? totals(t).total : null;
const paras = s => String(s || '').split(/\n\s*\n/).filter(x => x.trim()).map(x => `<p>${esc(x.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const gmaps = (a, b, mode) => `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lng}&destination=${b.lat},${b.lng}&travelmode=${{ car: 'driving', bus: 'transit', train: 'transit', foot: 'walking', bike: 'bicycling' }[mode] || 'driving'}`;
const modeChip = m => `<span class="modecell" style="color:${(MODE_STYLE[m] || MODE_STYLE.car).color}">${icon(m, 17)} ${esc(MODES[m] || m)}</span>`;

/* ---------- menu a sinistra ---------- */
function sidebarHTML(cur) {
  const plan = S.trips.filter(t => !isPast(t) && !isIdea(t)).sort(tripSort), idee = S.trips.filter(isIdea).sort(tripSort), done = S.trips.filter(isPast).sort((a, b) => -tripSort(a, b));
  const item = t => `<a class="sitem${cur === t.id ? ' on' : ''}" href="#/t/${t.id}" style="--tc:${t.color}"><i></i><span><b>${esc(t.name)}</b><small>${esc(rangeText(t))}</small></span></a>`;
  return `<div class="brand">${icon('pin', 20)}<b>I miei viaggi</b></div>
  <nav>
    <a class="sitem home${cur === '' ? ' on' : ''}" href="#/">${icon('home', 18)}<span><b>Panoramica</b></span></a>
    <h6>In programma</h6>${plan.length ? plan.map(item).join('') : '<p class="small side-empty">Nessun viaggio in programma.</p>'}
    ${idee.length ? `<h6>Progetti</h6>${idee.map(item).join('')}` : ''}
    ${done.length ? `<h6>Fatti</h6>${done.map(item).join('')}` : ''}
  </nav>
  <div class="side-foot">
    <button type="button" class="btn" data-a="newTrip">${icon('plus', 16)} Nuovo viaggio</button>
    <button type="button" class="btn ghost" data-a="settings">${icon('gear', 16)} Impostazioni</button>
    <p class="small" data-syncstat>${esc(syncText())}</p>
  </div>`;
}

/* ---------- panoramica ---------- */
function homeView() {
  const plan = S.trips.filter(t => !isPast(t) && !isIdea(t)).sort(tripSort), idee = S.trips.filter(isIdea).sort(tripSort), done = S.trips.filter(isPast).sort((a, b) => -tripSort(a, b));
  const card = t => {
    const c = countdown(t), tot = tripTotal(t);
    return `<a class="tcard" href="#/t/${t.id}" style="--tc:${t.color}"><span class="tc-top">${esc(rangeText(t))}</span><h3 class="disp">${esc(t.name)}</h3>
      <span class="tc-meta">${nDays(t) ? nDays(t) + ' giorni · ' : ''}${t.people} ${t.people === 1 ? 'persona' : 'persone'}${tot ? ' · ' + eur(tot) : ''}</span>
      <span class="tc-cd"><b>${c.big}</b> ${c.small}</span></a>`;
  };
  let h = `<header class="pagehead"><h1 class="disp">I miei viaggi</h1><p class="lead">Pianifica un viaggio, poi guardalo come dashboard. Qui trovi tutti i viaggi insieme, con le spese.</p></header>`;
  if (!S.trips.length) {
    return h + `<div class="empty big"><p><b>Ancora nessun viaggio.</b> Creane uno: scegli nome, date e quali schede servono (voli, treni, mappa…). Potrai cambiare tutto dopo.</p>
      <button type="button" class="btn" data-a="newTrip">${icon('plus', 16)} Crea il primo viaggio</button></div>`;
  }
  h += `<h2 class="h2">In programma</h2><div class="tgrid">${plan.map(card).join('')}<button type="button" class="tcard add" data-a="newTrip">${icon('plus', 22)}<span>Nuovo viaggio</span></button></div>`;
  if (idee.length) h += `<h2 class="h2">Progetti</h2><p class="small">Viaggi solo pensati, non ancora in programma: non contano nei costi previsti.</p><div class="tgrid">${idee.map(card).join('')}</div>`;
  if (done.length) {
    h += `<h2 class="h2">Fatti</h2><div class="tgrid">${done.map(card).join('')}</div>${spesePanel(done, 'Spese dei viaggi fatti', true)}`;
  }
  if (plan.length) h += spesePanel(plan, 'Costi previsti dei viaggi in programma', false);
  return h;
}
function spesePanel(trips, title, past) {
  const rows = trips.map(t => ({ t, T: totals(t) })).filter(r => r.T.lines.length);
  if (!rows.length) return '';
  const tot = sum(rows, r => r.T.total), pers = sum(rows, r => r.T.total / (r.t.people || 1)), max = Math.max(...rows.map(r => r.T.total));
  const cats = {}; rows.forEach(r => { for (const c in r.T.byCat) cats[c] = (cats[c] || 0) + r.T.byCat[c]; });
  const catRows = Object.entries(cats).sort((a, b) => b[1] - a[1]);
  const cmax = catRows.length ? catRows[0][1] : 1;
  return `<h2 class="h2">${title}</h2>
  <div class="tblwrap"><table class="tbl"><thead><tr><th>Viaggio</th><th>Date</th><th class="r">Giorni</th><th class="r">Persone</th><th class="r">${past ? 'Speso' : 'Previsto'}</th><th class="r">A testa</th><th class="r">Al giorno</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><a href="#/t/${r.t.id}"><b>${esc(r.t.name)}</b></a></td><td class="small">${esc(rangeText(r.t))}</td><td class="r">${nDays(r.t) || '–'}</td><td class="r">${r.t.people}</td>
    <td class="r"><b>${eur(r.T.total)}</b><div class="bar"><i style="width:${max ? r.T.total / max * 100 : 0}%;background:${r.t.color}"></i></div></td><td class="r">${eur(r.T.perPerson)}</td><td class="r">${r.T.perDay ? eur(r.T.perDay) : '–'}</td></tr>`).join('')}
  <tr class="sum"><td colspan="4">Totale</td><td class="r">${eur(tot)}</td><td class="r">${eur(pers)}</td><td></td></tr></tbody></table></div>
  <div class="panel"><h3>Per categoria</h3>${barList(catRows.map(([k, v]) => [k, v]), cmax, tot)}</div>`;
}
function barList(rows, max, tot, color, fmt) {
  fmt = fmt || eur;
  return `<div class="bars">${rows.map(([k, v]) => `<div class="brow"><span>${esc(k)}</span><div class="bar lg"><i style="width:${max ? v / max * 100 : 0}%;${color ? 'background:' + color : ''}"></i></div><b>${fmt(v)}</b><small>${tot ? Math.round(v / tot * 100) : 0}%</small></div>`).join('')}</div>`;
}

/* ---------- pagina del viaggio ---------- */
function tripView(t) {
  const M = t.modules, T = M.costs ? totals(t) : null, c = countdown(t);
  const tabs = MODULES.filter(m => M[m.id]);
  let tab = UI.tab[t.id]; if (!tabs.find(x => x.id === tab)) tab = tabs.length ? tabs[0].id : null;
  UI.tab[t.id] = tab;
  const book = M.book ? bookStats(t) : null;
  const km = M.km || M.map ? sum(kmByDay(t), d => d.km) : null;
  const stats = [[c.big, c.small]];
  if (nDays(t)) stats.push([nDays(t), nDays(t) === 1 ? 'giorno' : 'giorni']);
  stats.push([t.people, t.people === 1 ? 'persona' : 'persone']);
  if (T && T.lines.length) { stats.push([eur(T.total), isPast(t) ? 'speso in tutto' : 'costo totale' + (T.hasEst ? (T.showEst ? ' (con stime)' : ' (senza stime)') : '')]); if (T.hasEst && T.showEst) stats.push([eur(T.estTot), 'di cui stimati']); stats.push([eur(T.perPerson), 'a testa']); if (T.paid) stats.push([eur(T.paid), 'già pagato']); if (T.topay > 1) stats.push([eur(T.topay), 'da pagare']); }
  if (book && book.n) stats.push([book.ok + ' / ' + book.n, 'prenotati']);
  if (M.km && km) stats.push([nf0.format(km) + ' km', 'di spostamenti']);
  const empty = !t.days.length && !t.costs.length && !(t.extras || []).length && !t.book.length && !t.flights.legs.length && !t.transport.length && !t.stays.length;
  return `<section class="hero" style="--tc:${t.color}">
    <div class="hero-top"><div><p class="eyebrow">${esc(rangeText(t))}${isIdea(t) ? ' <span class="chip">Progetto</span>' : ''}</p><h1 class="disp">${esc(t.name)}</h1>${t.intro ? `<p class="sub">${esc(t.intro)}</p>` : ''}</div>
      <div class="inl"><button type="button" class="btn" data-a="edit">${icon('gear', 16)} Impostazioni</button></div></div>
    <div class="stats">${stats.map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join('')}</div>
  </section>
  ${empty ? `<div class="empty big"><p><b>Questo viaggio è ancora vuoto.</b> Usa i pulsanti “Aggiungi” nelle schede qui sotto. Da “Impostazioni” cambi nome, date, persone e schede visibili.</p></div>` : ''}
  <div class="tabs"><div class="tabrow">${tabs.map(m => `<button type="button" class="tab" role="tab" aria-selected="${m.id === tab}" data-a="tab" data-id="${m.id}">${icon(m.ic, 17)}<span>${m.name}</span></button>`).join('')}</div></div>
  <main class="tabbody">${tab ? tabBody(t, tab, T) : '<p class="lead">Nessuna scheda attiva: attivane qualcuna da “Modifica”.</p>'}</main>`;
}
const addB = (label, k, extra = '', cls = '') => `<button type="button" class="btn sm ${cls}" data-a="addItem" data-k="${k}" ${extra}>${icon('plus', 15)} ${label}</button>`;
const editB = (k, p, label = 'Modifica', cls = 'ghost') => `<button type="button" class="btn sm ${cls}" data-a="editItem" data-k="${k}" data-p="${p}">${icon('edit', 14)} ${label}</button>`;
function tabHead(tab, t) {
  const h = {
    itin: addB('Aggiungi un giorno', 'day'), extras: addB('Aggiungi un extra', 'extra'), flights: addB('Aggiungi una tratta', 'leg'), transport: addB('Aggiungi un trasporto', 'transport'),
    stays: addB('Aggiungi un alloggio', 'stay'), costs: addB('Aggiungi una spesa', 'cost') + `<button type="button" class="btn sm ghost" data-a="openRates">Valute e cambi</button>`,
    book: addB('Aggiungi una voce', 'book'), packing: addB('Aggiungi un oggetto', 'pack'), links: addB('Aggiungi un link', 'link'),
    map: `<button type="button" class="btn sm" data-a="pickDay">${icon('pin', 15)} Aggiungi o modifica tappe</button>`
  };
  h.elev = h.km = h.map;
  return h[tab] ? `<div class="tabhead">${h[tab]}</div>` : '';
}
function tabBody(t, tab, T) {
  return tabHead(tab, t) + { itin: itinView, extras: extrasView, flights: flightsView, transport: transportView, stays: staysView, costs: costsView, book: bookView, map: mapView, elev: elevView, km: kmView, packing: packingView, links: linksView }[tab](t, T);
}
const emptyTab = (txt) => `<div class="empty"><p>${txt}</p></div>`;

/* ---------- itinerario ---------- */
function itinView(t) {
  if (!t.days.length) {
    const n = nDays(t);
    return `<div class="empty"><p>Nessun giorno ancora. ${n ? `Dalle date del viaggio escono <b>${n} giorni</b>: puoi crearli tutti insieme.` : 'Aggiungili uno alla volta, oppure scrivi quanti giorni dura il viaggio.'}</p>
      <div class="inl"><label class="f" style="width:110px"><span>Quanti giorni</span><input type="text" inputmode="numeric" id="ndays" value="${n || ''}"></label><button type="button" class="btn" data-a="mkDays">Crea i giorni</button></div></div>`;
  }
  const T = t.modules.costs ? totals(t) : null;
  const allOpen = t.days.every(d => UI.open[t.id + ':d:' + d.id]);
  return `<div class="inl right"><button type="button" class="linkbtn" data-a="openAll" data-v="${allOpen ? 0 : 1}">${allOpen ? 'Chiudi tutti i giorni' : 'Apri tutti i giorni'}</button></div>` + t.days.map((d, i) => {
    const dt = dayDate(t, i), k = t.id + ':d:' + d.id, col = regionColor(t, d.region);
    const cost = T && T.byDay[d.id];
    return `<details class="day" data-open="${k}"${UI.open[k] ? ' open' : ''} style="--rc:${col}"><summary class="day-head">
      <span class="dn">Giorno ${i + 1}<span class="dd">${dt ? fmtDate(dt) : ''}</span></span>
      <span class="dt">${esc(d.title) || 'Giorno ' + (i + 1)}${d.region ? `<span class="dp">${esc(d.region)}</span>` : ''}</span>
      <span class="dc">${cost ? eur(cost) : ''}${d.stops.some(s => has(s.alt)) ? `<small>${Math.round(Math.max(...d.stops.filter(s => has(s.alt)).map(s => +s.alt)))} m max</small>` : ''}</span></summary>
      <div class="day-body"><div class="inl right">${editB('day', d._p || 'days.' + i, 'Modifica il giorno')}</div><div class="cols"><div class="desc">${paras(d.desc) || '<p class="small">Nessuna descrizione.</p>'}${stopsLine(t, i)}</div>
      <div>${tlHTML(t, d, i)}</div></div></div></details>`;
  }).join('');
}
function stopsLine(t, di) {
  const stops = dayStops(t, di);
  if (!stops.length) return '';
  return `<p class="stopsline">${stops.map(s => `<span class="stopchip${s.night ? ' night' : ''}">${s.night ? icon('moon', 13) : icon('pin', 13)} ${esc(s.name || '?')}${has(s.alt) ? ` <small>${nf0.format(+s.alt)} m</small>` : ''}</span>`).join('')}</p>`;
}
function tlHTML(t, d, di) {
  const auto = autoItems(t).filter(a => a.di === di);
  if (!d.items.length && !auto.length) return '<p class="small">Nessuna scaletta.</p>';
  const tms = dayTimes(d.items), li = (k, time, html, cls) => `<li class="k-${k}${cls ? ' ' + cls : ''}"><time>${time}</time><span class="dot"></span><span class="tx">${html}</span></li>`;
  const rows = d.items.map((x, i) => ({ man: x, tm: tms[i] }));
  const at = r => r.auto ? r.auto.start : r.tm.start;
  auto.filter(a => a.start != null).sort((a, b) => a.start - b.start).forEach(a => {
    let pos = rows.findIndex(r => at(r) != null && at(r) > a.start); if (pos < 0) pos = rows.length; rows.splice(pos, 0, { auto: a });
  });
  auto.filter(a => a.start == null && a.pos === 'start').reverse().forEach(a => rows.unshift({ auto: a }));
  auto.filter(a => a.start == null && a.pos !== 'start').forEach(a => rows.push({ auto: a }));
  return `<ul class="tl">${rows.map(r => {
    if (r.auto) {
      const a = r.auto, time = a.start == null ? '' : fmtClock(a.start) + (a.end != null ? ' – ' + fmtClock(a.end) : '');
      return li(a.k, time, esc(a.text) + ` <span class="small">· ${a.src}</span>`, 'auto');
    }
    const x = r.man, tm = r.tm, txt = esc(x.x) + (x._x ? ` <span class="small">· ${esc(x._x)}</span>` : '');
    if (x.k === 'flight') {
      return li('flight', tm.start != null ? fmtClock(tm.start) : '', 'Decollo' + (txt ? ': ' + txt : '')) + (tm.end != null ? li('flight', fmtClock(tm.end), 'Atterraggio' + (txt ? ': ' + txt : '')) : '');
    }
    const time = tm.start == null ? '' : fmtClock(tm.start) + (tm.end != null ? ' – ' + fmtClock(tm.end) : '');
    return li(x.k, time, (txt || (x.k === 'free' || x.k === 'act' ? KINDS[x.k] : '')) + (tm.dur != null ? ` <span class="small">· ${fmtMin(tm.dur)}</span>` : ''));
  }).join('')}</ul>`;
}

/* ---------- esperienze facoltative ---------- */
const impactText = im => {
  const parts = [];
  if (Math.abs(im.eur) >= 0.5) parts.push((im.eur > 0 ? 'costa ' : 'fa risparmiare ') + eur(Math.abs(im.eur)) + ' a testa');
  if (im.days) parts.push((im.days > 0 ? 'aggiunge ' : 'toglie ') + Math.abs(im.days) + (Math.abs(im.days) === 1 ? ' giorno' : ' giorni'));
  return parts.length ? (im.on ? 'Scegliendolo ' : 'Togliendolo ') + parts.join(' e ') : (im.on ? 'Scegliendolo non cambia i costi' : 'Togliendolo non cambia i costi');
};
function extrasView(t) {
  const real = t._real || t, ex = real.extras || [];
  if (!ex.length) return emptyTab('Nessun extra ancora. Un extra è un’attività o un’alternativa che puoi scegliere: se la scegli cambia il programma, i giorni o i costi. Per esempio “Notte a Lima in più” o “Machu Picchu: percorso A o B”.');
  const groups = []; ex.forEach((e, i) => { const g = e.group || ''; let r = groups.find(x => x.g === g); if (!r) { r = { g, list: [] }; groups.push(r); } r.list.push({ e, i }); });
  const card = ({ e, i }) => {
    const im = extraImpact(real, e), days = [...new Set((e.fx || []).map(f => real.days.findIndex(d => d.id === f.day)).filter(j => j >= 0))];
    const touched = real.days.filter(d => d.showWith === e.id || d.hideWith === e.id).length;
    return `<div class="infocard xcard${e.on ? ' xon' : ''}"><div class="ic-main"><h4>${esc(e.title || 'Extra senza nome')}</h4>
      ${e.blurb ? `<p class="small">${esc(e.blurb)}</p>` : ''}
      <p class="ximp"><b>${esc(impactText(im))}</b></p>
      ${days.length || touched ? `<p class="small">${days.length ? 'Cambia: ' + days.map(j => esc(real.days[j].title || 'giorno ' + (j + 1))).join(', ') + '.' : ''}${touched ? ' Fa comparire o sparire giorni interi.' : ''}</p>` : ''}
      <p class="inl"><button type="button" class="btn sm${e.on ? '' : ' ghost'}" data-a="toggleExtra" data-id="${esc(e.id)}" aria-pressed="${e.on}">${e.on ? icon('check', 15) + ' Scelto' : 'Scegli'}</button>${editB('extra', 'extras.' + i)}</p></div></div>`;
  };
  return `<p class="small">Scegli cosa fare: programma, giorni e costi del viaggio si aggiornano subito. Le alternative dello stesso gruppo si escludono a vicenda.</p>` +
    groups.map(g => g.g ? `<h3 class="xgroup">${esc(g.g)}</h3><div class="cards">${g.list.map(card).join('')}</div>` : `<div class="cards">${g.list.map(card).join('')}</div>`).join('');
}

/* ---------- voli ---------- */
function flightsView(t) {
  if (!t.flights.legs.length) return emptyTab('Nessuna tratta ancora.');
  return t.flights.legs.map(l => {
    const o = l.opts.find(x => x.id === l.chosen), f = o && chosenFare(o), s = o && flightSegs(t, o), n = o ? (o.via || []).length : 0;
    const li = t.flights.legs.indexOf(l), nop = l.opts.map((x, j) => ({ x, j })).filter(z => !pricedFares(z.x).length);
    return `<div class="legcard"><h3 class="disp">${icon('plane', 20)} ${esc(l.name || 'Tratta')} <span class="small">${esc([l.from, l.to].filter(Boolean).join(' → '))}${l.date ? ' · ' + fmtDateLong(parseISO(l.date)) : ''}</span></h3>
      <div class="inl">${addB('Aggiungi un’offerta', 'opt', `data-leg="${li}"`)}${editB('leg', 'flights.legs.' + li, 'Modifica la tratta')}</div>
      ${o ? `<p class="okline">${icon('check', 16)} Scelto: <b>${esc(o.airline || 'volo')}</b>${f ? ' · ' + esc(fareName(f)) : ''}${o.dep ? ', ' + fmtDT(o.dep) : ''}${n ? ' · ' + n + (n === 1 ? ' scalo' : ' scali') : ''}${s && s.total != null && !s.bad ? ' · ' + fmtMin(s.total) : ''}${o.ref ? ' · codice ' + esc(o.ref) : ''}${o.paid ? ' · <span class="paidtag">pagato</span>' : ''}</p>` : '<p class="small">Non hai ancora scelto un volo.</p>'}
      ${flightCompare(t, l, false)}
      ${nop.length ? `<p class="small">Offerte senza prezzo (non sono nel confronto): ${nop.map(z => `${esc(z.x.airline || 'offerta ' + (z.j + 1))} ${editB('opt', 'flights.legs.' + li + '.opts.' + z.j, 'Modifica')}`).join(' ')}</p>` : ''}</div>`;
  }).join('');
}

/* ---------- trasporti e alloggi ---------- */
function transportView(t) {
  if (!t.transport.length) return emptyTab('Nessun trasporto ancora.');
  const list = t.transport.map((x, i) => ({ x, i })).sort((a, b) => ((a.x.date || '9') + (a.x.dep || '')) < ((b.x.date || '9') + (b.x.dep || '')) ? -1 : 1);
  return `<div class="cards">${list.map(({ x, i }) => {
    const dt = parseISO(x.date), pr = num(x.price);
    const car = x.type === 'car', rdt = parseISO(x.retDate);
    return `<div class="infocard"><div class="ic-ico">${icon(x.type, 24)}</div><div class="ic-main"><h4>${car ? 'Auto a noleggio' + (x.operator ? ' · ' + esc(x.operator) : '') : `${esc(x.from || '?')} ${x.rt ? '⇄' : '→'} ${esc(x.to || '?')}`}</h4>
      <p class="small">${car ? esc(x.from || '') + (x.diffDrop && x.to ? ' → riconsegna: ' + esc(x.to) : '') : esc(TRANSPORT_TYPES[x.type] || '') + (x.operator ? ' · ' + esc(x.operator) : '')}</p>
      <p>${car ? 'Ritiro: ' : ''}${dt ? fmtDate(dt) : 'data da decidere'}${x.dep ? ', ' + esc(x.dep) + (!car && x.arr ? ' → ' + esc(x.arr) : '') : ''}</p>
      ${car ? `<p>Riconsegna: ${rdt ? fmtDate(rdt) : 'data da decidere'}${x.retDep ? ', ' + esc(x.retDep) : ''}</p>` : x.rt ? `<p>Ritorno: ${x.retDate ? fmtDate(parseISO(x.retDate)) : 'data da decidere'}${x.retDep ? ', ' + esc(x.retDep) + (x.retArr ? ' → ' + esc(x.retArr) : '') : ''}</p>` : ''}
      ${pr != null ? `<p><b>${money(x.cur, pr)}</b> <span class="small">${x.scope === 'sh' ? 'in totale' : 'a testa'}${x.rt && x.type !== 'car' ? (x.rtMode === 'each' ? ' · per ogni tratta' : ' · andata e ritorno') : ''}</span></p>` : ''}
      ${x.type === 'car' && fuelOf(t, x) ? `<p class="small">Carburante stimato: <b>${money(fuelOf(t, x).cur, fuelOf(t, x).cost)}</b> (${nf0.format(fuelOf(t, x).km)} km)</p>` : ''}
      ${cancelChip(x) ? `<p>${cancelChip(x)}</p>` : ''}
      <p>${statusChip(effStatus(x))}${accText(x) ? ` <span class="small">${esc(accText(x))}</span>` : ''}${x.ref ? ` <span class="small">codice ${esc(x.ref)}</span>` : ''}${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">sito</a>` : ''}</p>${x.notes ? `<p class="small">${esc(x.notes)}</p>` : ''}<p>${editB('transport', 'transport.' + i)}</p></div></div>`;
  }).join('')}</div>`;
}
const statusChip = s => `<span class="chip ${s === 'todo' || !s ? 'todo' : 'ok'}">${esc(BOOK_STATUS[s] || BOOK_STATUS.todo)}</span>`;
function staysView(t) {
  if (!t.stays.length) return emptyTab('Nessun alloggio ancora.');
  const list = t.stays.map((x, i) => ({ x, i })).sort((a, b) => (a.x.in || '9') < (b.x.in || '9') ? -1 : 1);
  return `<div class="cards">${list.map(({ x, i }) => {
    const n = stayNights(x), pr = num(x.price), a = parseISO(x.in), b = parseISO(x.out);
    const tot = pr == null ? null : (x.mode === 'night' ? pr * Math.max(n, 1) : pr);
    return `<div class="infocard"><div class="ic-ico">${icon('bed', 24)}</div><div class="ic-main"><h4>${esc(x.name || 'Alloggio')}</h4>
      <p class="small">${esc(x.city || '')}${x.address ? ' · ' + esc(x.address) : ''}</p>
      <p>${a ? fmtDateShort(a) : '?'} → ${b ? fmtDateShort(b) : '?'}${n ? ` · <b>${n}</b> ${n === 1 ? 'notte' : 'notti'}` : ''}</p>
      ${tot != null ? `<p><b>${money(x.cur, tot)}</b> <span class="small">${x.mode === 'night' ? '(' + money(x.cur, pr) + ' a notte)' : ''}</span></p>` : ''}
      ${cancelChip(x) ? `<p>${cancelChip(x)}</p>` : ''}<p>${statusChip(effStatus(x))}${accText(x) ? ` <span class="small">${esc(accText(x))}</span>` : ''}${x.ref ? ` <span class="small">codice ${esc(x.ref)}</span>` : ''}${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">sito</a>` : ''}</p>${x.notes ? `<p class="small">${esc(x.notes)}</p>` : ''}<p>${editB('stay', 'stays.' + i)}</p></div></div>`;
  }).join('')}</div>`;
}

/* ---------- costi ---------- */
function lineEditB(t, l) {                                           // "Modifica" di una riga di costo: apre la scheda da cui arriva
  let k = 'cost', p;
  if (l.src === 'costs') p = costPath(t._real || t, l.ref);
  else if (l.src === 'fuel') { k = 'transport'; p = 'transport.' + t.transport.findIndex(x => x === l.tref); }
  else if (l.src === 'transport') { k = 'transport'; p = 'transport.' + t.transport.findIndex(x => x === l.ref); }
  else if (l.src === 'stays') { k = 'stay'; p = 'stays.' + t.stays.findIndex(x => x === l.ref); }
  else { k = 'opt'; t.flights.legs.forEach((g, gi) => { const j = g.opts.findIndex(x => x === l.ref); if (j >= 0) p = `flights.legs.${gi}.opts.${j}`; }); }
  return p && !/\.-1$/.test(p) ? `<button type="button" class="linkbtn" data-a="editItem" data-k="${k}" data-p="${p}">modifica</button>` : '';
}
function costsView(t, T) {
  if (!T.lines.length) return emptyTab('Nessuna spesa ancora. Quelle di voli, trasporti e alloggi compaiono da sole.');
  const cats = Object.entries(T.byCat).sort((a, b) => b[1] - a[1]);
  const groups = {}; T.lines.forEach(l => (groups[l.cat] = groups[l.cat] || []).push(l));
  const past = isPast(t);
  return `${T.missing.length ? `<p class="warn">Manca il cambio per ${T.missing.join(', ')}: queste voci sono contate come euro. Impostalo con “Valute e cambi”.</p>` : ''}
  ${T.hasEst ? `<div class="seg" role="group" aria-label="Stime"><button type="button" class="${T.showEst ? 'on' : ''}" data-a="setEst" data-v="1">Con le stime</button><button type="button" class="${T.showEst ? '' : 'on'}" data-a="setEst" data-v="0">Senza le stime</button></div>` : ''}
  <div class="grid2"><div class="panel"><h3>Per categoria</h3>${barList(cats, cats[0][1] || 1, T.total)}</div>
  <div class="panel"><h3>Riepilogo</h3><table class="mini">
    ${T.hasEst ? `<tr><td>Costi certi</td><td>${eur(T.firm)}</td></tr><tr class="${T.showEst ? '' : 'dim'}"><td>Stime${T.showEst ? '' : ' (escluse)'}</td><td>${eur(T.estTot)}</td></tr>` : ''}
    <tr><td>${past ? 'Speso in tutto' : 'Totale'}${T.hasEst ? (T.showEst ? ' con stime' : ' senza stime') : ''}</td><td><b>${eur(T.total)}</b></td></tr>
    <tr><td>Già pagato</td><td>${eur(T.paid)}</td></tr><tr><td>Ancora da pagare${T.hasEst ? ' <span class="small">(senza stime)</span>' : ''}</td><td>${eur(T.topay)}</td></tr>
    <tr><td>A testa (${t.people})</td><td>${eur(T.perPerson)}</td></tr>${T.perDay ? `<tr><td>Al giorno</td><td>${eur(T.perDay)}</td></tr>` : ''}</table></div></div>
  <div class="tblwrap"><table class="tbl"><thead><tr><th>Voce</th><th class="r">Importo</th><th class="r">Totale €</th><th></th></tr></thead><tbody>
  ${Object.keys(groups).sort().map(c => `<tr class="sum"><td colspan="2">${esc(c)}</td><td class="r">${eur(sum(groups[c], l => l.off ? 0 : l.eur))}</td><td></td></tr>` + groups[c].map(l => `<tr class="${l.isPaid ? 'paid' : ''}${l.off ? ' dim' : ''}"><td>${esc(l.desc)}${l.day ? ` <span class="small">(giorno ${t.days.findIndex(d => d.id === l.day) + 1})</span>` : ''}</td>
    <td class="r small">${l.amt != null ? money(l.cur, l.amt, 2) : '–'}${l.scope === 'pp' ? ' a testa' : ''}${l.mult > 1 ? ' × ' + l.mult : ''}</td><td class="r">${eur(l.eur)}${l.real ? '<div class="small">cambio reale</div>' : ''}</td><td class="nw">${l.isPaid ? '<span class="chip ok">pagato</span>' : l.isEst ? '<span class="chip">stima</span>' : l.accEur ? `<span class="chip todo">restano ${eur(l.eur - l.accEur)}</span> <span class="small">acconto ${eur(l.accEur)}</span>` : '<span class="chip todo">da pagare</span>'} ${l.src === 'fuel' ? '' : `<button type="button" class="linkbtn" data-a="togglePaid" data-id="${esc(l.id)}">${l.isPaid ? 'annulla' : 'segna pagato'}</button>`} ${lineEditB(t, l)}</td></tr>`).join('')).join('')}
  </tbody></table></div>`;
}

/* ---------- da prenotare ---------- */
function bookView(t) {
  const R = bookRows(t);
  if (!R.length) return emptyTab('Niente da prenotare ancora. Qui compaiono da soli i voli, i trasporti, gli alloggi, le attività e gli ingressi che aggiungi, finché non li segni come prenotati.');
  const { n, ok } = bookStats(t);
  const rows = R.slice().sort((x, y) => (x.done ? 1 : 0) - (y.done ? 1 : 0) || (x.deadline || '9').localeCompare(y.deadline || '9'));
  const opts = r => r.manual ? statusOpts : statusOpts2;
  return `<div class="progress"><div><i style="width:${n ? ok / n * 100 : 0}%"></i></div><span>${ok} di ${n} prenotati</span></div>
  <div class="tblwrap"><table class="tbl"><thead><tr><th>Cosa</th><th>Quando</th><th>Stato</th><th>Dettagli</th><th></th></tr></thead><tbody>
  ${rows.map(r => `<tr class="${r.done ? 'paid' : ''}"><td><b>${esc(r.what || '–')}</b>${r.sub ? `<div class="small">${esc(r.sub)}</div>` : ''}${r.notes ? `<div class="small">${esc(r.notes)}</div>` : ''}</td>
    <td>${r.opens ? `<div class="small">apre il ${fmtDateShort(parseISO(r.opens))}</div>` : ''}${r.cancel ? `<div>${r.cancel}</div>` : ''}${deadlineChip(r) || (r.deadline ? `<span class="small">entro ${fmtDateShort(parseISO(r.deadline))}</span>` : '')}</td>
    <td>${!r.manual && r.isPaid ? '<span class="chip ok">pagato</span>' : `<select data-b="${r.path}.status" data-t="str" data-r="1">${opts(r).map(([v, l]) => `<option value="${v}"${r.status === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`}
      ${!r.manual && r.lineId && totals(t).lines.some(l => l.id === r.lineId) ? `<button type="button" class="linkbtn" data-a="togglePaid" data-id="${esc(r.lineId)}">${r.isPaid ? 'annulla' : 'segna pagato'}</button>` : ''}</td>
    <td class="small">${r.accTxt ? `<div>${esc(r.accTxt)}</div>` : ''}${r.ref ? 'codice ' + esc(r.ref) : ''}${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener">sito</a>` : ''}</td>
    <td>${editB(r.kind, r.path)}</td></tr>`).join('')}
  </tbody></table></div>`;
}

/* ---------- valigia e link ---------- */
function packingView(t) {
  if (!t.packing.length) return emptyTab('La valigia è vuota.');
  const groups = {}; t.packing.forEach((x, i) => (groups[x.group || 'Altro'] = groups[x.group || 'Altro'] || []).push({ x, i }));
  const done = t.packing.filter(x => x.done).length;
  return `<div class="progress"><div><i style="width:${done / t.packing.length * 100}%"></i></div><span>${done} di ${t.packing.length} in valigia</span></div>
  <div class="cards">${Object.keys(groups).map(g => `<div class="infocard col"><h4>${esc(g)}</h4>${groups[g].map(({ x, i }) => `<label class="chk"><input type="checkbox" data-b="packing.${i}.done" data-t="check" data-r="1"${x.done ? ' checked' : ''}><span class="${x.done ? 'strike' : ''}">${esc(x.text)}</span></label><button type="button" class="ib sm" data-a="editItem" data-k="pack" data-p="packing.${i}" aria-label="Modifica">${icon('edit', 15)}</button>`).join('')}</div>`).join('')}</div>`;
}
function linksView(t) {
  if (!t.links.length) return emptyTab('Nessun link ancora.');
  return `<div class="cards">${t.links.map((x, i) => `<div class="infocard"><div class="ic-ico">${icon('link', 22)}</div><div class="ic-main"><h4>${x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label || x.url)}</a>` : esc(x.label)}</h4>${x.note ? `<p class="small">${esc(x.note)}</p>` : ''}<p>${editB('link', 'links.' + i)}</p></div></div>`).join('')}</div>`;
}

/* ---------- mappa ---------- */
function mapView(t) {
  const pts = t.days.flatMap((d, di) => dayStops(t, di)).filter(hasLL);
  if (pts.length < 1) return emptyTab('Servono tappe con un luogo (usa “Cerca” nelle tappe di ogni giorno).');
  const legs = legsOf(t).filter(l => hasLL(l.a) && hasLL(l.b));
  const used = [...new Set(legs.map(l => l.mode))];
  return `<div id="map"></div>
  <div class="legend">${used.map(m => `<span class="lg"><svg width="38" height="8" aria-hidden="true"><line x1="2" y1="4" x2="36" y2="4" stroke="${MODE_STYLE[m].color}" stroke-width="${MODE_STYLE[m].weight}" stroke-dasharray="${MODE_STYLE[m].dashArray || ''}" stroke-linecap="${MODE_STYLE[m].lineCap || 'butt'}"/></svg>${icon(m, 16)} ${MODES[m]}</span>`).join('')}</div>
  ${legs.length ? `<div class="tblwrap"><table class="tbl"><thead><tr><th>Giorno</th><th>Tragitto</th><th>Mezzo</th><th class="r">Km</th><th class="r">Tempo</th><th></th></tr></thead><tbody>
  ${legs.map(l => { const i = legInfo(t, l); return `<tr><td>${l.di + 1}</td><td>${esc(l.a.name || '?')} → ${esc(l.b.name || '?')}</td><td>${modeChip(l.mode)}</td><td class="r">${i.km != null ? nf0.format(i.km) : '–'}${i.src === 'stima' ? '*' : ''}</td><td class="r">${fmtMin(i.min)}${i.src === 'stima' ? '*' : ''}</td>
    <td>${l.mode !== 'plane' && l.mode !== 'boat' ? `<a href="${gmaps(l.a, l.b, l.mode)}" target="_blank" rel="noopener">Google Maps</a>` : ''}</td></tr>`; }).join('')}</tbody></table></div><p class="small">* stima in linea d’aria: per auto e bus le strade vere si calcolano da sole quando c’è connessione.</p>` : ''}`;
}
let LMAP = null;
function initMap(t) {
  const el = document.getElementById('map'); if (!el) return;
  if (LMAP) { LMAP.remove(); LMAP = null; }
  if (typeof L === 'undefined') { el.innerHTML = '<p class="pad small">La mappa non si carica: controlla la connessione.</p>'; return; }
  LMAP = L.map(el, { scrollWheelZoom: false });
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(LMAP);
  const all = []; let n = 0; const cache = geoCache();
  t.days.forEach((d, di) => dayStops(t, di).forEach(s => {
    if (!hasLL(s)) return; n++;
    const ll = [+s.lat, +s.lng]; all.push(ll);
    const ic = L.divIcon({ className: 'mk', html: `<div class="mk-in${s.night ? ' night' : ''}">${n}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
    L.marker(ll, { icon: ic }).addTo(LMAP).bindPopup(`<b>${esc(s.name || 'Tappa')}</b><br>Giorno ${di + 1}${has(s.alt) ? ' · ' + nf0.format(+s.alt) + ' m' : ''}`);
  }));
  legsOf(t).forEach(l => {
    if (!hasLL(l.a) || !hasLL(l.b)) return;
    const st = MODE_STYLE[l.mode] || MODE_STYLE.car;
    const rt = (l.mode === 'car' || l.mode === 'bus') && cache[legKey(l.a, l.b, l.mode)];
    const line = rt ? rt.line : [[+l.a.lat, +l.a.lng], [+l.b.lat, +l.b.lng]];
    L.polyline(line, { color: st.color, weight: st.weight, opacity: st.opacity || 1, dashArray: st.dashArray, lineCap: st.lineCap }).addTo(LMAP);
  });
  if (all.length === 1) LMAP.setView(all[0], 9); else LMAP.fitBounds(all, { padding: [30, 30] });
}

/* ---------- altimetria ---------- */
function elevView(t) {
  const all = elevPoints(t);
  if (all.length < 2) return emptyTab('Servono almeno due tappe con la quota (usa “Cerca” nelle tappe: la quota arriva in automatico).');
  const onlyNight = UI.flt[t.id + ':elev'] === 'night';
  const pts = onlyNight ? all.filter(p => p.night) : all;
  const toggle = `<div class="seg"><button type="button" class="${onlyNight ? '' : 'on'}" data-a="elevMode" data-v="all">Tutte le tappe</button><button type="button" class="${onlyNight ? 'on' : ''}" data-a="elevMode" data-v="night">Solo pernottamenti</button></div>`;
  if (pts.length < 2) return toggle + '<p class="small">Segna almeno due tappe con “Ci dormi”.</p>';
  const W = 900, H = 320, ml = 52, mr = 80, mt = 30, mb = 70, maxX = pts[pts.length - 1].x - pts[0].x;
  const idx = maxX <= 0, xs = pts.map((p, i) => idx ? i : p.x - pts[0].x), xm = idx ? pts.length - 1 : maxX;
  const lo = Math.min(...pts.map(p => p.y)), hi = Math.max(...pts.map(p => p.y)), step = hi - lo > 2500 ? 1000 : hi - lo > 800 ? 500 : 200;
  const y0 = Math.floor(Math.min(lo, 0) / step) * step, y1 = Math.ceil(hi / step) * step || step;
  const X = x => ml + x / xm * (W - ml - mr), Y = y => mt + (1 - (y - y0) / (y1 - y0)) * (H - mt - mb);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
  const area = line + ` L${X(xs[xs.length - 1]).toFixed(1)} ${Y(y0)} L${X(xs[0]).toFixed(1)} ${Y(y0)} Z`;
  const ticks = []; for (let v = y0; v <= y1; v += step) ticks.push(v);
  const labelAll = pts.length <= 16;
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Profilo delle quote" class="elev">
    ${ticks.map(v => `<line x1="${ml}" x2="${W - mr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#CAD5D0" stroke-width="1"/><text x="${ml - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="#586870">${nf0.format(v)}</text>`).join('')}
    <path d="${area}" fill="${t.color}" opacity=".13"/><path d="${line}" fill="none" stroke="${t.color}" stroke-width="2.5" stroke-linejoin="round"/>
    ${pts.map((p, i) => `<circle cx="${X(xs[i]).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${p.night ? 5 : 4}" fill="${p.night ? t.color : '#fff'}" stroke="${t.color}" stroke-width="2"/>
      ${labelAll || p.night ? `<text transform="translate(${X(xs[i]).toFixed(1)} ${(H - mb + 16)}) rotate(40)" font-size="12" fill="#17272F">${esc(p.name.slice(0, 22))}</text>` : ''}`).join('')}
    <text x="${ml - 8}" y="${mt - 12}" text-anchor="end" font-size="12" fill="#586870">m</text></svg>`;
  const top = pts.reduce((a, b) => b.y > a.y ? b : a);
  return `${toggle}<div class="chartwrap">${svg}</div>
  <p class="small">${idx ? 'Le tappe sono distanziate in modo uguale perché mancano le coordinate.' : 'La distanza orizzontale segue i chilometri del percorso.'} Punto più alto: <b>${esc(top.name)}</b>, ${nf0.format(top.y)} m. Il cerchio pieno è un pernottamento.</p>
  <div class="tblwrap"><table class="tbl"><thead><tr><th>Giorno</th><th>Tappa</th><th class="r">Quota</th></tr></thead><tbody>${pts.map(p => `<tr><td>${p.di + 1}</td><td>${esc(p.name)}${p.night ? ' ' + icon('moon', 13) : ''}</td><td class="r">${nf0.format(p.y)} m</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------- km e tempi ---------- */
function kmView(t) {
  const per = kmByDay(t);
  if (!per.some(d => d.legs.length)) return emptyTab('Servono tappe in sequenza (almeno due).');
  const tot = sum(per, d => d.km), min = sum(per, d => d.min), max = Math.max(...per.map(d => d.km), 1), nz = per.filter(d => d.km > 0);
  const byMode = {}; per.forEach(d => d.legs.forEach(l => { if (l.km != null) byMode[l.mode] = (byMode[l.mode] || 0) + l.km; }));
  const best = per.reduce((a, d, i) => d.km > a.km ? { km: d.km, i } : a, { km: 0, i: 0 });
  return `<div class="stats slim"><div class="stat"><b>${nf0.format(tot)} km</b><span>in totale</span></div><div class="stat"><b>${fmtMin(min)}</b><span>di viaggio</span></div>
    <div class="stat"><b>${nz.length ? nf0.format(tot / nz.length) : 0} km</b><span>nei giorni con spostamenti</span></div><div class="stat"><b>Giorno ${best.i + 1}</b><span>il più lungo (${nf0.format(best.km)} km)</span></div></div>
  <div class="tblwrap"><table class="tbl"><thead><tr><th>Giorno</th><th>Tragitti</th><th class="r">Km</th><th class="r">Tempo</th><th class="barcell"></th></tr></thead><tbody>
  ${per.map((d, i) => `<tr><td>${i + 1}<div class="small">${dayDate(t, i) ? fmtDateShort(dayDate(t, i)) : ''}</div></td>
    <td>${d.legs.length ? d.legs.map(l => `<div class="small">${modeChip(l.mode)} ${esc(l.a.name || '?')} → ${esc(l.b.name || '?')} · ${l.km != null ? nf0.format(l.km) + ' km' : '–'}${l.src === 'stima' ? '*' : ''}</div>`).join('') : '<span class="small">nessuno spostamento</span>'}</td>
    <td class="r">${d.km ? nf0.format(d.km) + (d.est ? '*' : '') : '–'}</td><td class="r">${d.min ? fmtMin(d.min) + (d.est ? '*' : '') : '–'}</td>
    <td class="barcell"><div class="bar lg"><i style="width:${d.km / max * 100}%;background:${t.color}"></i></div></td></tr>`).join('')}
  <tr class="sum"><td colspan="2">Totale</td><td class="r">${nf0.format(tot)}</td><td class="r">${fmtMin(min)}</td><td></td></tr></tbody></table></div>
  <div class="panel"><h3>Per mezzo</h3>${barList(Object.entries(byMode).sort((a, b) => b[1] - a[1]).map(([m, v]) => [MODES[m], v]), Math.max(...Object.values(byMode)), tot, t.color, v => nf0.format(v) + ' km')}</div>
  <p class="small">* Stima in linea d’aria con una velocità media per mezzo. Per auto e bus la strada vera si calcola da sola; puoi anche scrivere i km e le ore a mano nella tappa. <button type="button" class="linkbtn" data-a="reroute">Ricalcola le strade</button></p>`;
}
