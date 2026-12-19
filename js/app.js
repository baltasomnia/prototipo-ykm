/* Madeira em autocaravana · protótipo para a Your Key Madeira
   Tudo corre no browser: sem contas e sem servidor. O plano guarda-se no próprio link. */
'use strict';
(function () {
  const D = window.DADOS;
  const $ = (s, e = document) => e.querySelector(s);
  const $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const POI = Object.fromEntries(D.pois.map(p => [p.id, p]));
  const ZONA = Object.fromEntries(D.zonas.map(z => [z.id, z]));
  const ALOJ = Object.fromEntries(D.aloj.map(a => [a.id, a]));
  const TIDX = Object.fromEntries(D.tempos.ids.map((id, i) => [id, i]));

  const INTERESSES = [
    { k: 'natureza', l: 'Natureza e levadas', g: '🌿', c: 'n' },
    { k: 'miradouros', l: 'Miradouros', g: '⛰️', c: 'm' },
    { k: 'praias', l: 'Praias e piscinas', g: '🏖️', c: 'p' },
    { k: 'cultura', l: 'Vilas e cultura', g: '🏛️', c: 'c' },
    { k: 'gastronomia', l: 'Comida e vinho', g: '🍷', c: 'g' },
    { k: 'criancas', l: 'Com crianças', g: '🧒', c: 'k' },
  ];
  const RITMOS = [
    { l: 'Calmo', d: '5 h por dia', h: 5 },
    { l: 'Normal', d: '7 h por dia', h: 7 },
    { l: 'Intenso', d: '9 h por dia', h: 9 },
  ];
  const TAMANHOS = [
    { l: 'Campervan', d: 'até 6 m', f: 1.1, cabe: 'cabe uma campervan' },
    { l: 'Perfilada', d: '6 a 7,5 m', f: 1.2, cabe: 'cabe uma autocaravana até 7,5 m' },
    { l: 'Capuchinha', d: 'mais de 7,5 m', f: 1.3, cabe: 'cabe qualquer autocaravana' },
  ];
  const MOMENTO = { nascer: 'Ao nascer do sol', manha: 'De manhã', tarde: 'À tarde', por: 'Ao pôr do sol' };
  const ANEL = ['fx', 'su', 'oe', 'nw', 'no', 'ne', 'le']; // volta à ilha, sentido dos ponteiros
  const TOP = new Set(['pa', 'cg', 'zv', 'ml', 'tm', 'sl', 'pm', 'rb', 'cv', 'sx', 'pp', 'fn', 'xp', 'cs', 'rf', 'at', 'li', 'gv']);
  const AEROPORTO = { lat: 32.6942, lng: -16.7781 };
  const CONTACTO = { wa: '351927560168', mail: 'info@yourkeymadeira.pt' };
  const FERRY_H = 3.5;
  const COR = { agua: '#2F80C1', wc: '#7A5AA6', duches: '#168F8F', parques: '#3D8B4F', aloj: '#B8913F', pois: '#D0573A', recs: '#B5487A', avisos: '#C98A00', base: '#0B323A' };

  // ---------- estado ----------
  let S = null; // o plano
  const UI = { i: new Set(['natureza', 'miradouros', 'praias']), r: 1, t: 0, nb: 0, zs: new Set(), tab: 'planear' };

  // ---------- utilidades ----------
  const DIA_MS = 864e5;
  const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const iso = dt => dt.toISOString().slice(0, 10);
  const addDias = (s, n) => iso(new Date(parseISO(s).getTime() + n * DIA_MS));
  const difDias = (a, b) => Math.round((parseISO(b) - parseISO(a)) / DIA_MS);
  const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const fmtCurta = { format: d => `${d.getUTCDate()} ${MES[d.getUTCMonth()]}` };
  const fmtNum = new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
  const fmtHora = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Atlantic/Madeira' });
  const dia = s => { const d = parseISO(s); return `${SEMANA[d.getUTCDay()]}, ${d.getUTCDate()} ${MES[d.getUTCMonth()]}`; };
  function fmtH(h) {
    if (h < 0.95) return Math.max(10, Math.round(h * 6) * 10) + ' min';
    return String(Math.round(h * 2) / 2).replace('.', ',') + ' h';
  }
  function km(a, b) {
    const r = Math.PI / 180;
    const x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r;
    return 6371 * Math.hypot(x, y);
  }
  const fmtDist = d => d < 1 ? Math.max(50, Math.round(d * 20) * 50) + ' m' : String(Math.round(d * 10) / 10).replace('.', ',') + ' km';
  const emPS = c => c.lat > 32.95;
  const coord = id => id[0] === 'Z' ? ZONA[id.slice(1)] : POI[id];
  const pessoas = () => (S ? S.a + S.c : 2);
  const tamanho = () => (S ? S.t : UI.t);

  function toast(txt) {
    const t = $('#toast'); t.textContent = txt; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 2800);
  }

  // ---------- tempos de estrada ----------
  function tmin(a, b) {
    if (a === b) return 0;
    const ia = TIDX[a], ib = TIDX[b];
    if (ia != null && ib != null) { const v = D.tempos.min[ia][ib]; if (v != null) return v; }
    const ca = coord(a), cb = coord(b);
    if (emPS(ca) !== emPS(cb)) return null;
    return Math.round(km(ca, cb) * 1.5 / 35 * 60) + 3;
  }
  function tv(a, b, t = tamanho()) { const m = tmin(a, b); return m == null ? null : Math.round(m * TAMANHOS[t].f); }
  function rotaH(orig, ids, dest) {
    let m = 0, cur = orig;
    for (const id of ids) { m += tv(cur, id) || 0; cur = id; }
    if (ids.length) m += tv(cur, dest) || 0;
    return m / 60;
  }

  // ---------- sol e épocas ----------
  function sol(isoDia, c) {
    const d0 = parseISO(isoDia), ano = d0.getUTCFullYear();
    const doy = Math.floor((d0 - Date.UTC(ano, 0, 1)) / DIA_MS) + 1;
    const g = 2 * Math.PI / 365 * (doy - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const r = Math.PI / 180, lat = c.lat * r;
    const ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat) * Math.cos(dec)) - Math.tan(lat) * Math.tan(dec)) / r;
    const f = m => fmtHora.format(new Date(d0.getTime() + m * 60000));
    return [f(720 - 4 * (c.lng + ha) - eq), f(720 - 4 * (c.lng - ha) - eq)];
  }
  function pascoa(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25),
      g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4,
      l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      mes = Math.floor((h + l - 7 * m + 114) / 31), dd = ((h + l - 7 * m + 114) % 31) + 1;
    return Date.UTC(y, mes - 1, dd);
  }
  function eventos(isoDia) {
    const d = parseISO(isoDia), m = d.getUTCMonth() + 1, md = m * 100 + d.getUTCDate(), out = [];
    if (md >= 1228 || md <= 102) out.push(['🎆', 'fim', 'Passagem de ano: o Funchal fica cheio e é muito difícil estacionar. Fogo de artifício à meia-noite de 31.']);
    else if (md >= 1201) out.push(['🎄', 'natal', 'Época de Natal, com iluminações no Funchal. Na noite de 23 há a Noite do Mercado e o centro enche.']);
    const carn = pascoa(d.getUTCFullYear()) - 47 * DIA_MS;
    if (d.getTime() >= carn - 4 * DIA_MS && d.getTime() <= carn) out.push(['🎭', 'carnaval', 'Carnaval: desfiles no Funchal, com ruas cortadas no centro.']);
    if (md >= 420 && md <= 531) out.push(['🌸', 'flor', 'Festa da Flor (costuma ser entre abril e maio, confirme as datas): cortejo e tapetes de flores no Funchal.']);
    if (m === 6) out.push(['🎇', 'atlantico', 'Festival do Atlântico: fogo de artifício no Funchal aos sábados à noite.']);
    if (md >= 801 && md <= 810) out.push(['🏁', 'rali', 'Rali Vinho Madeira (início de agosto, confirme as datas): estradas de serra fechadas durante as provas.']);
    if (md >= 813 && md <= 815) out.push(['⛪', 'monte', 'Festa de Nossa Senhora do Monte, a 15 de agosto: o Monte fica cheio.']);
    if (md >= 825 && md <= 915) out.push(['🍇', 'vinho', 'Festa do Vinho no Funchal e no Estreito de Câmara de Lobos.']);
    return out;
  }
  function alertasViagem(ini, n, ps) {
    const meses = new Set(), ev = new Map();
    for (let i = 0; i <= n; i++) {
      const s = addDias(ini, i);
      meses.add(parseISO(s).getUTCMonth() + 1);
      for (const a of eventos(s)) ev.set(a[1], [a[0], a[2]]);
    }
    const tem = l => l.some(m => meses.has(m)), out = [...ev.values()];
    if (tem([6, 7, 8, 9])) out.push(['🚿', 'Verão: os duches de praia e os complexos balneares estão abertos e com horário alargado.']);
    if (tem([8, 9])) out.push(['🔥', 'Época de incêndios: algumas levadas podem fechar. Confirme o estado dos trilhos no site do IFCN antes de sair.']);
    if (tem([11, 12, 1, 2, 3])) out.push(['❄️', 'Inverno: pode haver gelo no Pico do Arieiro e a estrada fecha alguns dias. O sol põe-se cedo, por volta das 18h.']);
    if (ps && meses.has(1)) out.push(['⛴️', 'Em janeiro o ferry do Porto Santo costuma parar para manutenção. Confirme o horário antes de reservar.']);
    out.push(['🌫️', 'Na serra o tempo muda depressa e o nevoeiro é frequente. Suba aos picos cedo e tenha sempre um plano B junto ao mar.']);
    return out;
  }

  // ---------- planeamento ----------
  function pontuar(p, ints) {
    if (ints.includes('criancas') && p.h >= 5 && !p.t.includes('criancas')) return 0;
    const base = ints.length ? p.t.filter(t => ints.includes(t)).length : 1;
    return base ? base + (TOP.has(p.id) ? 0.6 : 0) : 0;
  }
  function combinacoes(arr, k) {
    const out = [];
    const rec = (i, acc) => {
      if (acc.length === k) { out.push(acc.slice()); return; }
      for (let j = i; j < arr.length; j++) { acc.push(arr[j]); rec(j + 1, acc); acc.pop(); }
    };
    rec(0, []);
    return out;
  }
  function escolherBases(nb, lista, t) {
    let melhor = null;
    for (const zs of combinacoes(ANEL, nb)) {
      let c = 0;
      for (const { p, w } of lista) c += w * Math.min(...zs.map(z => tv('Z' + z, p.id, t) ?? 999));
      if (!zs.includes('fx')) c *= 1.08;
      if (!melhor || c < melhor.c) melhor = { zs, c };
    }
    return melhor.zs;
  }
  function ordenarBases(zs) {
    const mad = zs.filter(z => z !== 'ps');
    const ini = mad.slice().sort((a, b) => km(ZONA[a], AEROPORTO) - km(ZONA[b], AEROPORTO))[0];
    const i0 = ANEL.indexOf(ini);
    const ord = mad.sort((a, b) => ((ANEL.indexOf(a) - i0 + 7) % 7) - ((ANEL.indexOf(b) - i0 + 7) % 7));
    if (zs.includes('ps')) { const i = ord.indexOf('fx'); ord.splice(i >= 0 ? i + 1 : 1, 0, 'ps'); }
    return ord;
  }
  function basesAuto(n) { return n <= 3 ? 1 : n <= 6 ? 2 : n <= 9 ? 3 : n <= 13 ? 4 : 5; }

  function necessidade(z, ids) {
    let h = 0;
    for (const id of ids) h += POI[id].h + 2 * 0.6 * (tv('Z' + z, id) || 0) / 60;
    return h;
  }

  function planear(P) {
    const N = Math.max(1, difDias(P.s, P.e));
    const ints = P.i;
    const ok = D.pois.map(p => ({ p, w: pontuar(p, ints) })).filter(x => x.w > 0);
    const psOn = P.ps && N >= 3;
    const mad = ok.filter(x => x.p.z !== 'ps');
    let zs = (P.zs || []).filter(z => z !== 'ps' && ZONA[z]);
    const nMad = N - (psOn ? 2 : 0);
    if (!zs.length) zs = escolherBases(Math.min(P.nb || basesAuto(nMad), nMad, 7), mad, P.t);
    zs = zs.slice(0, Math.max(1, nMad));
    if (psOn) zs.push('ps');
    zs = ordenarBases(zs);

    // cada sítio vai para a base mais perto
    const porBase = Object.fromEntries(zs.map(z => [z, []]));
    for (const x of ok) {
      if (x.p.z === 'ps') { if (psOn) porBase.ps.push(x); continue; }
      let best = null, bt = Infinity;
      for (const z of zs) { if (z === 'ps') continue; const t = tv('Z' + z, x.p.id, P.t) ?? 999; if (t < bt) { bt = t; best = z; } }
      porBase[best].push(x);
    }
    for (const z of zs) porBase[z].sort((a, b) => b.w - a.w || a.p.h - b.p.h);

    // noites: o mínimo para cada base e depois onde faltam mais dias
    const hDia = RITMOS[P.r].h;
    const nec = Object.fromEntries(zs.map(z => [z, necessidade(z, porBase[z].map(x => x.p.id)) / hDia]));
    const noites = Object.fromEntries(zs.map(z => [z, z === 'ps' ? 2 : 1]));
    let resto = N - Object.values(noites).reduce((a, b) => a + b, 0);
    while (resto > 0) {
      let best = zs[0], bv = -Infinity;
      for (const z of zs) { const v = nec[z] - noites[z]; const vv = v > 0 ? v : -noites[z] / Math.max(0.1, nec[z]) - 100; if (vv > bv) { bv = vv; best = z; } }
      noites[best]++; resto--;
    }

    S = {
      v: 1, s: P.s, a: P.a, c: P.c, r: P.r, t: P.t, i: ints.slice(), ps: !!P.ps, nb: P.nb || 0, zs: (P.zs || []).slice(),
      B: zs.map(z => ({ z, n: noites[z], yk: (alojDaZona(z, P.a + P.c)[0] || {}).id || 0, d: [], x: [] })),
    };
    normalizar();
    S.B.forEach((b, bi) => encher(bi, porBase[b.z].map(x => x.p.id)));
    return S;
  }

  function normalizar() {
    S.B.forEach((b, bi) => {
      const alvo = b.n + (bi === S.B.length - 1 ? 1 : 0);
      while (b.d.length < alvo) b.d.push([]);
      while (b.d.length > alvo) b.x.unshift(...b.d.pop());
    });
  }
  function totalNoites() { return S.B.reduce((a, b) => a + b.n, 0); }

  function metasDias() {
    const out = []; let k = 0; const hDia = RITMOS[S.r].h;
    S.B.forEach((b, bi) => {
      b.d.forEach((_, di) => {
        const ult = bi === S.B.length - 1 && di === b.d.length - 1;
        let tipo = '', orc = hDia, viagem = 0;
        if (k === 0) { tipo = 'Chegada'; orc = hDia * 0.5; }
        else if (di === 0) {
          const ant = S.B[bi - 1].z;
          if (b.z === 'ps' || ant === 'ps') { tipo = 'Dia de ferry'; viagem = FERRY_H; }
          else { tipo = 'Mudança de base'; viagem = (tv('Z' + ant, 'Z' + b.z) || 0) / 60; }
          orc = Math.max(1, hDia - viagem);
        }
        if (ult && k > 0) { tipo = tipo ? tipo + ' e partida' : 'Partida'; orc = Math.min(orc, hDia * 0.4); }
        out.push({ bi, di, k, data: addDias(S.s, k), tipo, orc, viagem });
        k++;
      });
    });
    return out;
  }

  function custoNoDia(Z, its, id) {
    const perto = its.length ? Math.min(...its.map(q => tv(q, id) ?? 999)) : (tv(Z, id) ?? 999) * 2;
    return POI[id].h + perto / 60;
  }
  function usoDia(Z, its) { return its.reduce((a, id) => a + POI[id].h, 0) + rotaH(Z, its, Z); }

  function ordenarDia(Z, its) {
    const resto = its.slice(), ord = []; let cur = Z;
    while (resto.length) {
      resto.sort((a, b) => (tv(cur, a) ?? 999) - (tv(cur, b) ?? 999));
      cur = resto.shift(); ord.push(cur);
    }
    const PESO = { nascer: -2, manha: -1, tarde: 0, por: 1 };
    const peso = id => PESO[POI[id].m] ?? 0;
    return ord.map((id, i) => [id, i]).sort((a, b) => peso(a[0]) - peso(b[0]) || a[1] - b[1]).map(x => x[0]);
  }

  // ninguém vê o nascer do sol no dia em que chega, nem o pôr do sol no dia em que parte
  const podeNoDia = (m, id) => !((m.k === 0 && POI[id].m === 'nascer') || (m.tipo.includes('artida') && POI[id].m === 'por'));

  function encher(bi, lista) {
    const b = S.B[bi], Z = 'Z' + b.z, metas = metasDias().filter(m => m.bi === bi);
    b.d = b.d.map(() => []); b.x = [];
    const uso = metas.map(() => 0);
    for (const id of lista) {
      let best = -1, bc = Infinity;
      metas.forEach((m, i) => {
        const c = custoNoDia(Z, b.d[i], id);
        if (podeNoDia(m, id) && uso[i] + c <= m.orc + 0.3 && c < bc - 1e-9) { best = i; bc = c; }
      });
      if (best < 0) b.x.push(id); else { b.d[best].push(id); uso[best] += bc; }
    }
    b.d = b.d.map(its => ordenarDia(Z, its));
  }

  // tenta pôr os "mais sítios" de uma base nos dias com tempo livre, sem mexer no resto
  function arrumarExtras(bi) {
    const b = S.B[bi], Z = 'Z' + b.z, metas = metasDias().filter(m => m.bi === bi);
    const fica = [];
    for (const id of b.x) {
      let best = -1, bc = Infinity;
      metas.forEach((m, i) => {
        const c = custoNoDia(Z, b.d[i], id);
        if (podeNoDia(m, id) && usoDia(Z, b.d[i]) + c <= m.orc + 0.3 && c < bc) { best = i; bc = c; }
      });
      if (best < 0) fica.push(id); else b.d[best] = ordenarDia(Z, [...b.d[best], id]);
    }
    b.x = fica;
  }

  function prioridade(ids) {
    return ids.slice().sort((a, b) => pontuar(POI[b], S.i) - pontuar(POI[a], S.i) || POI[a].h - POI[b].h);
  }

  function alojDaZona(z, np) {
    const ref = ZONA[z];
    return D.aloj
      .filter(a => (z === 'ps' ? a.z === 'ps' : a.z !== 'ps' && (a.z === z || km(a, ref) < 12)))
      .sort((a, b) => (b.g >= np) - (a.g >= np) || b.e - a.e || km(a, ref) - km(b, ref));
  }
  // com datas vai directo à página de reserva da Your Key (datas, hóspedes e preço já preenchidos)
  function linkReserva(a, ini, fim) {
    const casa = `https://bookings.yourkeymadeira.pt/pt-pt/rentals/${a.id}/`;
    if (!(ini && fim)) return casa;
    const q = new URLSearchParams({ adults: String(S ? S.a : 2), children: String(S ? S.c : 0), checkinDate: ini, checkoutDate: fim });
    return `${casa}booking/?${q}`;
  }
  const linkCasa = a => `https://bookings.yourkeymadeira.pt/pt-pt/rentals/${a.id}/`;
  function noitesDaBase(bi) { let k = 0; for (let i = 0; i < bi; i++) k += S.B[i].n; return [addDias(S.s, k), addDias(S.s, k + S.B[bi].n)]; }

  // ---------- serviços por perto ----------
  const cachePerto = {};
  function maisPerto(lista, c, filtro) {
    let best = null, bd = Infinity;
    for (const it of lista) {
      if (filtro && !filtro(it)) continue;
      const d = km(c, { lat: it[0], lng: it[1] });
      if (d < bd) { bd = d; best = it; }
    }
    return best ? { it: best, d: bd } : null;
  }
  function pertoHTML(p) {
    const t = tamanho(), chave = p.id + t;
    if (cachePerto[chave]) return cachePerto[chave];
    const pq = maisPerto(D.parques, p, x => x[3] >= t), ag = maisPerto(D.agua, p), wc = maisPerto(D.wc, p);
    const partes = [];
    partes.push(pq && pq.d < 3 ? `🅿️ parque grátis a ${fmtDist(pq.d)}` : '🅿️ sem parque grátis grande por perto');
    if (ag && ag.d < 3) partes.push(`💧 água a ${fmtDist(ag.d)}`);
    if (wc && wc.d < 3) partes.push(`🚻 WC a ${fmtDist(wc.d)}`);
    return (cachePerto[chave] = partes.join(' · '));
  }
  const avisoVale = p => p.w && tamanho() >= p.ws;

  // ---------- partilha (o plano vai no link) ----------
  const b64u = u8 => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  function compacto() {
    return {
      v: 1, s: S.s, a: S.a, c: S.c, r: S.r, t: S.t, ps: S.ps ? 1 : 0, nb: S.nb,
      i: S.i.map(k => INTERESSES.find(x => x.k === k).c).join(''), zs: S.zs.join(','),
      B: S.B.map(b => [b.z, b.n, b.yk, b.d.map(d => d.join('.')).join('|'), b.x.join('.')]),
    };
  }
  function deCompacto(o) {
    const ok = id => !!POI[id];
    const lista = s => (s ? s.split('.').filter(ok) : []);
    return {
      v: 1, s: o.s, a: +o.a || 2, c: +o.c || 0, r: +o.r || 0, t: +o.t || 0, ps: !!o.ps, nb: +o.nb || 0,
      i: [...(o.i || '')].map(c => (INTERESSES.find(x => x.c === c) || {}).k).filter(Boolean),
      zs: o.zs ? o.zs.split(',') : [],
      B: o.B.filter(b => ZONA[b[0]]).map(b => ({ z: b[0], n: Math.max(1, +b[1] || 1), yk: +b[2] || 0, d: String(b[3] ?? '').split('|').map(lista), x: lista(b[4]) })),
    };
  }
  async function codificar(obj) {
    const txt = JSON.stringify(obj);
    if ('CompressionStream' in window) {
      const st = new Blob([txt]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return 'z' + b64u(new Uint8Array(await new Response(st).arrayBuffer()));
    }
    return 'j' + b64u(new TextEncoder().encode(txt));
  }
  async function descodificar(s) {
    const bytes = unb64u(s.slice(1));
    if (s[0] === 'z') {
      const st = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return JSON.parse(await new Response(st).text());
    }
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  async function linkPlano() {
    return location.origin + location.pathname + '#p=' + await codificar(compacto());
  }
  let tHash;
  function guardar() {
    try { localStorage.setItem('ykm-plano', JSON.stringify(S)); } catch (e) { /* modo privado */ }
    clearTimeout(tHash);
    tHash = setTimeout(async () => { if (S) history.replaceState(null, '', '#p=' + await codificar(compacto())); }, 300);
  }

  // ---------- mapa ----------
  const map = L.map('map', { zoomControl: true }).setView([32.76, -16.97], 10);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19,
  }).addTo(map);

  function pin(glifo, cor, cls = '') {
    const g = cls.includes('grande') ? 36 : 28;
    return L.divIcon({ className: '', html: `<div class="pin ${cls}" style="--c:${cor}"><span>${glifo}</span></div>`, iconSize: [g, g], iconAnchor: [g / 2, g * 1.2], popupAnchor: [0, -g] });
  }
  function grupo(cor, glifo) {
    return L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 45, disableClusteringAtZoom: 15,
      iconCreateFunction: c => {
        const n = c.getChildCount(), s = n < 10 ? 34 : n < 100 ? 40 : 46;
        return L.divIcon({ className: '', html: `<div class="cluster" style="--c:${cor};width:${s}px;height:${s}px"><span>${glifo}<br>${n}</span></div>`, iconSize: [s, s] });
      },
    });
  }
  const MESES = { Jan: 'jan', Feb: 'fev', Mar: 'mar', Apr: 'abr', May: 'mai', Jun: 'jun', Jul: 'jul', Aug: 'ago', Sep: 'set', Oct: 'out', Nov: 'nov', Dec: 'dez' };
  const DIAS = { Mo: 'Seg', Tu: 'Ter', We: 'Qua', Th: 'Qui', Fr: 'Sex', Sa: 'Sáb', Su: 'Dom', PH: 'feriados' };
  function fmtHorario(h) {
    if (!h) return 'Horário não indicado';
    if (h.trim() === '24/7') return 'Aberto 24 horas';
    return h.replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/g, m => MESES[m])
      .replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, m => DIAS[m]).replace(/\boff\b/g, 'fechado').replace(/;\s*/g, ' · ').replace(/(\d{1,2}:\d{2})-(\d{1,2}:\d{2})/g, '$1 às $2').replace(/-/g, ' a ');
  }
  function classeHorario(h) {
    if (!h) return 0;
    if (/24\/7/.test(h)) return 2;
    const f = [...h.matchAll(/-(\d{1,2}):(\d{2})/g)].map(m => +m[1] + m[2] / 60);
    return f.length && Math.max(...f) >= 20 ? 1 : 0;
  }

  const CAMADAS = [
    { k: 'agua', l: 'Água potável', g: '💧' },
    { k: 'wc', l: 'Casas de banho', g: '🚻' },
    { k: 'duches', l: 'Duches e balneários', g: '🚿' },
    { k: 'parques', l: 'Parques grátis', g: '🅿️' },
    { k: 'aloj', l: 'Alojamentos Your Key', g: '🏠' },
    { k: 'pois', l: 'Sítios a visitar', g: '⭐' },
    { k: 'recs', l: 'Dicas Your Key', g: '🍽️' },
    { k: 'avisos', l: 'Avisos de estrada', g: '⚠️' },
  ];
  const camada = {}, visivel = {}, marcadorPoi = {}, marcadorAloj = {};
  const so24 = () => $('#so24').checked, soCabe = () => $('#soCabe').checked;

  function popAgua(x) {
    return `<h4>💧 ${esc(x[2] || (x[3] === 'a' ? 'Ponto de água' : 'Bica ou fontanário'))}</h4>
      <p>${x[3] === 'a' ? 'Ponto de abastecimento de água' : x[3] === 't' ? 'Torneira pública' : 'Bica ou fontanário público'}</p>
      <p class="nota">Antes de encher o depósito, veja se há aviso de "água não controlada".</p>`;
  }
  function popWc(x) {
    const sel = [x[4] ? '<span class="selo aviso">Pago</span>' : '<span class="selo">Grátis</span>'];
    if (x[5]) sel.push('<span class="selo cinza">Com duche</span>');
    if (x[6]) sel.push('<span class="selo cinza">Acessível</span>');
    return `<h4>🚻 ${esc(x[2] || 'Casa de banho pública')}</h4><p>${esc(fmtHorario(x[3]))}</p><p>${sel.join('')}</p>`;
  }
  function popDuche(x) {
    return `<h4>🚿 ${esc(x[2] || (x[5] === 'p' ? 'Duche de praia' : 'Balneário'))}</h4>
      <p>${x[5] === 'p' ? 'Duche ao ar livre, junto ao mar' : 'Complexo balnear ou piscina com balneários'}</p>
      <p>${esc(fmtHorario(x[3]))}</p><p>${x[4] ? '<span class="selo aviso">Pago</span>' : '<span class="selo">Grátis</span>'}</p>`;
  }
  function popParque(x) {
    return `<h4>🅿️ ${esc(x[2] || 'Parque de estacionamento')}</h4>
      <p><span class="selo">${x[4] ? 'Grátis' : 'Grátis, por confirmar'}</span> ${esc(TAMANHOS[x[3]].cabe)}</p>
      <p class="nota">Só para estacionar de dia. Para dormir, reserve um alojamento.</p>`;
  }
  function popAloj(a) {
    let datas = null, usar = '';
    if (S) {
      const bi = S.B.findIndex(b => b.yk === a.id);
      if (bi >= 0) datas = noitesDaBase(bi);
      const bz = S.B.findIndex(b => alojDaZona(b.z, pessoas()).some(x => x.id === a.id));
      if (bi < 0 && bz >= 0) usar = `<button class="btn peq" data-acao="usarAloj" data-bi="${bz}" data-id="${a.id}">Dormir aqui no meu plano</button>`;
    }
    return `${a.f[0] ? `<img src="${esc(a.f[0])}" alt="" loading="lazy">` : ''}
      <h4>🏠 ${esc(a.n)}</h4><p>${esc(a.c)} · até ${a.g} hóspedes · ${a.q} quarto${a.q === 1 ? '' : 's'}</p>
      <p>${seloEst(a)} <b>desde ${a.p} € / noite</b></p>
      <div class="pop-acoes"><a class="btn ouro peq" href="${esc(linkReserva(a, ...(datas || [])))}" target="_blank" rel="noopener">${datas ? 'Reservar estas noites' : 'Ver e reservar'}</a>${usar}</div>`;
  }
  function seloEst(a) {
    return a.e === 2 ? '<span class="selo">Estacionamento grátis</span>' : a.e === 1 ? '<span class="selo aviso">Estacionamento na rua</span>' : '<span class="selo cinza">Sem estacionamento</span>';
  }
  function popPoi(p) {
    const noPlano = S && S.B.some(b => b.d.some(d => d.includes(p.id)));
    const av = avisoVale(p) ? `<p class="nota">⚠️ ${esc(p.w)}</p>` : '';
    const bt = !S ? '' : noPlano ? '<p><span class="selo">Já está no seu plano</span></p>'
      : `<div class="pop-acoes"><button class="btn ouro peq" data-acao="addPoi" data-id="${p.id}">Pôr no meu plano</button></div>`;
    return `<h4>⭐ ${esc(p.n)}</h4><p><b>${fmtH(p.h)}</b> · ${MOMENTO[p.m]} · ${esc(ZONA[p.z].n)}</p><p>${esc(p.d)}</p>${av}<p class="nota">${pertoHTML(p)}</p>${bt}`;
  }
  function popRec(x) {
    return `<h4>🍽️ ${esc(x[2])}</h4>${x[3] ? `<p>${esc(x[3])}</p>` : ''}<p><span class="selo cinza">Dica Your Key</span></p>`;
  }
  function popAviso(a) {
    return `<h4>⚠️ ${esc(a.n)}</h4><p>${esc(a.d)}</p><p class="nota">Conta para: ${a.ws === 0 ? 'todas as autocaravanas' : a.ws === 1 ? 'autocaravanas a partir de 6 m' : 'autocaravanas com mais de 7,5 m'}.</p>`;
  }

  function construirCamadas() {
    for (const c of CAMADAS) { if (camada[c.k]) map.removeLayer(camada[c.k]); }
    const t = tamanho();
    camada.agua = grupo(COR.agua, '💧');
    D.agua.forEach(x => camada.agua.addLayer(L.marker([x[0], x[1]], { icon: pin('💧', COR.agua) }).bindPopup(() => popAgua(x))));
    camada.wc = grupo(COR.wc, '🚻');
    D.wc.filter(x => !so24() || classeHorario(x[3]) > 0).forEach(x => camada.wc.addLayer(L.marker([x[0], x[1]], { icon: pin(classeHorario(x[3]) === 2 ? '24' : '🚻', COR.wc, classeHorario(x[3]) === 2 ? 'num' : '') }).bindPopup(() => popWc(x))));
    camada.duches = grupo(COR.duches, '🚿');
    D.duches.filter(x => !so24() || classeHorario(x[3]) > 0).forEach(x => camada.duches.addLayer(L.marker([x[0], x[1]], { icon: pin('🚿', COR.duches) }).bindPopup(() => popDuche(x))));
    camada.parques = grupo(COR.parques, 'P');
    D.parques.filter(x => !soCabe() || x[3] >= t).forEach(x => camada.parques.addLayer(L.marker([x[0], x[1]], { icon: pin('🅿️', COR.parques) }).bindPopup(() => popParque(x))));
    camada.aloj = L.layerGroup();
    D.aloj.forEach(a => { marcadorAloj[a.id] = L.marker([a.lat, a.lng], { icon: pin('🏠', COR.aloj) }).bindPopup(() => popAloj(a), { maxWidth: 260 }); camada.aloj.addLayer(marcadorAloj[a.id]); });
    camada.pois = L.layerGroup();
    D.pois.forEach(p => { marcadorPoi[p.id] = L.marker([p.lat, p.lng], { icon: pin('⭐', COR.pois) }).bindPopup(() => popPoi(p), { maxWidth: 280 }); camada.pois.addLayer(marcadorPoi[p.id]); });
    camada.recs = grupo(COR.recs, '🍽️');
    D.recs.forEach(x => camada.recs.addLayer(L.marker([x[0], x[1]], { icon: pin('🍽️', COR.recs) }).bindPopup(() => popRec(x))));
    camada.avisos = L.layerGroup();
    D.avisos.filter(a => a.ws <= t).forEach(a => camada.avisos.addLayer(L.marker([a.lat, a.lng], { icon: pin('⚠️', COR.avisos) }).bindPopup(() => popAviso(a))));
    for (const c of CAMADAS) if (visivel[c.k]) camada[c.k].addTo(map);
    renderCamadas();
  }
  function contagem(k) {
    const t = tamanho();
    if (k === 'wc') return D.wc.filter(x => !so24() || classeHorario(x[3]) > 0).length;
    if (k === 'duches') return D.duches.filter(x => !so24() || classeHorario(x[3]) > 0).length;
    if (k === 'parques') return D.parques.filter(x => !soCabe() || x[3] >= t).length;
    if (k === 'avisos') return D.avisos.filter(a => a.ws <= t).length;
    return D[k].length;
  }
  function renderCamadas() {
    $('#camadas').innerHTML = CAMADAS.map(c => `<label><input type="checkbox" data-camada="${c.k}" ${visivel[c.k] ? 'checked' : ''}> ${c.g} ${c.l} <small>${contagem(c.k)}</small></label>`).join('');
    $('#legenda').innerHTML = `<h3>Como ler o mapa</h3><ul>
      <li>${'💧'} Bicas, fontanários e pontos de água</li>
      <li>${'🚻'} Casas de banho públicas (o marcador com o número 24 indica que estão abertas 24 horas)</li>
      <li>${'🚿'} Duches de praia e balneários</li>
      <li>${'🅿️'} Parques grátis onde cabe a sua autocaravana (${esc(TAMANHOS[tamanho()].l.toLowerCase())})</li>
      <li>${'🏠'} Alojamentos Your Key, para dormir com conforto</li>
      <li>${'⚠️'} Estradas difíceis para o tamanho da sua autocaravana</li></ul>
      <p class="nota">Os números nos círculos dizem quantos pontos há nessa zona. Aproxime o mapa para os ver um a um.</p>`;
  }
  function mostrarCamada(k, on) {
    visivel[k] = on;
    if (on) camada[k].addTo(map); else map.removeLayer(camada[k]);
  }
  const PRESET = {
    planear: { avisos: 1 },
    mapa: { agua: 1, wc: 1, duches: 1, parques: 1, aloj: 1 },
    explorar: { pois: 1, avisos: 1 },
    aluguer: { aloj: 1 },
  };

  // camada do plano
  let camadaPlano = L.layerGroup().addTo(map);
  function desenharPlano(ajustar) {
    camadaPlano.clearLayers();
    if (!S) return;
    const pts = [];
    const metas = metasDias();
    S.B.forEach((b, bi) => {
      const z = ZONA[b.z], a = ALOJ[b.yk];
      const onde = a || z;
      const m = L.marker([onde.lat, onde.lng], { icon: pin(String(bi + 1), COR.base, 'grande base num'), zIndexOffset: 1000 })
        .bindPopup(a ? () => popAloj(a) : `<h4>Base ${bi + 1}: ${esc(z.n)}</h4><p>${b.n} noite${b.n > 1 ? 's' : ''}</p>`, { maxWidth: 260 });
      camadaPlano.addLayer(m); pts.push([onde.lat, onde.lng]);
    });
    metas.forEach(m => {
      S.B[m.bi].d[m.di].forEach(id => {
        const p = POI[id];
        camadaPlano.addLayer(L.marker([p.lat, p.lng], { icon: pin('D' + (m.k + 1), COR.pois, 'num') }).bindPopup(() => popPoi(p), { maxWidth: 280 }));
        pts.push([p.lat, p.lng]);
      });
    });
    if (ajustar && pts.length) map.fitBounds(pts, { padding: [30, 30], animate: false });
  }

  // ---------- formulário ----------
  function renderFormulario() {
    $('#chipsInt').innerHTML = INTERESSES.map(x => `<button type="button" class="chip" data-int="${x.k}" aria-pressed="${UI.i.has(x.k)}">${x.g} ${x.l}</button>`).join('');
    $('#segRitmo').innerHTML = RITMOS.map((x, i) => `<button type="button" data-ritmo="${i}" aria-pressed="${UI.r === i}">${x.l}<small>${x.d}</small></button>`).join('');
    $('#segTam').innerHTML = TAMANHOS.map((x, i) => `<button type="button" data-tam="${i}" aria-pressed="${UI.t === i}">${x.l}<small>${x.d}</small></button>`).join('');
    $('#segBases').innerHTML = ['Auto', 1, 2, 3, 4, 5].map((x, i) => `<button type="button" data-nb="${i}" aria-pressed="${UI.nb === i}">${x}</button>`).join('');
    $('#chipsZonas').innerHTML = D.zonas.filter(z => z.id !== 'ps').map(z => `<button type="button" class="chip" data-zona="${z.id}" aria-pressed="${UI.zs.has(z.id)}">${esc(z.n)} <small>(${esc(z.base)})</small></button>`).join('');
    $('#notaRitmo').textContent = 'O tempo por dia inclui as viagens de estrada entre sítios.';
  }
  function lerFormulario() {
    const f = $('#form');
    let s = f.ini.value, e = f.fim.value;
    if (!s || !e) return null;
    if (difDias(s, e) < 1) { toast('A partida tem de ser depois da chegada.'); return null; }
    if (difDias(s, e) > 30) { toast('Para este protótipo o máximo são 30 noites.'); return null; }
    return {
      s, e, a: Math.max(1, +f.a.value || 2), c: Math.max(0, +f.c.value || 0), r: UI.r, t: UI.t,
      i: [...UI.i], ps: f.ps.checked, nb: UI.nb, zs: [...UI.zs],
    };
  }
  function preencherFormulario() {
    if (!S) return;
    const f = $('#form');
    f.ini.value = S.s; f.fim.value = addDias(S.s, totalNoites()); f.a.value = S.a; f.c.value = S.c; f.ps.checked = S.ps;
    UI.i = new Set(S.i); UI.r = S.r; UI.t = S.t; UI.nb = S.nb; UI.zs = new Set(S.zs);
    renderFormulario();
  }

  // ---------- plano ----------
  function renderPlano() {
    const el = $('#plano');
    $('.hero').hidden = !!S;
    if (!S) { el.innerHTML = ''; $('#form').hidden = false; return; }
    $('#form').hidden = true;
    const N = totalNoites(), metas = metasDias(), fim = addDias(S.s, N), hDia = RITMOS[S.r].h;
    const noPlano = new Set(S.B.flatMap(b => b.d.flat()));
    const emExtras = new Set(S.B.flatMap(b => b.x));
    const outros = Object.fromEntries(S.B.map((b, bi) => [bi, []]));
    for (const p of D.pois) {
      if (noPlano.has(p.id) || emExtras.has(p.id)) continue;
      let best = -1, bt = Infinity;
      S.B.forEach((b, bi) => { const t = tv('Z' + b.z, p.id); if (t != null && t < bt) { bt = t; best = bi; } });
      if (best >= 0 && bt <= 75) outros[best].push(p.id);
    }
    let recTotal = 1;
    const recBase = S.B.map(b => { const r = Math.max(1, Math.ceil(necessidade(b.z, [...b.d.flat(), ...b.x]) / hDia - 0.15)); recTotal += r; return r; });
    const dias = N + 1, pct = Math.min(100, Math.round(dias / recTotal * 100));
    const vistos = new Set(); // cada festa aparece só no primeiro dia em que calha
    const opcoesDias = metas.map(m => `<option value="${m.bi}.${m.di}">Dia ${m.k + 1} · ${dia(m.data)}</option>`).join('');

    let h = `<div class="cartao">
      <h2>O seu plano</h2>
      <div class="resumo">
        <span>📅 ${fmtCurta.format(parseISO(S.s))} a ${fmtCurta.format(parseISO(fim))}</span>
        <span>${dias} dias · ${N} noites</span><span>${S.B.length} base${S.B.length > 1 ? 's' : ''}</span>
        <span>Ritmo ${RITMOS[S.r].l.toLowerCase()}</span><span>${TAMANHOS[S.t].l}</span>
        <span>${S.a} adulto${S.a > 1 ? 's' : ''}${S.c ? ` · ${S.c} criança${S.c > 1 ? 's' : ''}` : ''}</span>
      </div>
      <div class="reco">${recTotal > dias
        ? `Para ver com calma tudo o que escolheu recomendamos <b>${recTotal} dias</b>. Tem ${dias}: o que não couber fica em "Mais sítios", em cada base.`
        : `Para o que escolheu recomendamos <b>${recTotal} dias</b>. Tem ${dias}, por isso há tempo de sobra para descansar ou acrescentar sítios.`}
        <div class="medidor" title="dias que tem / dias recomendados"><i class="${recTotal > dias ? 'mais' : ''}" style="width:${pct}%"></i></div></div>
      <div class="dormir-aviso"><b>Onde dormir:</b> na Madeira não há parques de autocaravanas. Em cada base sugerimos um alojamento Your Key com estacionamento. Os parques grátis do mapa são para estacionar durante o dia.</div>
      <h4>A ter em conta nas suas datas</h4>
      <ul class="alertas">${alertasViagem(S.s, N, S.B.some(b => b.z === 'ps')).map(a => `<li><span>${a[0]}</span><span>${esc(a[1])}</span></li>`).join('')}</ul>
    </div>`;

    S.B.forEach((b, bi) => {
      const z = ZONA[b.z], Z = 'Z' + b.z, [ini, sai] = noitesDaBase(bi);
      const opcs = alojDaZona(b.z, pessoas());
      const a = ALOJ[b.yk];
      const diasBase = metas.filter(m => m.bi === bi);
      h += `<article class="cartao base" data-bi="${bi}">
        <div class="base-cab"><span class="num">${bi + 1}</span>
          <h3>${esc(z.n)}<small>Base em ${esc(z.base)} · ${fmtCurta.format(parseISO(ini))} a ${fmtCurta.format(parseISO(sai))}</small></h3>
          <div class="noites"><button data-acao="noite" data-bi="${bi}" data-d="-1" ${b.n <= 1 ? 'disabled' : ''} aria-label="Menos uma noite">−</button>${b.n} noite${b.n > 1 ? 's' : ''}<button data-acao="noite" data-bi="${bi}" data-d="1" aria-label="Mais uma noite">+</button></div>
        </div>
        <p class="recobase">Para o que escolheu nesta zona recomendamos <b>${recBase[bi]} dia${recBase[bi] > 1 ? 's' : ''}</b>.</p>
        <h4>Onde dormir</h4>
        ${a ? `<div class="aloj">${a.f[0] ? `<img src="${esc(a.f[0])}" alt="" loading="lazy">` : '<span></span>'}
          <div><h4>${esc(a.n)}</h4><div class="nota">${esc(a.c)} · até ${a.g} hóspedes · desde ${a.p} € / noite</div>${seloEst(a)}${a.g < pessoas() ? '<span class="selo aviso">Pequeno para o grupo</span>' : ''}
          <div class="acoes"><a class="btn ouro peq" href="${esc(linkReserva(a, ini, sai))}" target="_blank" rel="noopener">Reservar ${b.n} noite${b.n > 1 ? 's' : ''}</a>
          <a class="btn peq" href="${esc(linkCasa(a))}" target="_blank" rel="noopener">Fotos</a>
          <button class="btn peq" data-acao="verAloj" data-id="${a.id}">Ver no mapa</button></div></div></div>`
          : '<p class="nota">Ainda não temos alojamento nesta zona. Fale connosco e ajudamos a encontrar.</p>'}
        ${opcs.length > 1 ? `<div class="trocar">Outras opções: <select data-acao="trocarAloj" data-bi="${bi}">${opcs.map(o => `<option value="${o.id}" ${o.id === b.yk ? 'selected' : ''}>${esc(o.n)} · ${o.p} € · ${o.e === 2 ? 'parque grátis' : o.e === 1 ? 'na rua' : 'sem parque'}</option>`).join('')}</select></div>` : ''}`;

      diasBase.forEach(m => {
        const its = b.d[m.di];
        const ref = ALOJ[b.yk] || z;
        const [nas, por] = sol(m.data, ref);
        const usado = its.reduce((s, id) => s + POI[id].h, 0) + rotaH(Z, its, Z) + m.viagem;
        const cap = m.orc + m.viagem;
        const ev = eventos(m.data).filter(e => !vistos.has(e[1]) && vistos.add(e[1]));
        h += `<section class="dia">
          <div class="dia-cab"><h4>Dia ${m.k + 1} · ${dia(m.data)}</h4>${m.tipo ? `<span class="tipo">${m.tipo}</span>` : ''}</div>
          <div class="sol">🌅 ${nas} · 🌇 ${por}${m.viagem ? ` · ${m.tipo.startsWith('Dia de ferry') ? '⛴️ ferry' : '🚐 viagem'} de ${fmtH(m.viagem)}` : ''}${m.k === 0 ? ' · levantar a autocaravana' : ''}</div>
          <div class="uso"><span>${fmtH(usado)} ocupadas de ${fmtH(cap)}</span><span>${usado > cap + 0.3 ? '⚠️ dia cheio' : ''}</span></div>
          <div class="medidor"><i class="${usado > cap + 0.3 ? 'mais' : ''}" style="width:${Math.min(100, usado / Math.max(cap, 0.5) * 100)}%"></i></div>
          ${ev.length ? `<ul class="alertas">${ev.map(e => `<li><span>${e[0]}</span><span>${esc(e[2])}</span></li>`).join('')}</ul>` : ''}
          ${its.length ? `<ol class="itens">${its.map((id, j) => {
            const p = POI[id];
            return `<li class="item"><span class="ord">${j + 1}</span>
              <span class="nome" data-acao="focoPoi" data-id="${id}">${esc(p.n)}</span><span class="h">${fmtH(p.h)} · ${MOMENTO[p.m].toLowerCase()}</span>
              <span class="perto">${pertoHTML(p)}</span>
              ${avisoVale(p) ? `<span class="avisov">⚠️ ${esc(p.w)}</span>` : ''}
              <div class="ctrl">
                <button data-acao="subir" data-bi="${bi}" data-di="${m.di}" data-j="${j}" ${j === 0 ? 'disabled' : ''} aria-label="Subir">↑</button>
                <button data-acao="descer" data-bi="${bi}" data-di="${m.di}" data-j="${j}" ${j === its.length - 1 ? 'disabled' : ''} aria-label="Descer">↓</button>
                <select data-acao="mover" data-bi="${bi}" data-di="${m.di}" data-id="${id}" aria-label="Mudar de dia"><option value="">Mudar de dia</option>${opcoesDias}</select>
                <button data-acao="tirar" data-bi="${bi}" data-di="${m.di}" data-id="${id}">Tirar</button>
              </div></li>`;
          }).join('')}</ol>` : `<p class="vazio">${m.tipo.includes('artida') ? 'Dia de devolver a autocaravana. Aproveite a manhã perto da base.' : 'Dia livre. Descanse ou junte um sítio da lista abaixo.'}</p>`}
        </section>`;
      });

      const extra = b.x, out = outros[bi];
      const linhaPor = id => `<li><span><b>${esc(POI[id].n)}</b> <small>${fmtH(POI[id].h)}</small></span>
        <select data-acao="por" data-id="${id}" data-de="${bi}"><option value="">Pôr no dia...</option>${opcoesDias}</select></li>`;
      if (extra.length || out.length) {
        h += `<details class="mais"><summary>Mais sítios perto desta base (${extra.length + out.length})</summary>
          ${extra.length ? `<p class="nota">Do que escolheu, sem tempo nos dias desta base:</p><ul>${extra.map(linhaPor).join('')}</ul>` : ''}
          ${out.length ? `<p class="nota">Outros sítios aqui perto:</p><ul>${out.map(linhaPor).join('')}</ul>` : ''}</details>`;
      }
      const recs = D.recs.map(x => [km(ref2(b), { lat: x[0], lng: x[1] }), x]).filter(r => r[0] < 8).sort((p, q) => p[0] - q[0]).slice(0, 5);
      if (recs.length) {
        h += `<details class="mais"><summary>Dicas Your Key para comer perto (${recs.length})</summary><ul>${recs.map(r => `<li><span><b>${esc(r[1][2])}</b> <small>${esc(r[1][3])}</small></span><small>${fmtDist(r[0])}</small></li>`).join('')}</ul></details>`;
      }
      h += `<div class="pop-acoes" style="margin-top:.6rem">
        <button class="btn link" data-acao="refazer" data-bi="${bi}">Reorganizar os dias desta base</button>
        ${S.B.length > 1 ? `<button class="btn link" data-acao="tirarBase" data-bi="${bi}">Tirar esta base</button>` : ''}</div>
      </article>`;
    });

    const livres = D.zonas.filter(z => !S.B.some(b => b.z === z.id) && (z.id !== 'ps' || totalNoites() >= 3));
    h += `<div class="cartao">
      ${livres.length ? `<label class="form">Acrescentar uma base em <select data-acao="porBase"><option value="">escolher zona...</option>${livres.map(z => `<option value="${z.id}">${esc(z.n)} (${esc(z.base)})</option>`).join('')}</select></label>
      <p class="nota">Acrescentar ou tirar uma base refaz a distribuição dos dias.</p>` : ''}
      <div class="acoes-plano">
        <button class="btn ouro" data-acao="partilhar">Link e QR para o telemóvel</button>
        <button class="btn" data-acao="imprimir">Imprimir ou PDF</button>
        <button class="btn" data-acao="editar">Mudar preferências</button>
        <button class="btn" data-acao="irAluguer">Pedir autocaravana</button>
      </div>
      <button class="btn link" data-acao="novo">Começar um plano novo</button>
    </div>`;
    el.innerHTML = h;
  }
  function ref2(b) { return ALOJ[b.yk] || ZONA[b.z]; }

  function atualizar(ajustarMapa) {
    renderPlano();
    desenharPlano(ajustarMapa);
    guardar();
  }

  // ---------- explorar ----------
  function renderExplorar() {
    const hDia = 7;
    let totMad = 0, totPS = 0;
    const cartoes = D.zonas.map(z => {
      const ps = D.pois.filter(p => p.z === z.id).sort((a, b) => (TOP.has(b.id) - TOP.has(a.id)) || b.h - a.h);
      const nec = necessidade(z.id, ps.map(p => p.id));
      const diasZ = Math.max(1, Math.round(nec / hDia * 2) / 2);
      if (z.id === 'ps') totPS += diasZ; else totMad += diasZ;
      return `<article class="cartao zona"><h3>${esc(z.n)} <small>${String(diasZ).replace('.', ',')} dia${diasZ > 1 ? 's' : ''}</small></h3>
        <p class="nota">Base sugerida: ${esc(z.base)}. ${alojDaZona(z.id, 2).length} alojamento${alojDaZona(z.id, 2).length === 1 ? '' : 's'} Your Key nesta zona.</p>
        <ul>${ps.map(p => `<li data-acao="focoPoi" data-id="${p.id}"><b>${esc(p.n)}</b><span>${fmtH(p.h)}</span></li>`).join('')}</ul></article>`;
    });
    $('#explorarIntro').innerHTML = `Para ver tudo com calma recomendamos cerca de <b>${Math.round(totMad)} dias na Madeira</b> e <b>${totPS} no Porto Santo</b>, a 7 horas por dia. Ao lado de cada zona está o tempo que ela merece; ao lado de cada sítio, o tempo para o visitar. Toque num sítio para o ver no mapa.`;
    $('#zonas').innerHTML = cartoes.join('');
  }

  // ---------- aluguer ----------
  const FROTA = [
    { t: 0, n: 'Campervan', d: '2 a 3 pessoas · até 6 m', txt: 'A mais fácil de conduzir nas estradas estreitas da ilha.', p: 85 },
    { t: 1, n: 'Perfilada', d: '4 pessoas · 6 a 7,5 m', txt: 'Mais espaço e casa de banho a bordo. Algumas estradas de serra pedem cuidado.', p: 115 },
    { t: 2, n: 'Capuchinha', d: '5 a 6 pessoas · mais de 7,5 m', txt: 'Para famílias. Na Madeira convém planear bem por onde passar.', p: 145 },
  ];
  function desenhoCarro(t) {
    const L_ = [92, 100, 106][t], cap = t === 2;
    return `<svg viewBox="0 0 110 70" aria-hidden="true"><rect x="${(110 - L_) / 2}" y="${cap ? 14 : 20}" width="${L_}" height="${cap ? 36 : 30}" rx="8" fill="#F6F4EF" stroke="#0B323A" stroke-width="3"/>
      ${cap ? `<rect x="${(110 - L_) / 2 + L_ - 30}" y="6" width="30" height="12" rx="5" fill="#F6F4EF" stroke="#0B323A" stroke-width="3"/>` : ''}
      <rect x="${(110 - L_) / 2 + 8}" y="${cap ? 22 : 27}" width="22" height="12" rx="3" fill="#C9A45C"/><rect x="${(110 - L_) / 2 + 36}" y="${cap ? 22 : 27}" width="18" height="12" rx="3" fill="#C9A45C"/>
      <line x1="${(110 - L_) / 2}" y1="${cap ? 42 : 42}" x2="${(110 - L_) / 2 + L_}" y2="42" stroke="#557379" stroke-width="3"/>
      <circle cx="30" cy="54" r="8" fill="#0B323A"/><circle cx="${t ? 84 : 80}" cy="54" r="8" fill="#0B323A"/></svg>`;
  }
  function renderAluguer() {
    const t = tamanho();
    $('#frota').innerHTML = FROTA.map(f => `<article class="cartao carro" data-acao="escolherCarro" data-t="${f.t}" aria-pressed="${f.t === t}">${desenhoCarro(f.t)}
      <div><h3>${f.n}</h3><div class="nota">${f.d}</div><p>${f.txt}</p><div class="preco">desde ${f.p} € / dia <small>(exemplo)</small></div></div></article>`).join('');
    $('#orcTipo').innerHTML = FROTA.map(f => `<option value="${f.t}" ${f.t === t ? 'selected' : ''}>${f.n} (${TAMANHOS[f.t].d})</option>`).join('');
    const f = $('#orc');
    if (S) { f.ini.value = S.s; f.fim.value = addDias(S.s, totalNoites()); f.p.value = pessoas(); }
    else if (!f.ini.value) { f.ini.value = $('#form').ini.value; f.fim.value = $('#form').fim.value; }
    f.link.closest('label').hidden = !S;
  }
  async function pedirOrcamento(via) {
    const f = $('#orc');
    if (!f.ini.value || !f.fim.value) { toast('Indique as datas.'); return; }
    const fr = FROTA[+f.tipo.value];
    const nd = difDias(f.ini.value, f.fim.value);
    const linhas = [
      'Olá Your Key! Gostava de um orçamento para alugar uma autocaravana.',
      `Tipo: ${fr.n} (${TAMANHOS[fr.t].d})`,
      `Datas: ${fmtNum.format(parseISO(f.ini.value))} a ${fmtNum.format(parseISO(f.fim.value))} (${nd} dia${nd === 1 ? '' : 's'})`,
      `Pessoas: ${f.p.value}`,
      `Levantar em: ${f.onde.value}`,
    ];
    if (f.notas.value.trim()) linhas.push(`Notas: ${f.notas.value.trim()}`);
    if (S && f.link.checked) linhas.push(`O meu plano: ${await linkPlano()}`);
    const txt = linhas.join('\n');
    if (via === 'wa') window.open(`https://wa.me/${CONTACTO.wa}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
    else location.href = `mailto:${CONTACTO.mail}?subject=${encodeURIComponent('Orçamento de autocaravana')}&body=${encodeURIComponent(txt)}`;
  }

  // ---------- separadores e telemóvel ----------
  const telemovel = () => matchMedia('(max-width: 860px)').matches;
  const MADEIRA = [[32.63, -17.27], [32.87, -16.66]];
  function abrirMapa(on) {
    document.body.classList.toggle('com-mapa', on);
    setTimeout(() => {
      map.invalidateSize();
      // no telemóvel o mapa esteve escondido (tamanho zero): enquadra-o na primeira vez que abre
      if (on && !abrirMapa.feito) { abrirMapa.feito = true; if (S && UI.tab === 'planear') desenharPlano(true); else map.fitBounds(MADEIRA, { animate: false }); }
    }, 60);
  }
  function irPara(tab) {
    UI.tab = tab; document.body.dataset.tab = tab;
    $$('.tabs button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    $$('.vista').forEach(v => (v.hidden = v.dataset.vista !== tab));
    const pre = PRESET[tab] || {};
    for (const c of CAMADAS) mostrarCamada(c.k, !!pre[c.k]);
    if (tab === 'planear') { if (!map.hasLayer(camadaPlano)) camadaPlano.addTo(map); desenharPlano(!!S); } else map.removeLayer(camadaPlano);
    if (tab === 'mapa' || tab === 'explorar' || (tab === 'planear' && !S)) map.fitBounds(MADEIRA, { animate: false });
    if (tab === 'explorar') renderExplorar();
    if (tab === 'aluguer') renderAluguer();
    renderCamadas();
    $('#painel').scrollTop = 0;
    if (tab === 'mapa' && telemovel()) abrirMapa(true);
  }
  function focar(lat, lng, marcador, zoom = 14) {
    if (telemovel()) abrirMapa(true);
    setTimeout(() => {
      map.setView([lat, lng], zoom, { animate: false });
      if (marcador) {
        if (!map.hasLayer(marcador)) { L.popup({ maxWidth: 280 }).setLatLng([lat, lng]).setContent(marcador.getPopup().getContent()).openOn(map); }
        else marcador.openPopup();
      }
    }, telemovel() ? 120 : 0);
  }
  function focarPoi(id) {
    const p = POI[id];
    const popup = L.popup({ maxWidth: 280 }).setLatLng([p.lat, p.lng]).setContent(popPoi(p));
    if (telemovel()) abrirMapa(true);
    setTimeout(() => { map.setView([p.lat, p.lng], 13, { animate: false }); popup.openOn(map); }, telemovel() ? 120 : 0);
  }

  // ---------- acções ----------
  function acao(el, ev) {
    const a = el.dataset.acao, bi = +el.dataset.bi, di = +el.dataset.di, id = el.dataset.id;
    switch (a) {
      case 'noite': {
        const b = S.B[bi]; b.n = Math.max(1, b.n + +el.dataset.d);
        normalizar(); arrumarExtras(bi); atualizar(); toast(`A viagem passa a ter ${totalNoites()} noites, até ${dia(addDias(S.s, totalNoites()))}.`); break;
      }
      case 'subir': case 'descer': {
        const its = S.B[bi].d[di], j = +el.dataset.j, k = a === 'subir' ? j - 1 : j + 1;
        [its[j], its[k]] = [its[k], its[j]]; atualizar(); break;
      }
      case 'mover': case 'por': {
        if (!el.value) return;
        const [nb, nd] = el.value.split('.').map(Number);
        if (a === 'mover') S.B[bi].d[di] = S.B[bi].d[di].filter(x => x !== id);
        else S.B.forEach(b => (b.x = b.x.filter(x => x !== id)));
        S.B[nb].d[nd] = ordenarDia('Z' + S.B[nb].z, [...S.B[nb].d[nd], id]);
        atualizar(); break;
      }
      case 'tirar': S.B[bi].d[di] = S.B[bi].d[di].filter(x => x !== id); S.B[bi].x.unshift(id); atualizar(); break;
      case 'trocarAloj': S.B[bi].yk = +el.value; atualizar(); break;
      case 'usarAloj': S.B[bi].yk = +id; map.closePopup(); atualizar(); toast('Alojamento escolhido para a base ' + (bi + 1) + '.'); break;
      case 'verAloj': focar(ALOJ[id].lat, ALOJ[id].lng, marcadorAloj[id]); break;
      case 'focoPoi': focarPoi(id); break;
      case 'refazer': encher(bi, prioridade([...S.B[bi].d.flat(), ...S.B[bi].x])); atualizar(); toast('Dias da base ' + (bi + 1) + ' reorganizados.'); break;
      case 'tirarBase': {
        const zs = S.B.filter((_, i) => i !== bi).map(b => b.z);
        replanear(zs); toast('Base tirada. As noites e os sítios foram redistribuídos.'); break;
      }
      case 'porBase': {
        if (!el.value) return;
        replanear([...S.B.map(b => b.z), el.value]); toast('Base acrescentada. Os dias foram redistribuídos.'); break;
      }
      case 'addPoi': adicionarPoi(id); break;
      case 'partilhar': partilhar(); break;
      case 'imprimir': window.print(); break;
      case 'editar': preencherFormulario(); $('#form').hidden = false; $('#form').scrollIntoView({ behavior: 'smooth' }); break;
      case 'novo': S = null; try { localStorage.removeItem('ykm-plano'); } catch (e) { /* */ } history.replaceState(null, '', location.pathname); renderPlano(); desenharPlano(); break;
      case 'irAluguer': irPara('aluguer'); break;
      case 'escolherCarro': UI.t = +el.dataset.t; if (S) { S.t = UI.t; guardar(); renderPlano(); } renderFormulario(); construirCamadas(); renderAluguer(); break;
      default: return;
    }
    if (ev) ev.preventDefault();
  }
  function replanear(zs) {
    const ps = zs.includes('ps');
    const P = { s: S.s, e: addDias(S.s, totalNoites()), a: S.a, c: S.c, r: S.r, t: S.t, i: S.i, ps, nb: 0, zs: zs.filter(z => z !== 'ps') };
    planear(P); atualizar(true);
  }
  function adicionarPoi(id) {
    const p = POI[id];
    let best = -1, bt = Infinity;
    S.B.forEach((b, bi) => { const t = tv('Z' + b.z, id); if (t != null && t < bt) { bt = t; best = bi; } });
    if (best < 0) { toast('Para este sítio acrescente uma base no Porto Santo.'); return; }
    S.B.forEach(b => (b.x = b.x.filter(x => x !== id)));
    S.B[best].x.unshift(id); arrumarExtras(best);
    map.closePopup(); atualizar();
    const ficou = S.B[best].x.includes(id);
    toast(ficou ? `Sem tempo livre na base ${best + 1}: ${p.n} ficou em "Mais sítios".` : `${p.n} entrou no plano.`);
  }
  async function partilhar() {
    const url = await linkPlano();
    $('#linkPlano').value = url;
    let svg = '';
    for (const nivel of ['M', 'L']) {
      try { const qr = qrcode(0, nivel); qr.addData(url); qr.make(); svg = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); break; } catch (e) { svg = ''; }
    }
    $('#qr').innerHTML = svg || '<p class="nota">O plano é grande demais para um QR. Use o link.</p>';
    $('#dlgPartilha').showModal();
  }

  // ---------- ligar eventos ----------
  document.addEventListener('click', e => {
    const tab = e.target.closest('.tabs button'); if (tab) { irPara(tab.dataset.tab); return; }
    const chip = e.target.closest('[data-int]');
    if (chip) { const k = chip.dataset.int; UI.i.has(k) ? UI.i.delete(k) : UI.i.add(k); renderFormulario(); return; }
    const zc = e.target.closest('[data-zona]');
    if (zc) { const k = zc.dataset.zona; UI.zs.has(k) ? UI.zs.delete(k) : UI.zs.add(k); renderFormulario(); return; }
    const rt = e.target.closest('[data-ritmo]'); if (rt) { UI.r = +rt.dataset.ritmo; renderFormulario(); return; }
    const tm = e.target.closest('[data-tam]'); if (tm) { UI.t = +tm.dataset.tam; renderFormulario(); if (!S) construirCamadas(); return; }
    const nb = e.target.closest('[data-nb]'); if (nb) { UI.nb = +nb.dataset.nb; renderFormulario(); return; }
    const el = e.target.closest('[data-acao]');
    if (el && el.tagName !== 'SELECT') acao(el, e);
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.matches('select[data-acao]')) acao(el, e);
    if (el.matches('[data-camada]')) mostrarCamada(el.dataset.camada, el.checked);
    if (el.id === 'so24' || el.id === 'soCabe') construirCamadas();
  });
  $('#form').addEventListener('submit', e => {
    e.preventDefault();
    const P = lerFormulario(); if (!P) return;
    if (P.ps && difDias(P.s, P.e) < 3) toast('Com menos de 3 noites o Porto Santo fica de fora.');
    planear(P); construirCamadas(); atualizar(true);
    $('#plano').scrollIntoView({ behavior: 'smooth' });
  });
  $('#orc').addEventListener('submit', e => { e.preventDefault(); pedirOrcamento(e.submitter && e.submitter.dataset.via === 'mail' ? 'mail' : 'wa'); });
  $('#copiar').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#linkPlano').value); toast('Link copiado.'); }
    catch (e) { $('#linkPlano').select(); document.execCommand('copy'); toast('Link copiado.'); }
  });
  $('#fab').addEventListener('click', () => abrirMapa(true));
  $('#fecharMapa').addEventListener('click', () => abrirMapa(false));
  window.addEventListener('hashchange', async () => {
    if (await carregarDoLink()) { preencherFormulario(); construirCamadas(); irPara('planear'); renderPlano(); desenharPlano(true); }
  });

  // ---------- arranque ----------
  async function carregarDoLink() {
    const m = location.hash.match(/#p=([A-Za-z0-9_-]+)/);
    if (!m) return false;
    try { S = deCompacto(await descodificar(m[1])); normalizar(); return true; }
    catch (e) { toast('Não foi possível abrir este plano.'); return false; }
  }
  (async function arranque() {
    const hoje = new Date(), ini = iso(new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 30)));
    $('#form').ini.value = ini; $('#form').fim.value = addDias(ini, 7);
    renderFormulario();
    let tem = await carregarDoLink();
    if (!tem) {
      try { const g = JSON.parse(localStorage.getItem('ykm-plano') || 'null'); if (g && g.B) { S = g; normalizar(); tem = true; } } catch (e) { /* */ }
    }
    if (tem) preencherFormulario();
    construirCamadas();
    irPara('planear');
    renderPlano(); desenharPlano(true);
    if (tem) guardar();
  })();
})();
