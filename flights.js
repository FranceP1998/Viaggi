'use strict';
/* =====================================================================
   VOLI: scali, durata con i fusi orari, tariffe ed extra (bagagli, posto).
   Un'offerta (o) ha: compagnia, da/a (codici aeroporto), partenza e arrivo
   (orari LOCALI dei due aeroporti), scali (via: arrivo e ripartenza nello
   scalo), valuta e una o più tariffe (fares). Le scelte di quanti bagagli
   prendere stanno nella tratta (leg.want).
   ===================================================================== */

/* ---------- fusi orari degli aeroporti (nome IANA: l'ora legale la gestisce il browser) ---------- */
const AIRPORT_TZ = (() => {
  const G = {
    'Europe/Rome': 'TRN FCO CIA MXP LIN BGY VCE TSF VRN BLQ BRI NAP CTA PMO CAG OLB AHO PSA FLR GOA TRS BDS SUF TPS CIY REG PEG AOI RMI BZO CUF PNL LMP',
    'Europe/Madrid': 'MAD BCN AGP VLC SVQ PMI IBZ MAH ALC BIO SCQ GRX ZAZ OVD SDR XRY REU GRO MJV RMU LEI VGO',
    'Atlantic/Canary': 'TFS TFN LPA ACE FUE SPC GMZ',
    'Europe/Lisbon': 'LIS OPO FAO', 'Atlantic/Madeira': 'FNC PXO', 'Atlantic/Azores': 'PDL TER HOR',
    'Europe/Paris': 'CDG ORY NCE LYS MRS TLS BOD NTE BVA LIL SXB MPL BIQ LDE CFE GNB CCF AJA BIA',
    'Europe/London': 'LHR LGW STN LTN LCY MAN EDI GLA BHX BRS NCL LPL EMA LBA ABZ SEN SOU BFS CWL INV',
    'Europe/Dublin': 'DUB ORK SNN NOC KIR',
    'Europe/Berlin': 'FRA MUC BER TXL SXF HAM DUS CGN STR NUE HAJ LEJ DRS BRE FMM HHN NRN PAD DTM FKB SCN ERF FDH',
    'Europe/Amsterdam': 'AMS EIN RTM', 'Europe/Brussels': 'BRU CRL LGG OST', 'Europe/Zurich': 'ZRH GVA BSL',
    'Europe/Vienna': 'VIE SZG INN GRZ LNZ KLU', 'Europe/Prague': 'PRG', 'Europe/Warsaw': 'WAW KRK GDN WRO POZ KTW WMI',
    'Europe/Budapest': 'BUD', 'Europe/Bucharest': 'OTP CLJ TSR IAS', 'Europe/Sofia': 'SOF VAR BOJ',
    'Europe/Athens': 'ATH SKG HER RHO CFU JMK JTR CHQ KGS ZTH EFL', 'Europe/Istanbul': 'IST SAW AYT ESB ADB BJV DLM ASR NAV GZT TZX SZF',
    'Europe/Copenhagen': 'CPH BLL', 'Europe/Stockholm': 'ARN GOT NYO MMX', 'Europe/Oslo': 'OSL BGO TRD SVG TOS',
    'Europe/Helsinki': 'HEL', 'Europe/Zagreb': 'ZAG SPU DBV ZAD PUY', 'Europe/Belgrade': 'BEG', 'Europe/Ljubljana': 'LJU',
    'Europe/Bratislava': 'BTS', 'Europe/Malta': 'MLA', 'Atlantic/Reykjavik': 'KEF RKV AEY EGS', 'Arctic/Longyearbyen': 'LYR',
    'Europe/Tirane': 'TIA', 'Europe/Skopje': 'SKP', 'Europe/Sarajevo': 'SJJ', 'Europe/Podgorica': 'TGD', 'Europe/Riga': 'RIX',
    'Europe/Vilnius': 'VNO', 'Europe/Tallinn': 'TLL', 'Europe/Luxembourg': 'LUX', 'Europe/Chisinau': 'KIV',
    'Europe/Moscow': 'SVO DME VKO LED', 'Atlantic/Faroe': 'FAE', 'Asia/Nicosia': 'LCA PFO',
    'Africa/Casablanca': 'CMN RAK FEZ TNG AGA RBA OUD NDR ESU TTU OZZ ERH', 'Africa/El_Aaiun': 'VIL EUN',
    'Africa/Tunis': 'TUN DJE MIR NBE SFA', 'Africa/Algiers': 'ALG ORN CZL', 'Africa/Tripoli': 'TIP',
    'Africa/Cairo': 'CAI HRG SSH LXR ASW HBE', 'Africa/Johannesburg': 'JNB CPT DUR', 'Africa/Nairobi': 'NBO MBA',
    'Africa/Addis_Ababa': 'ADD', 'Africa/Lagos': 'LOS ABV', 'Africa/Accra': 'ACC', 'Africa/Dakar': 'DSS',
    'Africa/Dar_es_Salaam': 'DAR JRO ZNZ', 'Indian/Mauritius': 'MRU', 'Indian/Antananarivo': 'TNR', 'Atlantic/Cape_Verde': 'SID RAI',
    'Asia/Dubai': 'DXB AUH SHJ DWC', 'Asia/Qatar': 'DOH', 'Asia/Riyadh': 'RUH JED DMM', 'Asia/Amman': 'AMM AQJ',
    'Asia/Beirut': 'BEY', 'Asia/Jerusalem': 'TLV', 'Asia/Tehran': 'IKA THR SYZ', 'Asia/Muscat': 'MCT', 'Asia/Bahrain': 'BAH',
    'Asia/Kuwait': 'KWI', 'Asia/Baghdad': 'BGW',
    'Asia/Tashkent': 'TAS SKD BHK UGC NCU FEG NMA', 'Asia/Almaty': 'ALA NQZ', 'Asia/Bishkek': 'FRU', 'Asia/Dushanbe': 'DYU',
    'Asia/Baku': 'GYD', 'Asia/Tbilisi': 'TBS KUT BUS', 'Asia/Yerevan': 'EVN', 'Asia/Ashgabat': 'ASB',
    'Asia/Kolkata': 'DEL BOM BLR MAA CCU HYD COK GOI AMD PNQ JAI ATQ', 'Asia/Colombo': 'CMB', 'Asia/Kathmandu': 'KTM',
    'Asia/Dhaka': 'DAC', 'Asia/Karachi': 'KHI LHE ISB', 'Asia/Bangkok': 'BKK DMK HKT CNX USM KBV',
    'Asia/Ho_Chi_Minh': 'SGN HAN DAD CXR PQC', 'Asia/Phnom_Penh': 'PNH REP', 'Asia/Vientiane': 'VTE LPQ', 'Asia/Yangon': 'RGN',
    'Asia/Kuala_Lumpur': 'KUL PEN LGK', 'Asia/Kuching': 'BKI KCH', 'Asia/Singapore': 'SIN', 'Asia/Jakarta': 'CGK SUB',
    'Asia/Makassar': 'DPS LOP UPG', 'Asia/Manila': 'MNL CEB', 'Asia/Hong_Kong': 'HKG', 'Asia/Macau': 'MFM',
    'Asia/Shanghai': 'PEK PKX PVG SHA CAN SZX CTU XIY CKG HGH KMG', 'Asia/Taipei': 'TPE', 'Asia/Seoul': 'ICN GMP PUS CJU',
    'Asia/Tokyo': 'NRT HND KIX ITM NGO FUK CTS OKA', 'Asia/Ulaanbaatar': 'ULN', 'Indian/Maldives': 'MLE',
    'America/New_York': 'JFK EWR LGA BOS PHL IAD DCA ATL MIA MCO TPA CLT DTW', 'America/Chicago': 'ORD MDW DFW IAH AUS MSY MSP',
    'America/Denver': 'DEN SLC', 'America/Phoenix': 'PHX', 'America/Los_Angeles': 'LAX SFO SAN SEA LAS PDX',
    'America/Anchorage': 'ANC', 'Pacific/Honolulu': 'HNL OGG', 'America/Toronto': 'YYZ YUL YOW', 'America/Vancouver': 'YVR',
    'America/Halifax': 'YHZ', 'America/Mexico_City': 'MEX', 'America/Cancun': 'CUN', 'America/Bogota': 'BOG MDE CTG',
    'America/Lima': 'LIM CUZ AQP', 'America/Santiago': 'SCL', 'America/Argentina/Buenos_Aires': 'EZE AEP',
    'America/Sao_Paulo': 'GRU CGH GIG BSB SDU', 'America/La_Paz': 'LPB VVI', 'America/Guayaquil': 'GYE UIO',
    'America/Caracas': 'CCS', 'America/Panama': 'PTY', 'America/Costa_Rica': 'SJO', 'America/Havana': 'HAV',
    'America/Jamaica': 'KIN MBJ', 'America/Puerto_Rico': 'SJU', 'America/Montevideo': 'MVD', 'America/Asuncion': 'ASU',
    'America/Guatemala': 'GUA',
    'Australia/Sydney': 'SYD CBR', 'Australia/Melbourne': 'MEL', 'Australia/Brisbane': 'BNE OOL', 'Australia/Perth': 'PER',
    'Australia/Adelaide': 'ADL', 'Pacific/Auckland': 'AKL CHC WLG ZQN', 'Pacific/Fiji': 'NAN', 'Pacific/Tahiti': 'PPT'
  };
  const m = {}; for (const z in G) G[z].split(' ').forEach(c => { m[c] = z; });
  return m;
})();
const codeOf = c => String(c || '').trim().toUpperCase();
const AIRPORT_CITY = {"TRN": "Torino", "FCO": "Roma", "CIA": "Roma", "MXP": "Milano", "LIN": "Milano", "BGY": "Milano", "VCE": "Venezia", "TSF": "Treviso", "VRN": "Verona", "BLQ": "Bologna", "BRI": "Bari", "NAP": "Napoli", "CTA": "Catania", "PMO": "Palermo", "CAG": "Cagliari", "OLB": "Olbia", "AHO": "Alghero", "PSA": "Pisa", "FLR": "Firenze", "GOA": "Genova", "TRS": "Trieste", "BDS": "Brindisi", "SUF": "Lamezia", "TPS": "Trapani", "PEG": "Perugia", "AOI": "Ancona", "RMI": "Rimini", "BZO": "Bolzano", "PNL": "Pantelleria", "LMP": "Lampedusa", "AOT": "Aosta", "LHR": "Londra", "LGW": "Londra", "STN": "Londra", "LTN": "Londra", "CDG": "Parigi", "ORY": "Parigi", "BVA": "Parigi", "MAD": "Madrid", "BCN": "Barcellona", "PMI": "Palma di Maiorca", "AGP": "Malaga", "VLC": "Valencia", "SVQ": "Siviglia", "IBZ": "Ibiza", "TFS": "Tenerife", "LPA": "Gran Canaria", "ACE": "Lanzarote", "FUE": "Fuerteventura", "LIS": "Lisbona", "OPO": "Porto", "FAO": "Faro", "FNC": "Funchal", "PDL": "Ponta Delgada", "AMS": "Amsterdam", "BRU": "Bruxelles", "CRL": "Charleroi", "FRA": "Francoforte", "MUC": "Monaco di Baviera", "BER": "Berlino", "HAM": "Amburgo", "DUS": "Düsseldorf", "CGN": "Colonia", "STR": "Stoccarda", "VIE": "Vienna", "ZRH": "Zurigo", "GVA": "Ginevra", "BSL": "Basilea", "PRG": "Praga", "BUD": "Budapest", "WAW": "Varsavia", "KRK": "Cracovia", "CPH": "Copenaghen", "ARN": "Stoccolma", "OSL": "Oslo", "HEL": "Helsinki", "DUB": "Dublino", "EDI": "Edimburgo", "MAN": "Manchester", "ATH": "Atene", "SKG": "Salonicco", "HER": "Heraklion", "JTR": "Santorini", "JMK": "Mykonos", "CFU": "Corfù", "RHO": "Rodi", "ZTH": "Zante", "DBV": "Dubrovnik", "SPU": "Spalato", "ZAG": "Zagabria", "LJU": "Lubiana", "OTP": "Bucarest", "SOF": "Sofia", "BEG": "Belgrado", "TIA": "Tirana", "SJJ": "Sarajevo", "SKP": "Skopje", "TGD": "Podgorica", "TIV": "Tivat", "MLA": "Malta", "IST": "Istanbul", "SAW": "Istanbul", "ESB": "Ankara", "AYT": "Antalya", "ADB": "Smirne", "DLM": "Dalaman", "BJV": "Bodrum", "NAV": "Cappadocia", "ASR": "Cappadocia", "KEF": "Reykjavik", "AKU": "Akureyri", "LYR": "Longyearbyen", "TOS": "Tromsø", "RIX": "Riga", "VNO": "Vilnius", "TLL": "Tallinn", "LCA": "Larnaca", "PFO": "Pafos", "CMN": "Casablanca", "RAK": "Marrakech", "FEZ": "Fez", "TNG": "Tangeri", "AGA": "Agadir", "RBA": "Rabat", "OUD": "Oujda", "ESU": "Essaouira", "OZZ": "Ouarzazate", "ERH": "Errachidia", "TUN": "Tunisi", "DJE": "Djerba", "MIR": "Monastir", "NBE": "Enfidha", "CAI": "Il Cairo", "HRG": "Hurghada", "SSH": "Sharm el-Sheikh", "LXR": "Luxor", "ASW": "Assuan", "JRO": "Kilimangiaro", "ZNZ": "Zanzibar", "DAR": "Dar es Salaam", "NBO": "Nairobi", "ADD": "Addis Abeba", "JNB": "Johannesburg", "CPT": "Città del Capo", "DXB": "Dubai", "AUH": "Abu Dhabi", "DOH": "Doha", "TLV": "Tel Aviv", "AMM": "Amman", "AQJ": "Aqaba", "TAS": "Tashkent", "SKD": "Samarcanda", "BHK": "Bukhara", "UGC": "Urgench", "NQZ": "Astana", "ALA": "Almaty", "TBS": "Tbilisi", "EVN": "Erevan", "GYD": "Baku", "DEL": "Delhi", "BOM": "Mumbai", "GOI": "Goa", "MLE": "Malé", "CMB": "Colombo", "BKK": "Bangkok", "DMK": "Bangkok", "HKT": "Phuket", "CNX": "Chiang Mai", "SIN": "Singapore", "KUL": "Kuala Lumpur", "DPS": "Bali", "CGK": "Giacarta", "SGN": "Ho Chi Minh", "HAN": "Hanoi", "DAD": "Da Nang", "MNL": "Manila", "HKG": "Hong Kong", "PEK": "Pechino", "PKX": "Pechino", "PVG": "Shanghai", "NRT": "Tokyo", "HND": "Tokyo", "KIX": "Osaka", "ICN": "Seul", "SYD": "Sydney", "MEL": "Melbourne", "AKL": "Auckland", "JFK": "New York", "EWR": "New York", "LGA": "New York", "BOS": "Boston", "IAD": "Washington", "MIA": "Miami", "ORD": "Chicago", "ATL": "Atlanta", "LAX": "Los Angeles", "SFO": "San Francisco", "LAS": "Las Vegas", "SEA": "Seattle", "YYZ": "Toronto", "YUL": "Montréal", "MEX": "Città del Messico", "CUN": "Cancún", "HAV": "L’Avana", "PUJ": "Punta Cana", "SJO": "San José", "BOG": "Bogotá", "CTG": "Cartagena", "UIO": "Quito", "GYE": "Guayaquil", "LIM": "Lima", "CUZ": "Cusco", "AQP": "Arequipa", "JUL": "Juliaca", "PEM": "Puerto Maldonado", "IQT": "Iquitos", "TRU": "Trujillo", "CIX": "Chiclayo", "PIU": "Piura", "LPB": "La Paz", "VVI": "Santa Cruz", "UYU": "Uyuni", "SCL": "Santiago del Cile", "EZE": "Buenos Aires", "AEP": "Buenos Aires", "GIG": "Rio de Janeiro", "GRU": "San Paolo"};
const cityOf = c => AIRPORT_CITY[codeOf(c)] || '';
/* "Marrakech (RAK)": se la città non è nota resta solo il codice */
const placeOf = c => { const k = codeOf(c), n = cityOf(k); return n ? n + ' (' + k + ')' : k; };
const tzOf = (t, code) => { const c = codeOf(code); return c ? ((t.tz && t.tz[c]) || AIRPORT_TZ[c] || '') : ''; };

/* "2027-08-26T06:30" scritto all'ora locale di un fuso -> istante UTC in millisecondi (null se non calcolabile) */
function localToUTC(str, tz) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(str || ''); if (!m || !tz) return null;
  try {
    const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    const off = ms => {
      const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ms));
      const g = k => +p.find(x => x.type === k).value;
      return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute'), g('second')) - Math.floor(ms / 1000) * 1000;
    };
    let g = wall; g = wall - off(g); g = wall - off(g);
    return g;
  } catch (e) { return null; }
}
const gmtLabel = (str, tz) => {                       // "UTC+2" per mostrare quale ora legale è stata usata
  const u = localToUTC(str, tz); if (u == null) return '';
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(str), d = Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - u) / 60000);
  return 'UTC' + (d >= 0 ? '+' : '−') + Math.floor(Math.abs(d) / 60) + (Math.abs(d) % 60 ? ':' + String(Math.abs(d) % 60).padStart(2, '0') : '');
};

/* tratti, soste e durata totale di un'offerta */
function flightSegs(t, o) {
  const via = o.via || [], pts = [{ code: o.from, dep: o.dep }];
  via.forEach(v => pts.push({ code: v.code, arr: v.arr, dep: v.dep }));
  pts.push({ code: o.to, arr: o.arr });
  const segs = [], lay = [], missing = new Set();
  codesOf(o).forEach(c => { if (c && !tzOf(t, c)) missing.add(codeOf(c)); });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], u1 = localToUTC(a.dep, tzOf(t, a.code)), u2 = localToUTC(b.arr, tzOf(t, b.code));
    segs.push({ from: codeOf(a.code), to: codeOf(b.code), dep: a.dep || '', arr: b.arr || '', min: u1 != null && u2 != null ? Math.round((u2 - u1) / 60000) : null });
  }
  via.forEach(v => { const z = tzOf(t, v.code), u1 = localToUTC(v.arr, z), u2 = localToUTC(v.dep, z); lay.push(u1 != null && u2 != null ? Math.round((u2 - u1) / 60000) : null); });
  const f = localToUTC(o.dep, tzOf(t, o.from)), l = localToUTC(o.arr, tzOf(t, o.to));
  const total = f != null && l != null ? Math.round((l - f) / 60000) : null;
  const bad = segs.some(s => s.min != null && s.min <= 0) || lay.some(m => m != null && m < 0);
  return { segs, lay, total, bad, missing: [...missing], tzFrom: f != null ? gmtLabel(o.dep, tzOf(t, o.from)) : '', tzTo: l != null ? gmtLabel(o.arr, tzOf(t, o.to)) : '' };
}
const codesOf = o => [o.from, o.to].concat((o.via || []).map(v => v.code));
const durOf = (t, o) => { const s = flightSegs(t, o); return s.total != null && !s.bad ? s.total : parseDur(o.dur); };

/* ---------- tariffe ed extra ---------- */
const EXTRAS = [
  { k: 'cabin', inc: 'incCabin', add: 'addCabin', label: 'bagaglio a mano', plural: 'bagagli a mano' },
  { k: 'hold', inc: 'incHold', add: 'addHold', label: 'bagaglio in stiva', plural: 'bagagli in stiva' },
  { k: 'seat', inc: 'incSeat', add: 'addSeat', label: 'posto scelto', plural: 'posti scelti' }
];
const wantOf = (leg, k) => Math.max(0, Math.round(num(leg.want && leg.want[k]) || 0));
function fareCost(t, leg, o, f) {                      // costo totale (per tutte le persone) nella valuta dell'offerta
  const P = Math.max(1, num(t.people) || 1), base = (num(f.price) || 0) * P, parts = [], missing = [];
  let extra = 0;
  EXTRAS.forEach(x => {
    const want = wantOf(leg, x.k), n = f[x.inc] ? Math.max(0, want - P) : want;   // se incluso, ne hai già uno a testa
    if (!n) return;
    const unit = num(f[x.add]);
    if (unit == null) { missing.push(x.label); return; }
    extra += n * unit; parts.push(n + ' ' + (n > 1 ? x.plural : x.label) + ' ' + n * unit);
  });
  return { base, extra, tot: base + extra, parts, missing, P };
}
const fareName = f => f.name || 'Tariffa';
const pricedFares = o => (o.fares || []).filter(f => has(f.price));
function chosenFare(o) {                               // la tariffa scelta (o la prima con prezzo)
  const fs = pricedFares(o); return fs.find(f => f.id === o.fare) || fs[0] || null;
}
function flightRows(t, leg) {                          // una riga per ogni offerta × tariffa
  const rows = [];
  leg.opts.forEach(o => pricedFares(o).forEach(f => {
    const c = fareCost(t, leg, o, f), cur = o.cur || 'EUR';
    rows.push({ o, f, c, cur, eur: toEur(t, cur, c.tot), dur: durOf(t, o) });
  }));
  const minE = Math.min(...rows.map(r => r.eur)), durs = rows.map(r => r.dur).filter(d => d != null), minD = durs.length ? Math.min(...durs) : null;
  rows.forEach(r => { r.cheapest = rows.length > 1 && r.eur === minE; r.fastest = rows.length > 1 && minD != null && r.dur === minD && durs.some(d => d > minD); });
  rows.sort((a, b) => a.eur - b.eur);
  const seen = new Set(); rows.forEach(r => { r.fastShow = r.fastest && !seen.has(r.o.id); if (r.fastest) seen.add(r.o.id); });
  return rows;
}
function wantsText(t, leg) {
  const p = EXTRAS.map(x => [wantOf(leg, x.k), x]).filter(([n]) => n).map(([n, x]) => n + ' ' + (n > 1 ? x.plural : x.label));
  return p.length ? p.join(', ') : 'nessun extra';
}
function flightDesc(t, leg, o, f) {
  const c = fareCost(t, leg, o, f);
  return (leg.name || 'Tratta') + ': ' + (o.airline || 'volo') + ' · ' + fareName(f) + (c.parts.length ? ' (+ ' + c.parts.map(s => s.replace(/ [\d.,]+$/, '')).join(', ') + ')' : '');
}
