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
  // ritmo = horas por dia a passear, de 3 a 16 (com 8 h de sono). Links antigos guardavam 0, 1 ou 2.
  const horas = r => (r >= 3 ? Math.min(16, r) : [5, 7, 9][r] ?? 7);
  const nomeRitmo = r => { const h = horas(r); return h <= 5 ? 'calmo' : h <= 8 ? 'normal' : h <= 11 ? 'intenso' : 'muito intenso'; };
  const NOITE_H = 1.5;
  // refeições: fora (restaurante sugerido) ou em casa / na autocaravana; preços por adulto, crianças a 60%
  const REFEICOES = [
    { k: 'p', l: 'Pequeno-almoço', g: '☕', fora: 7, casa: 3 },
    { k: 'a', l: 'Almoço', g: '🍽️', fora: 16, casa: 5 },
    { k: 'j', l: 'Jantar', g: '🍷', fora: 24, casa: 6 },
  ];
  const REF = Object.fromEntries(REFEICOES.map(r => [r.k, r]));
  const ALMOCO_H = 1; // o almoço fora conta no tempo do dia; pequeno-almoço e jantar ficam antes e depois dos passeios
  const refs = () => (S && S.ref != null ? S.ref : 'aj');
  const comidaDia = () => REFEICOES.reduce((t, r) => t + (refs().includes(r.k) ? r.fora : r.casa), 0) * (S.a + S.c * 0.6); // depois do pôr do sol ainda dá para um sítio na vila ou na cidade
  function luzH(isoDia, lat = 32.65) {
    const d0 = parseISO(isoDia), doy = Math.floor((d0 - Date.UTC(d0.getUTCFullYear(), 0, 1)) / DIA_MS) + 1;
    const g = 2 * Math.PI / 365 * (doy - 1), r = Math.PI / 180;
    const dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    return 2 * Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(dec)) - Math.tan(lat * r) * Math.tan(dec)) / r / 15;
  }
  // horas que contam para sítios num dia: as escolhidas, sem passar da luz do dia mais um bocado à noite
  const hEf = (r, isoDia) => Math.min(horas(r), luzH(isoDia) + NOITE_H);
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
  // valores de referência para a estimativa de gastos (exemplos para o protótipo)
  const PRECO = { aluguer: [85, 115, 145], consumo: [10, 12, 14], gasoleo: 1.6, kmh: 40, limpeza: 80, taxa: 2, comidaA: 35, comidaC: 20, ferryA: 60, ferryC: 30, ferryV: [140, 180, 220] };
  const SERRA = new Set(['pa', 'pr', 'at', 'es', 'en', 'sr', 'fn', 'rb', 'cv', 'lr', 'rf']);
  const COSTA_SUL = new Set(['fx', 'su', 'oe', 'le']);
  const eur = v => Math.round(v).toLocaleString('pt-PT') + ' €';
  const lista = a => (a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a[0] || '');
  const COR = { agua: '#2F80C1', wc: '#7A5AA6', duches: '#168F8F', parques: '#3D8B4F', aloj: '#B8913F', pois: '#D0573A', recs: '#B5487A', avisos: '#C98A00', base: '#0B323A' };

  // ---------- estado ----------
  let S = null; // o plano
  const uiInicial = () => ({ i: new Set(['natureza', 'miradouros', 'praias']), r: 7, t: 0, nb: 0, zs: new Set(), ref: new Set(['a', 'j']) });
  const UI = { ...uiInicial(), tab: 'planear', diaMapa: null }; // diaMapa: null mostra todos os dias no mapa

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
  // ids de pontos: Z zona, H casa (alojamento), A aeroporto, o resto são sítios
  const coord = id => id[0] === 'Z' ? ZONA[id.slice(1)] : id[0] === 'H' ? ALOJ[id.slice(1)] : id === 'A' ? AEROPORTO : POI[id];
  const pessoas = () => (S ? S.a + S.c : 2);
  const tamanho = () => (S ? S.t : UI.t);

  function toast(txt) {
    const t = $('#toast'); t.textContent = txt; t.hidden = false;
    clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 2800);
  }

  // ---------- tempos de estrada ----------
  // casas e aeroporto não estão na tabela: vão pelo ponto da tabela mais perto
  const cachePonto = {};
  function pontoTabela(id) {
    if (cachePonto[id]) return cachePonto[id];
    const c = coord(id);
    let best = null, bd = Infinity;
    for (const q of D.tempos.ids) { const cq = coord(q); if (cq && emPS(cq) === emPS(c)) { const d = km(c, cq); if (d < bd) { bd = d; best = q; } } }
    return (cachePonto[id] = [best, Math.round(bd * 1.5 / 35 * 60)]);
  }
  function tmin(a, b) {
    if (a === b) return 0;
    if (a[0] === 'H' || a === 'A') { const [q, m] = pontoTabela(a); if (q) { const r = tmin(q, b); return r == null ? null : r + m; } }
    else if (b[0] === 'H' || b === 'A') return tmin(b, a);
    // no Porto Santo não há tabela: as casas vão pela distância, como os outros pontos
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
  // noites por base conforme o ritmo: calmo muda pouco, intenso muda mais
  function basesSugeridas(nMad, r) { const porBase = Math.max(2, 20 / horas(r)); return Math.max(1, Math.min(5, nMad, Math.round(nMad / porBase))); }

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
    if (!zs.length) zs = escolherBases(Math.min(P.nb || basesSugeridas(nMad, P.r), nMad, 7), mad, P.t);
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
    const hDia = hEf(P.r, P.s);
    const nec = Object.fromEntries(zs.map(z => [z, necessidade(z, porBase[z].map(x => x.p.id)) / hDia]));
    // cada base fica com pelo menos ~60% da sua parte, para não haver bases de uma noite só
    const nbMad = zs.filter(z => z !== 'ps').length, minimo = Math.max(1, Math.round(nMad / nbMad * 0.6));
    const noites = Object.fromEntries(zs.map(z => [z, z === 'ps' ? 2 : minimo]));
    let resto = N - Object.values(noites).reduce((a, b) => a + b, 0);
    while (resto > 0) {
      let best = zs[0], bv = -Infinity;
      for (const z of zs) { const v = nec[z] - noites[z]; const vv = v > 0 ? v : -noites[z] / Math.max(0.1, nec[z]) - 100; if (vv > bv) { bv = vv; best = z; } }
      noites[best]++; resto--;
    }

    S = {
      v: 1, s: P.s, a: P.a, c: P.c, r: P.r, t: P.t, i: ints.slice(), ps: !!P.ps, nb: P.nb || 0, zs: (P.zs || []).slice(), o: P.o || 0, al: P.al !== false, ref: P.ref ?? 'aj',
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
    const out = []; let k = 0;
    S.B.forEach((b, bi) => {
      b.d.forEach((_, di) => {
        const hDia = hEf(S.r, addDias(S.s, k));
        const ult = bi === S.B.length - 1 && di === b.d.length - 1;
        let tipo = '', orc = hDia, viagem = 0;
        if (k === 0) { tipo = 'Chegada'; orc = hDia * 0.5; }
        else if (di === 0) {
          const ant = S.B[bi - 1].z;
          if (b.z === 'ps' || ant === 'ps') { tipo = 'Dia de ferry'; viagem = FERRY_H; }
          else { tipo = 'Mudança de casa'; viagem = (tv('Z' + ant, 'Z' + b.z) || 0) / 60; }
          orc = Math.max(1, hDia - viagem);
        }
        if (ult && k > 0) { tipo = tipo ? tipo + ' e partida' : 'Partida'; orc = Math.min(orc, hDia * 0.4); }
        const almoco = refs().includes('a') && k > 0 && orc >= 3 ? ALMOCO_H : 0;
        orc -= almoco;
        out.push({ bi, di, k, data: addDias(S.s, k), tipo, orc, viagem, almoco });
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

  // ---------- ordem do dia: menos estrada, almoço à hora certa, nascer e pôr do sol no sítio certo ----------
  const hm = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
  const ALMOCO = '·almoço';
  // de onde sai e onde acaba o dia, para os tempos (o aeroporto não está na tabela: Machico fica a 10 minutos)
  function pontasDia(m) {
    const b = S.B[m.bi], casa = i => (ALOJ[S.B[i].yk] ? 'H' + S.B[i].yk : 'Z' + S.B[i].z);
    let sai = m.k === 0 ? 'A' : m.di === 0 ? casa(m.bi - 1) : casa(m.bi);
    const ferry = emPS(coord(sai)) !== (b.z === 'ps');
    if (ferry) sai = casa(m.bi); // no dia do ferry os sítios começam já na outra ilha
    return { sai, fim: m.tipo.includes('artida') ? 'A' : casa(m.bi), t0: (m.k === 0 ? 14 * 60 : 9 * 60) + (ferry ? FERRY_H * 60 : 0) };
  }
  // custo de uma sequência (ids e ALMOCO): minutos de estrada mais castigos por horas mal postas
  function simular(m, seq, P, nas, por) {
    let t = P.t0, cur = P.sai, custo = 0, almocou = false;
    const ultimo = seq.reduce((u, x, i) => (x === ALMOCO ? u : i), -1);
    seq.forEach((id, j) => {
      if (id === ALMOCO) { custo += Math.max(0, 12 * 60 - t) + Math.max(0, t - 14 * 60); t += ALMOCO_H * 60; almocou = true; return; }
      const p = POI[id], d = tv(cur, id) ?? 0;
      custo += d; t += d;
      if (p.m === 'nascer') { if (j === 0) t = nas; else custo += 600; }
      if (p.m === 'por') { t = Math.max(t, por - Math.min(p.h * 60, 45)); custo += Math.max(0, t - por) * 2 + (j < ultimo ? 600 : 0); }
      if (p.m === 'manha' && (almocou || t > 13 * 60)) custo += 30;
      if (p.m === 'tarde' && ((m.almoco && !almocou) || t < 12 * 60)) custo += 30;
      t += p.h * 60; cur = id;
    });
    const d = tv(cur, P.fim) ?? 0;
    custo += d; t += d;
    if (refs().includes('j') && t > 20.5 * 60) custo += (t - 20.5 * 60) / 2; // chegar a casa a tempo de jantar
    return custo;
  }
  // o melhor sítio para o almoço numa ordem dada: [custo, posição]
  function custoOrdem(m, ordem, P, nas, por) {
    if (!m.almoco) return [simular(m, ordem, P, nas, por), -1];
    let best = [Infinity, ordem.length];
    for (let s = 0; s <= ordem.length; s++) {
      const seq = ordem.slice(); seq.splice(s, 0, ALMOCO);
      const c = simular(m, seq, P, nas, por);
      if (c < best[0] - 1e-9) best = [c, s];
    }
    return best;
  }
  function contextoDia(m) {
    const [nas, por] = sol(m.data, ref2(S.B[m.bi])).map(hm);
    return [pontasDia(m), nas, por];
  }
  function posAlmoco(m, its) { const [P, nas, por] = contextoDia(m); return custoOrdem(m, its, P, nas, por)[1]; }
  function ordenarDia(bi, di, its) {
    const m = metasDias().find(x => x.bi === bi && x.di === di);
    if (!m || its.length < 2) return its.slice();
    const [P, nas, por] = contextoDia(m);
    let melhor = ordemInicial(P.sai, its), mc = custoOrdem(m, melhor, P, nas, por)[0];
    const prova = o => { const c = custoOrdem(m, o, P, nas, por)[0]; if (c < mc - 1e-9) { mc = c; melhor = o.slice(); return true; } return false; };
    if (its.length <= 7) {
      // todas as ordens (até 5040), começando pela ordem simples
      const a = melhor.slice(), n = a.length, c = new Array(n).fill(0);
      let i = 0;
      while (i < n) {
        if (c[i] < i) { const k = i % 2 ? c[i] : 0; [a[k], a[i]] = [a[i], a[k]]; prova(a); c[i]++; i = 0; } else { c[i] = 0; i++; }
      }
    } else {
      // dias muito cheios: vira troços da ordem enquanto houver ganho (2-opt)
      for (let ganhou = true; ganhou;) {
        ganhou = false;
        for (let i = 0; i < melhor.length - 1; i++) for (let j = i + 1; j < melhor.length; j++) {
          const o = [...melhor.slice(0, i), ...melhor.slice(i, j + 1).reverse(), ...melhor.slice(j + 1)];
          if (prova(o)) ganhou = true;
        }
      }
    }
    return melhor;
  }
  // outra casa muda o ponto de partida: volta a ordenar os dias dela e o primeiro dia da base seguinte
  function reordenarCasa(bi) {
    [bi, bi + 1].filter(i => S.B[i]).forEach(i => { S.B[i].d = S.B[i].d.map((its, di) => ordenarDia(i, di, its)); });
  }
  function ordemInicial(Z, its) {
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
  // e só há um nascer e um pôr do sol por dia
  const podeNoDia = (m, id, its) => !((m.k === 0 && POI[id].m === 'nascer') || (m.tipo.includes('artida') && POI[id].m === 'por'))
    && !((POI[id].m === 'nascer' || POI[id].m === 'por') && its.some(x => POI[x].m === POI[id].m));

  function encher(bi, lista) {
    const b = S.B[bi], Z = 'Z' + b.z, metas = metasDias().filter(m => m.bi === bi);
    b.d = b.d.map(() => []); b.x = [];
    const uso = metas.map(() => 0);
    for (const id of lista) {
      let best = -1, bc = Infinity;
      metas.forEach((m, i) => {
        const c = custoNoDia(Z, b.d[i], id);
        if (podeNoDia(m, id, b.d[i]) && uso[i] + c <= m.orc + 0.3 && c < bc - 1e-9) { best = i; bc = c; }
      });
      if (best < 0) b.x.push(id); else { b.d[best].push(id); uso[best] += bc; }
    }
    b.d = b.d.map((its, di) => ordenarDia(bi, di, its));
  }

  // tenta pôr os "mais sítios" de uma base nos dias com tempo livre, sem mexer no resto
  function arrumarExtras(bi) {
    const b = S.B[bi], Z = 'Z' + b.z, metas = metasDias().filter(m => m.bi === bi);
    const fica = [];
    for (const id of b.x) {
      let best = -1, bc = Infinity;
      metas.forEach((m, i) => {
        const c = custoNoDia(Z, b.d[i], id);
        if (podeNoDia(m, id, b.d[i]) && usoDia(Z, b.d[i]) + c <= m.orc + 0.3 && c < bc) { best = i; bc = c; }
      });
      if (best < 0) fica.push(id); else b.d[best] = ordenarDia(bi, best, [...b.d[best], id]);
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
      v: 1, s: S.s, a: S.a, c: S.c, r: S.r, t: S.t, ps: S.ps ? 1 : 0, nb: S.nb, o: S.o || 0, al: S.al === false ? 0 : 1, ref: refs(),
      i: S.i.map(k => INTERESSES.find(x => x.k === k).c).join(''), zs: S.zs.join(','),
      B: S.B.map(b => [b.z, b.n, b.yk, b.d.map(d => d.join('.')).join('|'), b.x.join('.')]),
    };
  }
  function deCompacto(o) {
    const ok = id => !!POI[id];
    const lista = s => (s ? s.split('.').filter(ok) : []);
    return {
      v: 1, s: o.s, a: +o.a || 2, c: +o.c || 0, r: horas(o.r == null ? 1 : +o.r), t: +o.t || 0, ps: !!o.ps, nb: +o.nb || 0, o: +o.o || 0, al: o.al == null ? true : !!o.al, ref: o.ref == null ? 'aj' : String(o.ref).replace(/[^paj]/g, ''),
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
  // o mapa fica preso ao arquipélago (Madeira, Porto Santo e Desertas)
  const map = L.map('map', { zoomControl: true, minZoom: 9, maxBounds: [[32.25, -17.75], [33.3, -15.95]], maxBoundsViscosity: 1 }).setView([32.76, -16.97], 10);
  const Centrar = L.Control.extend({
    options: { position: 'topleft' },
    onAdd() {
      const div = L.DomUtil.create('div', 'leaflet-bar centrar');
      div.innerHTML = '<a href="#" role="button" title="Centrar na Madeira" aria-label="Centrar na Madeira"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4" stroke="currentColor" stroke-width="2"/></svg></a>';
      L.DomEvent.disableClickPropagation(div);
      L.DomEvent.on(div.firstChild, 'click', e => { L.DomEvent.preventDefault(e); map.fitBounds([[32.63, -17.27], [32.87, -16.66]], { animate: true }); });
      return div;
    },
  });
  new Centrar().addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 19,
  }).addTo(map);

  // casas com forma de casa: com número nas bases do plano, com porta nos alojamentos do mapa
  function casaPin(num, grande) {
    const w = grande ? 38 : 30, h = grande ? 40 : 32;
    const cor = num == null ? COR.aloj : '#0B323A', fundo = num == null ? '#fff' : '#C9A45C';
    const dentro = num == null ? `<rect x="15.5" y="22" width="7" height="11" rx="1.2" fill="${COR.aloj}"/>`
      : `<text x="19" y="30.5" text-anchor="middle" font-family="Assistant,sans-serif" font-weight="700" font-size="14" fill="#0B323A">${num}</text>`;
    return L.divIcon({
      className: 'casa-pin',
      html: `<svg viewBox="0 0 38 40" width="${w}" height="${h}" aria-hidden="true"><rect x="25" y="4" width="5" height="9" fill="${fundo}" stroke="${cor}" stroke-width="2.4"/><path d="M19 2.5 35.5 16.5 32.5 16.5V35a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 35V16.5H2.5Z" fill="${fundo}" stroke="${cor}" stroke-width="2.6" stroke-linejoin="round"/>${dentro}</svg>`,
      iconSize: [w, h], iconAnchor: [w / 2, h], popupAnchor: [0, -h + 4],
    });
  }
  // sítio do plano: o ícone do sítio e um selo com o número (ordem no dia, ou D e o dia)
  function pinNum(p, num, escuro) {
    return L.divIcon({ className: '', html: `<div class="pin-num"><div class="pin" style="--c:${COR.pois}"><span>${p.g || '⭐'}</span></div><b class="${escuro ? 'escuro' : ''}">${num}</b></div>`, iconSize: [28, 28], iconAnchor: [14, 33.6], popupAnchor: [0, -28] });
  }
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

  // ---------- Google Maps (links sem chave: abrem a app no telemóvel) ----------
  const ondeG = c => `${(+c.lat).toFixed(5)},${(+c.lng).toFixed(5)}`;
  const gIr = c => 'https://www.google.com/maps/dir/?api=1&' + new URLSearchParams({ destination: ondeG(c), travelmode: 'driving' });
  const btnG = (c, cls = 'btn peq') => `<a class="${cls} gmaps" href="${gIr(c)}" target="_blank" rel="noopener">🧭 Google Maps</a>`;
  const pX = x => ({ lat: x[0], lng: x[1] });
  // percurso do dia: parte sempre de onde a pessoa estiver (o Google usa a localização dela),
  // passa pelos sítios por ordem e acaba onde dorme (ou no aeroporto no último dia)
  function rotaGoogle(m, bi) {
    const r = urlRotaGoogle(m, bi);
    return r ? `<a class="btn peq rota-g" href="${r.url}" target="_blank" rel="noopener">🗺️ Percurso do dia no Google Maps <small>(${r.n} ${r.n > 1 ? 'paragens' : 'paragem'})</small></a>` : '';
  }
  function urlRotaGoogle(m, bi) {
    const b = S.B[bi], pts = b.d[m.di].map(id => POI[id]);
    if (!pts.length) return null;
    const alm = refeicoesDia(m, bi).find(x => x.k === 'a'), sitio = alm && sitiosComer(alm.c, 'a')[0];
    if (sitio) pts.splice(alm.pos, 0, sitio); // o restaurante do almoço entra no percurso
    const ilha = emPS(pts[0]), ult = m.tipo.includes('artida');
    const dorme = ult ? AEROPORTO : ref2(b);
    const q = new URLSearchParams({ api: '1', travelmode: 'driving' });
    const fim = emPS(dorme) === ilha ? dorme : pts.pop();
    q.set('destination', ondeG(fim));
    if (pts.length) q.set('waypoints', pts.slice(0, 9).map(ondeG).join('|'));
    return { url: `https://www.google.com/maps/dir/?${q}`, n: b.d[m.di].length + (sitio ? 1 : 0) };
  }

  function popAgua(x) {
    return `<h4>💧 ${esc(x[2] || (x[3] === 'a' ? 'Ponto de água' : 'Bica ou fontanário'))}</h4>
      <p>${x[3] === 'a' ? 'Ponto de abastecimento de água' : x[3] === 't' ? 'Torneira pública' : 'Bica ou fontanário público'}</p>
      <p class="nota">Antes de encher o depósito, veja se há aviso de "água não controlada".</p><div class="pop-acoes">${btnG(pX(x))}</div>`;
  }
  function popWc(x) {
    const sel = [x[4] ? '<span class="selo aviso">Pago</span>' : '<span class="selo">Grátis</span>'];
    if (x[5]) sel.push('<span class="selo cinza">Com duche</span>');
    if (x[6]) sel.push('<span class="selo cinza">Acessível</span>');
    return `<h4>🚻 ${esc(x[2] || 'Casa de banho pública')}</h4><p>${esc(fmtHorario(x[3]))}</p><p>${sel.join('')}</p><div class="pop-acoes">${btnG(pX(x))}</div>`;
  }
  function popDuche(x) {
    return `<h4>🚿 ${esc(x[2] || (x[5] === 'p' ? 'Duche de praia' : 'Balneário'))}</h4>
      <p>${x[5] === 'p' ? 'Duche ao ar livre, junto ao mar' : 'Complexo balnear ou piscina com balneários'}</p>
      <p>${esc(fmtHorario(x[3]))}</p><p>${x[4] ? '<span class="selo aviso">Pago</span>' : '<span class="selo">Grátis</span>'}</p><div class="pop-acoes">${btnG(pX(x))}</div>`;
  }
  function popParque(x) {
    return `<h4>🅿️ ${esc(x[2] || 'Parque de estacionamento')}</h4>
      <p><span class="selo">${x[4] ? 'Grátis' : 'Grátis, por confirmar'}</span> ${esc(TAMANHOS[x[3]].cabe)}</p>
      <p class="nota">Só para estacionar de dia. Para dormir, reserve um alojamento.</p><div class="pop-acoes">${btnG(pX(x))}</div>`;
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
      <div class="pop-acoes"><a class="btn ouro peq" href="${esc(linkReserva(a, ...(datas || [])))}" target="_blank" rel="noopener">${datas ? 'Reservar estas noites' : 'Ver e reservar'}</a>${usar}${btnG(a)}</div>`;
  }
  function seloEst(a) {
    return a.e === 2 ? '<span class="selo">Estacionamento grátis</span>' : a.e === 1 ? '<span class="selo aviso">Estacionamento na rua</span>' : '<span class="selo cinza">Sem estacionamento</span>';
  }
  function popPoi(p) {
    const noPlano = S && S.B.some(b => b.d.some(d => d.includes(p.id)));
    const av = avisoVale(p) ? `<p class="nota">⚠️ ${esc(p.w)}</p>` : '';
    const bt = !S ? '' : noPlano ? '<p><span class="selo">Já está no seu plano</span></p>'
      : `<div class="pop-acoes"><button class="btn ouro peq" data-acao="addPoi" data-id="${p.id}">Pôr no meu plano</button></div>`;
    return `<h4>${p.g || '⭐'} ${esc(p.n)}</h4><p><b>${fmtH(p.h)}</b> · ${MOMENTO[p.m]} · ${esc(ZONA[p.z].n)}</p><p>${esc(p.d)}</p>${av}<p class="nota">${pertoHTML(p)}</p>${bt}<div class="pop-acoes">${btnG(p)}</div>`;
  }
  function popRec(x) {
    return `<h4>${({ r: '🍽️', c: '☕', b: '🍸' })[x[4]] || '⭐'} ${esc(x[2])}</h4>${x[3] ? `<p>${esc(x[3])}</p>` : ''}<p><span class="selo cinza">Dica Your Key</span></p><div class="pop-acoes">${btnG(pX(x))}</div>`;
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
    D.aloj.forEach(a => { marcadorAloj[a.id] = L.marker([a.lat, a.lng], { icon: casaPin(null) }).bindPopup(() => popAloj(a), { maxWidth: 260 }); camada.aloj.addLayer(marcadorAloj[a.id]); });
    camada.pois = L.layerGroup();
    D.pois.forEach(p => { marcadorPoi[p.id] = L.marker([p.lat, p.lng], { icon: pin(p.g || '⭐', COR.pois) }).bindPopup(() => popPoi(p), { maxWidth: 280 }); camada.pois.addLayer(marcadorPoi[p.id]); });
    camada.recs = grupo(COR.recs, '🍽️');
    const GLIFO_REC = { r: '🍽️', c: '☕', b: '🍸', x: '⭐' };
    D.recs.forEach(x => camada.recs.addLayer(L.marker([x[0], x[1]], { icon: pin(GLIFO_REC[x[4]] || '⭐', COR.recs) }).bindPopup(() => popRec(x))));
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
      <li>${'🥾'} Sítios a visitar, cada um com o seu ícone: 🥾 levadas, 🏞️ miradouros, 🏖️ praias, 🚡 teleféricos, 🌅 pôr do sol. No plano, o número ao lado diz a ordem no dia.</li>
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
    const metas = S ? metasDias() : [];
    if (UI.diaMapa != null && UI.diaMapa >= metas.length) UI.diaMapa = null;
    renderFiltroDias(metas);
    if (!S) return;
    if (UI.diaMapa != null) { desenharDia(metas[UI.diaMapa], ajustar); return; }
    const pts = [];
    S.B.forEach((b, bi) => {
      const z = ZONA[b.z], a = ALOJ[b.yk];
      const onde = a || z;
      const m = L.marker([onde.lat, onde.lng], { icon: casaPin(bi + 1, true), zIndexOffset: 1000 })
        .bindPopup(a ? () => popAloj(a) : `<h4>Casa ${bi + 1}: ${esc(z.n)}</h4><p>${b.n} noite${b.n > 1 ? 's' : ''}</p>`, { maxWidth: 260 });
      camadaPlano.addLayer(m); pts.push([onde.lat, onde.lng]);
    });
    metas.forEach(m => {
      S.B[m.bi].d[m.di].forEach(id => {
        const p = POI[id];
        camadaPlano.addLayer(L.marker([p.lat, p.lng], { icon: pinNum(p, 'D' + (m.k + 1), true) }).bindPopup(() => popPoi(p), { maxWidth: 280 }));
        pts.push([p.lat, p.lng]);
      });
    });
    if (ajustar && pts.length) map.fitBounds(pts, { paddingTopLeft: [30, 70], paddingBottomRight: [30, 30], animate: false });
  }
  // a barra por cima do mapa: Todos, Dia 1, Dia 2...
  function renderFiltroDias(metas) {
    const el = $('#filtroDias');
    el.hidden = !S || UI.tab !== 'planear';
    if (el.hidden) return;
    const m = UI.diaMapa != null ? metas[UI.diaMapa] : null, r = m && urlRotaGoogle(m, m.bi);
    el.innerHTML = `<div class="dias">${[{ k: '', l: 'Todos os dias' }, ...metas.map(x => ({ k: x.k, l: `Dia ${x.k + 1}`, t: dia(x.data) }))]
      .map(x => `<button type="button" data-diamapa="${x.k}" aria-pressed="${String(x.k === '' ? UI.diaMapa == null : UI.diaMapa === x.k)}"${x.t ? ` title="${esc(x.t)}"` : ''}>${x.l}</button>`).join('')}</div>`
      + (m ? `<div class="dia-info"><b>Dia ${m.k + 1}</b> · ${esc(dia(m.data))}${m.tipo ? ` · ${esc(m.tipo)}` : ''}<span id="estradaDia" class="nota"></span>${r ? ` <a class="btn peq" href="${r.url}" target="_blank" rel="noopener">🗺️ Google Maps</a>` : ''}</div>` : '');
    const sel = el.querySelector('[aria-pressed=true]');
    if (sel) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  }
  // um dia no mapa: casa de onde sai, sítios pela ordem, almoço, casa onde dorme, e a linha entre eles
  function desenharDia(m, ajustar) {
    const b = S.B[m.bi], its = b.d[m.di], pts = [];
    const sai = m.k === 0 ? AEROPORTO : m.di === 0 ? ref2(S.B[m.bi - 1]) : ref2(b);
    const dorme = m.tipo.includes('artida') ? AEROPORTO : ref2(b);
    const casa = (bi, c) => {
      const a = ALOJ[S.B[bi].yk];
      camadaPlano.addLayer(L.marker([c.lat, c.lng], { icon: casaPin(bi + 1, true), zIndexOffset: 1000 })
        .bindPopup(a ? () => popAloj(a) : `<h4>Casa ${bi + 1}: ${esc(ZONA[S.B[bi].z].n)}</h4>`, { maxWidth: 260 }));
    };
    const aero = () => camadaPlano.addLayer(L.marker([AEROPORTO.lat, AEROPORTO.lng], { icon: pin('✈️', COR.base, 'grande') }).bindPopup('<h4>✈️ Aeroporto da Madeira</h4><p>Levantar ou devolver a autocaravana.</p>'));
    if (sai === AEROPORTO || dorme === AEROPORTO) aero();
    if (sai !== AEROPORTO) casa(m.di === 0 ? m.bi - 1 : m.bi, sai);
    if (dorme !== AEROPORTO && dorme !== sai) casa(m.bi, dorme);
    const linha = its.map(id => POI[id]);
    its.forEach((id, j) => {
      const p = POI[id];
      camadaPlano.addLayer(L.marker([p.lat, p.lng], { icon: pinNum(p, j + 1), zIndexOffset: 500 }).bindPopup(() => popPoi(p), { maxWidth: 280 }));
    });
    refeicoesDia(m, m.bi).forEach(x => {
      const a = sitiosComer(x.c, x.k)[0];
      if (!a) return;
      camadaPlano.addLayer(L.marker([a.lat, a.lng], { icon: pin(REF[x.k].g, COR.recs) }).bindPopup(() => popRefeicao(x.k, a), { maxWidth: 260 }));
      if (x.k === 'a') linha.splice(x.pos, 0, a);
      pts.push([a.lat, a.lng]);
    });
    const seq = [sai, ...linha, dorme];
    pts.push(...seq.map(c => [c.lat, c.lng]));
    if (ajustar) map.fitBounds(pts, { paddingTopLeft: [30, 110], paddingBottomRight: [30, 30], maxZoom: 14, animate: false });
    desenharEstrada(seq, m.k);
  }
  // o percurso pela estrada vem do OSRM, um troço por ilha (o ferry não tem estrada)
  const cacheEstrada = {};
  async function estrada(pontos) {
    const coords = pontos.map(p => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(';');
    if (cacheEstrada[coords]) return cacheEstrada[coords];
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`);
    const j = await r.json();
    if (j.code !== 'Ok' || !j.routes || !j.routes[0]) throw new Error('sem percurso');
    return (cacheEstrada[coords] = { linha: j.routes[0].geometry.coordinates.map(c => [c[1], c[0]]), min: j.routes[0].duration / 60 });
  }
  async function desenharEstrada(seq, k) {
    const vez = (desenharEstrada.vez = (desenharEstrada.vez || 0) + 1);
    const info = $('#estradaDia');
    if (info) info.textContent = 'a calcular o percurso…';
    const trocos = [];
    seq.forEach((p, i) => { if (!i || emPS(p) !== emPS(seq[i - 1])) trocos.push([p]); else trocos.at(-1).push(p); });
    try {
      const rs = await Promise.all(trocos.filter(t => t.length > 1).map(estrada));
      if (vez !== desenharEstrada.vez || UI.diaMapa !== k) return; // entretanto escolheu outro dia
      rs.forEach(r => {
        camadaPlano.addLayer(L.polyline(r.linha, { color: '#fff', weight: 8, opacity: .9, interactive: false }));
        camadaPlano.addLayer(L.polyline(r.linha, { color: '#0B323A', weight: 4, opacity: .85, interactive: false }));
      });
      const min = rs.reduce((a, r) => a + r.min, 0) * TAMANHOS[tamanho()].f;
      if (info) info.textContent = `🚐 ${fmtH(min / 60)} de estrada`;
    } catch (e) {
      if (vez === desenharEstrada.vez && info) info.textContent = 'sem ligação para desenhar o percurso';
    }
  }
  function popRefeicao(k, a) {
    return `<h4>${REF[k].g} ${REF[k].l}: ${esc(a.n)}</h4>${a.s ? `<p>${esc(a.s)}</p>` : ''}${a.yk ? '<p><span class="selo cinza">Dica Your Key</span></p>' : ''}${a.hor ? `<p class="nota">${esc(fmtHorario(a.hor))}</p>` : ''}<div class="pop-acoes">${btnG(a)}</div>`;
  }

  // ---------- formulário ----------
  function renderFormulario() {
    $('#chipsRef').innerHTML = REFEICOES.map(r => `<button type="button" class="chip" data-ref="${r.k}" aria-pressed="${UI.ref.has(r.k)}">${r.g} ${r.l}</button>`).join('');
    $('#chipsInt').innerHTML = INTERESSES.map(x => `<button type="button" class="chip" data-int="${x.k}" aria-pressed="${UI.i.has(x.k)}">${x.g} ${x.l}</button>`).join('');
    const f = $('#form');
    f.h.value = UI.r;
    $('#horasTxt').innerHTML = `<b>${UI.r} h</b> por dia · ${nomeRitmo(UI.r)}`;
    f.h.style.setProperty('--p', `${(UI.r - 3) / 13 * 100}%`);
    $('#segTam').innerHTML = TAMANHOS.map((x, i) => `<button type="button" data-tam="${i}" aria-pressed="${UI.t === i}">${x.l}<small>${x.d}</small></button>`).join('');
    // os botões contam todas as casas, com a do Porto Santo; por dentro UI.nb guarda só as bases da Madeira
    // o número sugerido fica escolhido enquanto a pessoa não escolher outro (UI.nb = 0)
    const sg = sugestaoForm(), extra = sg && sg.ps ? 1 : 0;
    const valeNb = UI.nb && (!sg || UI.nb <= sg.nMad), escolhido = valeNb ? UI.nb : sg ? sg.n : 0;
    $('#segBases').innerHTML = [1, 2, 3, 4, 5, 6].slice(0, 5 + extra).map(i => {
      const mad = i - extra, sug = sg && mad === sg.n;
      return `<button type="button" data-nb="${sug ? 0 : mad}" aria-pressed="${!!escolhido && mad === escolhido}" class="${sug ? 'sug' : ''}" ${sg && (mad < 1 || mad > sg.nMad) ? 'disabled' : ''}>${i}<small>${sug ? 'sugerido' : '&nbsp;'}</small></button>`;
    }).join('');
    if (sg) {
      const lo = Math.floor(sg.nMad / sg.n), hi = Math.ceil(sg.nMad / sg.n), tot = sg.n + extra;
      const noitesMad = sg.n === 1 ? (sg.nMad > 2 ? `todas as ${sg.nMad} noites na mesma casa` : sg.nMad === 2 ? 'as 2 noites na mesma casa' : '1 noite') : `${lo === hi ? lo : `${lo} a ${hi}`} noites em cada uma`;
      $('#notaBases').innerHTML = `Para ${sg.N} noite${sg.N > 1 ? 's' : ''} a ${UI.r} h por dia sugerimos <b>${tot} casa${tot > 1 ? 's' : ''}</b>`
        + (sg.ps ? `: ${sg.n} na Madeira, com ${noitesMad}, e 1 no Porto Santo, com 2 noites.` : `, com ${noitesMad}.`)
        + (valeNb && UI.nb !== sg.n ? ` Escolheu ${UI.nb + extra}.` : '')
        + ($('#form').ps.checked && !sg.ps ? ' Com menos de 3 noites o Porto Santo fica de fora.' : '');
    } else $('#notaBases').textContent = '';
    $('#chipsZonas').innerHTML = D.zonas.filter(z => z.id !== 'ps').map(z => `<button type="button" class="chip" data-zona="${z.id}" aria-pressed="${UI.zs.has(z.id)}">${esc(z.n)} <small>(${esc(z.base)})</small></button>`).join('');
    limitesDatas(f);
    const luz = f.ini.value ? luzH(f.ini.value) : 0;
    $('#notaRitmo').textContent = 'Conta com a estrada entre sítios. Com 8 h de sono, o máximo são 16 h.'
      + (luz ? ` Nas suas datas há cerca de ${fmtH(luz)} de luz por dia${UI.r > luz + NOITE_H ? `: pomos os sítios até ${fmtH(NOITE_H)} depois do pôr do sol e as outras horas ficam livres para jantar e passear` : ''}.` : '');
  }
  // ---------- datas: limites e erros a vermelho (formulário do plano e pedido de aluguer) ----------
  const hojeISO = () => { const h = new Date(); return iso(new Date(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()))); };
  const datasIniciais = () => { const ini = addDias(hojeISO(), 30); return [ini, addDias(ini, 7)]; };
  const MSG_DATAS = {
    form: { falta: 'Indique a chegada e a partida.', passado: 'A chegada não pode ser antes de hoje. Escolha hoje ou um dia mais à frente.', ordem: 'A partida tem de ser depois da chegada. Mude uma das datas.', max: 30 },
    orc: { falta: 'Indique quando quer levantar e entregar a autocaravana.', passado: 'Não dá para levantar a autocaravana antes de hoje. Escolha hoje ou um dia mais à frente.', ordem: 'A entrega tem de ser depois do levantamento. Mude uma das datas.', max: 0 },
  };
  function limitesDatas(f) {
    const hoje = hojeISO();
    f.ini.min = hoje;
    f.fim.min = addDias(f.ini.value && f.ini.value > hoje ? f.ini.value : hoje, 1);
  }
  function marcarDatas(f, maus, msg) {
    [f.ini, f.fim].forEach(x => { const m = maus.includes(x); x.classList.toggle('mau', m); x.setAttribute('aria-invalid', m ? 'true' : 'false'); });
    const p = f.querySelector('.erro-datas');
    p.textContent = msg ? '⚠️ ' + msg : ''; p.hidden = !msg;
  }
  // devolve true se as datas servem; no envio também avisa e mostra as datas
  function validarDatas(f, envio) {
    const M = MSG_DATAS[f.id], s = f.ini.value, e = f.fim.value, hoje = hojeISO();
    let msg = '', maus = [];
    if (!s || !e) { msg = M.falta; maus = [!s && f.ini, !e && f.fim].filter(Boolean); }
    else if (s < hoje) { msg = M.passado; maus = e <= s || e < hoje ? [f.ini, f.fim] : [f.ini]; }
    else if (difDias(s, e) < 1) { msg = M.ordem; maus = [f.ini, f.fim]; }
    else if (M.max && difDias(s, e) > M.max) { msg = `Para este protótipo o máximo são ${M.max} noites.`; maus = [f.ini, f.fim]; }
    limitesDatas(f);
    marcarDatas(f, maus, msg);
    if (msg && envio) { toast(msg); f.ini.closest('.linha2').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    return !msg;
  }
  function lerFormulario() {
    const f = $('#form');
    if (!validarDatas(f, true)) return null;
    const s = f.ini.value, e = f.fim.value;
    return {
      s, e, a: Math.max(1, +f.a.value || 2), c: Math.max(0, +f.c.value || 0), r: UI.r, t: UI.t,
      i: [...UI.i], ps: f.ps.checked, nb: UI.nb, zs: [...UI.zs], o: Math.max(0, +f.o.value || 0), al: f.al.checked, ref: REFEICOES.map(r => r.k).filter(k => UI.ref.has(k)).join(''),
    };
  }
  function preencherFormulario() {
    if (!S) return;
    const f = $('#form');
    marcarDatas(f, [], '');
    f.ini.value = S.s; f.fim.value = addDias(S.s, totalNoites()); f.a.value = S.a; f.c.value = S.c; f.ps.checked = S.ps; f.o.value = S.o || ''; f.al.checked = S.al !== false;
    UI.ref = new Set(refs()); UI.i = new Set(S.i); UI.r = horas(S.r); UI.t = S.t; UI.nb = S.nb; UI.zs = new Set(S.zs);
    renderFormulario();
  }

  function abrirLimpar() {
    const d = $('#dlgLimpar');
    d.querySelector('.apagar-plano').hidden = !S;
    d.querySelector('[name=manter]').checked = false;
    d.querySelector('.txt-limpar').textContent = S
      ? 'O plano que criou é apagado e o formulário volta ao início, com as datas e o orçamento. Não dá para desfazer.'
      : 'Tudo o que escolheu neste formulário volta ao início, incluindo as datas e o orçamento. Não dá para desfazer.';
    d.returnValue = '';
    d.showModal();
  }
  function limparFormulario() {
    const f = $('#form'), [ini, fim] = datasIniciais();
    f.reset(); // volta aos valores do HTML: 2 adultos, 0 crianças, 7 h, sem Porto Santo, com aluguer, sem orçamento
    f.ini.value = ini; f.fim.value = fim;
    f.querySelector('details.manual').open = false;
    Object.assign(UI, uiInicial());
    marcarDatas(f, [], '');
    renderFormulario();
  }
  function apagarPlano() {
    S = null;
    try { localStorage.removeItem('ykm-plano'); } catch (e) { /* */ }
    history.replaceState(null, '', location.pathname);
    renderPlano(); desenharPlano();
  }

  // ---------- bases sugeridas ----------
  function sugestaoForm() {
    const f = $('#form'), s = f.ini.value, e = f.fim.value;
    if (!s || !e) return null;
    const N = difDias(s, e);
    if (N < 1 || N > 30) return null;
    const ps = f.ps.checked && N >= 3, nMad = N - (ps ? 2 : 0);
    return { N, nMad, ps, n: basesSugeridas(nMad, UI.r) };
  }
  function recDias(bi) { const b = S.B[bi]; return Math.max(1, Math.ceil(necessidade(b.z, [...b.d.flat(), ...b.x]) / hEf(S.r, noitesDaBase(bi)[0]) - 0.15)); }

  // ---------- custos e sugestões ----------
  const CAP_TAM = [3, 4, 6];
  const ferryPessoas = () => S.a * PRECO.ferryA + S.c * PRECO.ferryC;
  function horasEstrada() {
    let h = 1; // ida e volta ao aeroporto
    metasDias().forEach(m => {
      const b = S.B[m.bi];
      h += rotaH('Z' + b.z, b.d[m.di], 'Z' + b.z);
      if (m.viagem && !m.tipo.startsWith('Dia de ferry')) h += m.viagem;
    });
    return h;
  }
  function custos() {
    const N = totalNoites(), dias = N + 1, L = [];
    if (S.al !== false) L.push({ g: '🚐', l: `Autocaravana ${TAMANHOS[S.t].l}`, d: `${N} dias a ${PRECO.aluguer[S.t]} € e a limpeza final`, v: N * PRECO.aluguer[S.t] + PRECO.limpeza });
    const hE = horasEstrada(), kmT = Math.max(50, Math.round(hE / TAMANHOS[S.t].f * PRECO.kmh / 10) * 10);
    L.push({ g: '⛽', l: 'Gasóleo', d: `cerca de ${kmT} km`, v: kmT / 100 * PRECO.consumo[S.t] * PRECO.gasoleo });
    let aloj = 0, sem = 0;
    S.B.forEach(b => { const a = ALOJ[b.yk]; if (a) aloj += a.p * b.n; else sem += b.n; });
    L.push({ g: '🏠', l: 'Alojamentos', d: `${N - sem} noites ao preço "desde" de cada casa${sem ? `; faltam ${sem} noites sem casa` : ''}`, v: aloj });
    L.push({ g: '🧾', l: 'Taxa turística', d: `cerca de ${PRECO.taxa} € por adulto e noite, até 7 noites`, v: S.a * Math.min(N, 7) * PRECO.taxa });
    if (S.B.some(b => b.z === 'ps')) L.push({ g: '⛴️', l: 'Ferry do Porto Santo', d: 'ida e volta, só as pessoas', v: ferryPessoas() });
    const ent = S.B.flatMap(b => b.d.flat()).reduce((t, id) => t + (POI[id].e || 0) * (S.a + S.c * 0.5), 0);
    if (ent) L.push({ g: '🎟️', l: 'Entradas', d: 'dos sítios do plano que se pagam', v: ent });
    const fora = REFEICOES.filter(r => refs().includes(r.k)).map(r => r.l.toLowerCase());
    L.push({ g: '🍽️', l: 'Comer', d: fora.length ? `${lista(fora)} fora; o resto em casa ou na autocaravana` : 'tudo em casa ou na autocaravana', v: N * comidaDia() });
    return { L, hE, total: L.reduce((t, x) => t + x.v, 0) };
  }
  function sugestoes(c) {
    const out = [], N = totalNoites(), np = pessoas(), orc = S.o || 0, folga = orc - c.total;
    const diaExtra = (S.al !== false ? PRECO.aluguer[S.t] : 0) + comidaDia();
    const pesR = (S.a + S.c * 0.6) * N, R = refs();
    // onde faltam dias
    const def = S.B.map((b, bi) => ({ bi, f: recDias(bi) - b.n })).sort((p, q) => q.f - p.f);
    const falta = def[0], sobra = def.slice().reverse().find(x => x.f < 0 && S.B[x.bi].n > (S.B[x.bi].z === 'ps' ? 2 : 1));
    if (falta && falta.f > 0) {
      const b = S.B[falta.bi], a = ALOJ[b.yk], nome = ZONA[b.z].n;
      if (sobra && sobra.bi !== falta.bi) out.push({ g: '🔁', t: `Em ${nome} recomendamos ${recDias(falta.bi)} dias e tem ${b.n}. Em ${ZONA[S.B[sobra.bi].z].n} sobra tempo: passe para lá uma noite e o custo fica igual.`, b: { acao: 'passarNoite', de: sobra.bi, para: falta.bi, l: 'Passar uma noite' } });
      if (!orc || folga > 0) out.push({ g: '🛏️', t: `Mais uma noite em ${nome}${a ? ` (${a.n})` : ''} dava tempo para o que ficou de fora. Custa cerca de ${eur((a ? a.p : 0) + diaExtra)} a mais.`, b: { acao: 'noite', bi: falta.bi, d: 1, l: 'Mais uma noite aqui' } });
    }
    // uma base nova poupa estrada
    const longe = {};
    S.B.forEach(b => b.d.flat().forEach(id => {
      const p = POI[id];
      if (p.z === 'ps' || S.B.some(x => x.z === p.z)) return;
      const t = tv('Z' + b.z, id);
      if (t > 45) (longe[p.z] = longe[p.z] || []).push({ id, t });
    }));
    const zl = Object.entries(longe).sort((p, q) => q[1].length - p[1].length)[0];
    const nMad = N - (S.B.some(b => b.z === 'ps') ? 2 : 0), basesMad = S.B.filter(b => b.z !== 'ps').length;
    if (zl && zl[1].length >= 2 && basesMad < nMad) {
      const [z, its] = zl;
      const poupa = its.reduce((t, x) => t + 2 * Math.max(0, x.t - (tv('Z' + z, x.id) ?? x.t)), 0) / 60;
      if (poupa >= 1) out.push({ g: '📍', t: `${lista(its.map(x => POI[x.id].n))} ficam a mais de 45 minutos da casa. Um alojamento em ${ZONA[z].n} poupa cerca de ${fmtH(poupa)} ao volante, com as mesmas noites.`, b: { acao: 'porBaseZ', z, l: 'Dormir também aqui' } });
    }
    // orçamento: quando passa, as formas de poupar vêm primeiro
    const plano = out.splice(0);
    if (orc && folga < 0) {
      let best = null;
      S.B.forEach((b, bi) => {
        const a = ALOJ[b.yk]; if (!a) return;
        alojDaZona(b.z, np).filter(o => o.g >= np && o.e >= 1 && o.p < a.p).forEach(o => { const v = (a.p - o.p) * b.n; if (!best || v > best.v) best = { bi, o, v }; });
      });
      if (best) out.push({ g: '💶', t: `Em ${ZONA[S.B[best.bi].z].n}, ${best.o.n} também tem estacionamento e poupa ${eur(best.v)}.`, b: { acao: 'usarAloj', bi: best.bi, id: best.o.id, l: 'Trocar de casa' } });
      if (S.al !== false && S.t > 0 && np <= CAP_TAM[S.t - 1]) out.push({ g: '🚐', t: `Uma ${TAMANHOS[S.t - 1].l} chega para ${np} pessoas, poupa cerca de ${eur((PRECO.aluguer[S.t] - PRECO.aluguer[S.t - 1]) * N)} e passa melhor nas estradas estreitas.`, b: { acao: 'tam', t: S.t - 1, l: `Mudar para ${TAMANHOS[S.t - 1].l}` } });
      const psI = S.B.findIndex(b => b.z === 'ps');
      if (psI >= 0) out.push({ g: '🏝️', t: `Sem o Porto Santo poupa o ferry (${eur(ferryPessoas())}) e ganha 2 dias na Madeira.`, b: { acao: 'tirarBase', bi: psI, l: 'Tirar o Porto Santo' } });
      if (R.includes('j')) out.push({ g: '🍳', t: `Jantar em casa ou na autocaravana poupa cerca de ${eur(pesR * (REF.j.fora - REF.j.casa))}.`, b: { acao: 'refeicao', k: 'j', l: 'Jantar em casa' } });
      else if (R.includes('a')) out.push({ g: '🧺', t: `Um piquenique ao almoço poupa cerca de ${eur(pesR * (REF.a.fora - REF.a.casa))} e deixa mais tempo para passear.`, b: { acao: 'refeicao', k: 'a', l: 'Almoço de piquenique' } });
    }
    if (orc && folga > 0) {
      let best = null;
      S.B.forEach((b, bi) => {
        const a = ALOJ[b.yk]; if (!a) return;
        alojDaZona(b.z, np).filter(o => o.id !== a.id && o.g >= np && o.e >= 1 && o.p > a.p && (o.p - a.p) * b.n <= folga && ((o.pisc && !a.pisc) || o.g > a.g + 1))
          .forEach(o => { const v = (o.pisc ? 2 : 1) * b.n; if (!best || v > best.v) best = { bi, o, v, c: (o.p - a.p) * b.n }; });
      });
      if (best) out.push({ g: '✨', t: `Sobra margem no orçamento. Em ${ZONA[S.B[best.bi].z].n}, ${best.o.n} ${best.o.pisc ? 'tem piscina' : 'tem mais espaço'} e custa mais ${eur(best.c)}.`, b: { acao: 'usarAloj', bi: best.bi, id: best.o.id, l: 'Escolher esta casa' } });
      if (!R.includes('j') && pesR * (REF.j.fora - REF.j.casa) <= folga) out.push({ g: '🍷', t: `Dá para jantar fora todas as noites, por mais ${eur(pesR * (REF.j.fora - REF.j.casa))}. Sugerimos sempre um restaurante perto da casa.`, b: { acao: 'refeicao', k: 'j', l: 'Jantar fora' } });
      if (!S.B.some(b => b.z === 'ps') && N >= 5 && ferryPessoas() <= folga) out.push({ g: '🏝️', t: `Pode trocar 2 noites da Madeira por 2 no Porto Santo, com 9 km de praia. O ferry custa cerca de ${eur(ferryPessoas())}.`, b: { acao: 'porBaseZ', z: 'ps', l: 'Juntar o Porto Santo' } });
    }
    return (orc && folga < 0 ? [...out, ...plano] : [...plano, ...out]).slice(0, 4);
  }
  // ---------- refeições no dia ----------
  // pequeno-almoço só em cafés, jantar só em restaurantes, almoço em qualquer um; as dicas Your Key valem o dobro da distância
  const TIPOS_REF = { p: 'c', a: 'rc', j: 'r' };
  const cacheComer = {};
  function sitiosComer(c, k) {
    const ch = ondeG(c) + k;
    if (cacheComer[ch]) return cacheComer[ch];
    const ilha = emPS(c), L = [];
    const junta = (x, yk) => {
      const t = yk ? x[4] : x[3];
      if (t !== 'r' && t !== 'c') return; // as dicas de miradouros, praias e bares não entram
      const p = pX(x);
      if (emPS(p) !== ilha) return;
      const d = km(c, p);
      if (d > 6) return;
      const v = (yk ? d * 0.5 : d + 0.3) * (k === 'a' && t === 'c' ? 1.3 : 1);
      L.push({ lat: p.lat, lng: p.lng, n: x[2], d, yk, s: yk ? (x[3] ? `“${x[3]}”` : '') : x[4], hor: yk ? '' : x[5], v, certo: TIPOS_REF[k].includes(t) });
    };
    D.recs.forEach(x => junta(x, 1));
    (D.comer || []).forEach(x => junta(x, 0));
    const certos = L.filter(x => x.certo); // só se não houver café (ou restaurante) perto é que entra o outro tipo
    return (cacheComer[ch] = (certos.length ? certos : L).sort((a, b) => a.v - b.v).slice(0, 3));
  }
  function linhaRefeicao(x) {
    const r = REF[x.k], [a, ...outras] = sitiosComer(x.c, x.k);
    const procurar = `https://www.google.com/maps/search/${x.k === 'p' ? 'cafés' : 'restaurantes'}/@${ondeG(x.c)},15z`;
    return `<li class="item refeicao"><span class="ord">${r.g}</span>
      <span class="nome">${r.l}${a ? ` · ${esc(a.n)}` : ' fora'}</span><span class="h">${x.k === 'a' ? fmtH(ALMOCO_H) : ''}</span>
      <span class="perto">${a ? `${a.yk ? '<b class="dica">Dica Your Key</b> ' : ''}${a.s ? esc(a.s) + ' · ' : ''}${fmtDist(a.d)} ${esc(x.de)}${a.hor ? ' · ' + esc(fmtHorario(a.hor)) : ''}` : 'Não conhecemos um sítio para comer aqui perto.'}</span>
      ${outras.length ? `<span class="perto">Outras opções: ${outras.map(o => `<a href="${gIr(o)}" target="_blank" rel="noopener">${esc(o.n)}</a> (${fmtDist(o.d)})`).join(' · ')}</span>` : ''}
      <div class="ctrl">${a ? btnG(a, 'g-item') : `<a class="g-item gmaps" href="${procurar}" target="_blank" rel="noopener">🧭 Procurar no Google Maps</a>`}</div></li>`;
  }
  // as refeições do dia e a posição de cada uma entre os sítios (-1 antes de tudo, 1e9 no fim)
  function refeicoesDia(m, bi) {
    const R = refs(), b = S.B[bi], its = b.d[m.di], out = [];
    const acorda = m.k === 0 ? null : m.di === 0 ? ref2(S.B[bi - 1]) : ref2(b);
    if (R.includes('p') && acorda) out.push({ k: 'p', pos: -1, c: acorda, de: 'da casa' });
    if (m.almoco) {
      const pos = its.length ? posAlmoco(m, its) : 0; // a hora do almoço manda: entre o meio-dia e as duas
      const viz = its[pos - 1] || its[pos];
      out.push({ k: 'a', pos, c: viz ? POI[viz] : ref2(b), de: viz ? `de ${POI[viz].n}` : 'da casa' });
    }
    if (R.includes('j') && !m.tipo.includes('artida')) out.push({ k: 'j', pos: 1e9, c: ref2(b), de: 'da casa' });
    return out;
  }
  function juntarRefeicoes(ml, linhas) {
    const out = linhas.slice();
    ml.filter(x => x.pos >= 0 && x.pos < 1e9).forEach(x => out.splice(x.pos, 0, linhaRefeicao(x)));
    ml.filter(x => x.pos < 0).forEach(x => out.unshift(linhaRefeicao(x)));
    ml.filter(x => x.pos >= 1e9).forEach(x => out.push(linhaRefeicao(x)));
    return out;
  }

  function botao(b) {
    const attrs = Object.entries(b).filter(([k]) => k !== 'l' && k !== 'acao').map(([k, v]) => `data-${k}="${esc(String(v))}"`).join(' ');
    return `<button class="btn peq" data-acao="${b.acao}" ${attrs}>${esc(b.l)}</button>`;
  }
  function cartaoCustos() {
    const c = custos(), orc = S.o || 0, sug = sugestoes(c);
    return `<div class="cartao custos">
      <h3>Quanto vai gastar</h3>
      <table class="contas">${c.L.map(x => `<tr><td>${x.g}</td><td>${esc(x.l)}<small>${esc(x.d)}</small></td><td>${eur(x.v)}</td></tr>`).join('')}
        <tr class="total"><td></td><td>Total estimado<small>${fmtH(c.hE)} ao volante em toda a viagem</small></td><td>${eur(c.total)}</td></tr></table>
      <label class="orcamento">O seu orçamento <span class="euro"><input type="number" min="0" step="50" inputmode="numeric" data-acao="orc" value="${orc || ''}" placeholder="opcional"> €</span></label>
      ${orc ? `<div class="medidor" title="estimativa / orçamento"><i class="${c.total > orc ? 'mais' : ''}" style="width:${Math.min(100, Math.round(c.total / orc * 100))}%"></i></div>
        <p class="nota">${c.total > orc ? `Passa ${eur(c.total - orc)} do orçamento. Abaixo estão algumas formas de poupar.` : `Cabe no orçamento e sobram ${eur(orc - c.total)}.`}</p>` : ''}
      ${sug.length ? `<h4>Sugestões para melhorar</h4><ul class="sugestoes">${sug.map(x => `<li><span>${x.g}</span><div><p>${esc(x.t)}</p>${x.b ? botao(x.b) : ''}</div></li>`).join('')}</ul>` : ''}
      <div class="recomecar">
        <p>Não gosta deste valor? Mude as preferências ou comece de novo com as opções limpas.</p>
        <div class="botoes"><button class="btn peq" data-acao="editar">Mudar preferências</button><button class="btn peq" data-acao="limparOpcoes">↺ Limpar as opções</button></div>
      </div>
      <p class="nota peq">Valores de exemplo para o protótipo. O alojamento usa o preço "desde" de cada casa e a autocaravana os preços da secção Alugar.</p>
    </div>`;
  }

  // ---------- plano B ----------
  function planoBHTML(m, bi) {
    const b = S.B[bi], Z = 'Z' + b.z, its = b.d[m.di], noDia = new Set(its);
    const ondeEsta = {};
    metasDias().forEach(x => S.B[x.bi].d[x.di].forEach(id => (ondeEsta[id] = x.k + 1)));
    const cobertos = D.pois.filter(p => p.chuva && !noDia.has(p.id) && (b.z === 'ps') === (p.z === 'ps'))
      .map(p => [p, b.z === 'ps' ? 10 : tv(Z, p.id) ?? 999]).filter(x => x[1] <= 60).sort((p, q) => p[1] - q[1]).slice(0, 3);
    const serra = its.filter(id => SERRA.has(id)).map(id => POI[id].n);
    return `<details class="planob"><summary>☔ Plano B para chuva ou nevoeiro</summary>
      ${serra.length ? `<p class="nota">${esc(lista(serra))} ${serra.length > 1 ? 'ficam' : 'fica'} na serra, onde o nevoeiro é frequente. Veja a previsão antes de subir; se estiver fechado, troque com um dia de sol.</p>` : ''}
      ${cobertos.length ? `<p class="nota">Sítios cobertos aqui perto:</p><ul>${cobertos.map(([p, t]) => `<li><span><b>${esc(p.n)}</b> <small>${fmtH(p.h)}${b.z === 'ps' ? '' : t < 5 ? ' · junto à casa' : ` · ${t} min da casa`}${p.e ? ` · ${p.e} €` : ''}${ondeEsta[p.id] ? ` · está no dia ${ondeEsta[p.id]}` : ''}</small></span><button class="btn peq" data-acao="porAqui" data-bi="${bi}" data-di="${m.di}" data-id="${p.id}">${ondeEsta[p.id] ? 'Trazer para este dia' : 'Pôr neste dia'}</button></li>`).join('')}</ul>` : ''}
      ${b.z !== 'ps' ? '<p class="nota">O tempo muda muito de uma costa para a outra. Se chover aqui, veja a previsão do outro lado da ilha.</p>' : ''}
      <a class="btn link" href="https://www.ipma.pt/pt/otempo/prev.localidade.hora/" target="_blank" rel="noopener">Previsão hora a hora no IPMA</a>
    </details>`;
  }
  function cartaoImprevistos() {
    const temPS = S.B.some(b => b.z === 'ps'), nPq = D.parques.filter(x => x[3] >= S.t).length;
    const L = [
      ['☔', 'Chuva ou nevoeiro', 'Cada dia tem um plano B com sítios cobertos perto da casa. Na serra o tempo muda depressa, por isso vale a pena subir cedo.'],
      ['💨', 'Vento forte', `Com vento o aeroporto às vezes desvia voos${temPS ? ' e o ferry do Porto Santo pode não sair' : ''}. Não deixe para o último dia o que não quer perder.`],
      ['🥾', 'Levadas fechadas', 'Depois de chuva forte ou de incêndios algumas levadas fecham. O estado de cada percurso está no site do IFCN.', 'https://ifcn.madeira.gov.pt/pt/', 'Abrir o IFCN'],
      ['🅿️', 'Parque cheio', `O mapa tem ${nPq} parques grátis onde cabe a sua autocaravana. Abra o mapa e procure o mais perto.`],
      ['🧭', 'Google Maps', 'Cada sítio e cada dia têm um botão para o Google Maps. Ele não sabe o tamanho da autocaravana, por isso confira os avisos ⚠️ do plano antes de seguir por estradas de serra.'],
      ['🔧', 'Avaria', 'O contacto de assistência vem no contrato de aluguer. Guarde-o no telemóvel antes de sair.'],
      ['✈️', 'Voo atrasado ou cancelado', 'Avise-nos e tentamos mudar as datas do alojamento.', `https://wa.me/${CONTACTO.wa}`, 'WhatsApp'],
      ['🏥', 'Saúde', 'Emergência: 112. Linha SNS 24: 808 24 24 24.'],
    ];
    return `<div class="cartao imprevistos"><h3>Plano B para imprevistos</h3>
      <ul class="alertas">${L.map(x => `<li><span>${x[0]}</span><span><b>${x[1]}.</b> ${esc(x[2])}${x[3] ? ` <a href="${x[3]}" target="_blank" rel="noopener">${x[4]}</a>` : ''}</span></li>`).join('')}</ul></div>`;
  }

  // ---------- plano ----------
  function renderPlano() {
    const el = $('#plano');
    $('.hero').hidden = !!S;
    if (!S) { el.innerHTML = ''; $('#form').hidden = false; return; }
    $('#form').hidden = true;
    const N = totalNoites(), metas = metasDias(), fim = addDias(S.s, N);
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
    const recBase = S.B.map((b, bi) => { const r = recDias(bi); recTotal += r; return r; });
    const dias = N + 1, pct = Math.min(100, Math.round(dias / recTotal * 100));
    const vistos = new Set(); // cada festa aparece só no primeiro dia em que calha
    const opcoesDias = metas.map(m => `<option value="${m.bi}.${m.di}">Dia ${m.k + 1} · ${dia(m.data)}</option>`).join('');

    let h = `<div class="cartao">
      <h2>O seu plano</h2>
      <div class="resumo">
        <span>📅 ${fmtCurta.format(parseISO(S.s))} a ${fmtCurta.format(parseISO(fim))}</span>
        <span>${dias} dias · ${N} noites</span><span>${S.B.length} casa${S.B.length > 1 ? 's' : ''}</span>
        <span>${horas(S.r)} h por dia</span><span>${TAMANHOS[S.t].l}</span>
        <span>${refs() ? `🍽️ ${lista(REFEICOES.filter(r => refs().includes(r.k)).map(r => r.l.toLowerCase()))} fora` : '🍳 refeições em casa'}</span>
        <span>${S.a} adulto${S.a > 1 ? 's' : ''}${S.c ? ` · ${S.c} criança${S.c > 1 ? 's' : ''}` : ''}</span>
      </div>
      <div class="reco">${recTotal > dias
        ? `Para ver com calma tudo o que escolheu recomendamos <b>${recTotal} dias</b>. Tem ${dias}: o que não couber fica em "Mais sítios", em cada zona.`
        : `Para o que escolheu recomendamos <b>${recTotal} dias</b>. Tem ${dias}, por isso há tempo de sobra para descansar ou acrescentar sítios.`}
        <div class="medidor" title="dias que tem / dias recomendados"><i class="${recTotal > dias ? 'mais' : ''}" style="width:${pct}%"></i></div></div>
      <div class="dormir-aviso"><b>Onde dormir:</b> na Madeira não há parques de autocaravanas. Em cada zona sugerimos um alojamento Your Key com estacionamento. Os parques grátis do mapa são para estacionar durante o dia.</div>
      <h4>A ter em conta nas suas datas</h4>
      <ul class="alertas">${alertasViagem(S.s, N, S.B.some(b => b.z === 'ps')).map(a => `<li><span>${a[0]}</span><span>${esc(a[1])}</span></li>`).join('')}</ul>
    </div>`;

    h += cartaoCustos();

    S.B.forEach((b, bi) => {
      const z = ZONA[b.z], Z = 'Z' + b.z, [ini, sai] = noitesDaBase(bi);
      const opcs = alojDaZona(b.z, pessoas());
      const a = ALOJ[b.yk];
      const diasBase = metas.filter(m => m.bi === bi);
      h += `<article class="cartao base" data-bi="${bi}">
        <div class="base-cab"><span class="num">${bi + 1}</span>
          <h3>${esc(z.n)}<small>Casa perto de ${esc(z.base)} · ${fmtCurta.format(parseISO(ini))} a ${fmtCurta.format(parseISO(sai))}</small></h3>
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
        const usado = its.reduce((s, id) => s + POI[id].h, 0) + rotaH(Z, its, Z) + m.viagem + m.almoco;
        const cap = m.orc + m.viagem + m.almoco;
        const ml = refeicoesDia(m, bi);
        const ev = eventos(m.data).filter(e => !vistos.has(e[1]) && vistos.add(e[1]));
        h += `<section class="dia">
          <div class="dia-cab"><h4>Dia ${m.k + 1} · ${dia(m.data)}</h4>${m.tipo ? `<span class="tipo">${m.tipo}</span>` : ''}<button class="btn peq ver-dia" data-acao="verDia" data-k="${m.k}">📍 Ver no mapa</button></div>
          <div class="sol">🌅 ${nas} · 🌇 ${por}${m.viagem ? ` · ${m.tipo.startsWith('Dia de ferry') ? '⛴️ ferry' : '🚐 viagem'} de ${fmtH(m.viagem)}` : ''}${m.k === 0 ? ' · levantar a autocaravana' : ''}</div>
          <div class="uso"><span>${fmtH(usado)} ocupadas de ${fmtH(cap)}</span><span>${usado > cap + 0.3 ? '⚠️ dia cheio' : ''}</span></div>
          <div class="medidor"><i class="${usado > cap + 0.3 ? 'mais' : ''}" style="width:${Math.min(100, usado / Math.max(cap, 0.5) * 100)}%"></i></div>
          ${ev.length ? `<ul class="alertas">${ev.map(e => `<li><span>${e[0]}</span><span>${esc(e[2])}</span></li>`).join('')}</ul>` : ''}
          ${its.length || ml.length ? `<ol class="itens">${juntarRefeicoes(ml, its.map((id, j) => {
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
                ${btnG(p, 'g-item')}
              </div></li>`;
          })).join('')}</ol>` : ''}${its.length ? rotaGoogle(m, bi) : `<p class="vazio">${m.tipo.includes('artida') ? 'Dia de devolver a autocaravana. Aproveite a manhã perto da casa.' : 'Dia livre. Descanse ou junte um sítio da lista abaixo.'}</p>`}
          ${planoBHTML(m, bi)}
        </section>`;
      });

      const extra = b.x, out = outros[bi];
      const linhaPor = id => `<li><span><b>${esc(POI[id].n)}</b> <small>${fmtH(POI[id].h)}</small></span>
        <select data-acao="por" data-id="${id}" data-de="${bi}"><option value="">Pôr no dia...</option>${opcoesDias}</select></li>`;
      if (extra.length || out.length) {
        h += `<details class="mais"><summary>Mais sítios nesta zona (${extra.length + out.length})</summary>
          ${extra.length ? `<p class="nota">Do que escolheu, sem tempo nos dias desta zona:</p><ul>${extra.map(linhaPor).join('')}</ul>` : ''}
          ${out.length ? `<p class="nota">Outros sítios aqui perto:</p><ul>${out.map(linhaPor).join('')}</ul>` : ''}</details>`;
      }
      const recs = D.recs.filter(x => 'rcb'.includes(x[4])).map(x => [km(ref2(b), { lat: x[0], lng: x[1] }), x]).filter(r => r[0] < 8).sort((p, q) => p[0] - q[0]).slice(0, 5);
      if (recs.length) {
        h += `<details class="mais"><summary>Dicas Your Key para comer e beber perto (${recs.length})</summary><ul>${recs.map(r => `<li><span><b>${esc(r[1][2])}</b> <small>${esc(r[1][3])}</small></span><small>${fmtDist(r[0])}</small></li>`).join('')}</ul></details>`;
      }
      h += `<div class="pop-acoes" style="margin-top:.6rem">
        <button class="btn link" data-acao="refazer" data-bi="${bi}">Reorganizar os dias desta zona</button>
        ${S.B.length > 1 ? `<button class="btn link" data-acao="tirarBase" data-bi="${bi}">Tirar esta zona</button>` : ''}</div>
      </article>`;
    });

    h += cartaoImprevistos();
    const livres = D.zonas.filter(z => !S.B.some(b => b.z === z.id) && (z.id !== 'ps' || totalNoites() >= 3));
    h += `<div class="cartao">
      ${livres.length ? `<label class="form">Dormir também noutra zona <select data-acao="porBase"><option value="">escolher zona...</option>${livres.map(z => `<option value="${z.id}">${esc(z.n)} (${esc(z.base)})</option>`).join('')}</select></label>
      <p class="nota">Acrescentar ou tirar uma zona refaz a distribuição dos dias.</p>` : ''}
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
        <p class="nota">Bom sítio para dormir: ${esc(z.base)}. ${alojDaZona(z.id, 2).length} alojamento${alojDaZona(z.id, 2).length === 1 ? '' : 's'} Your Key nesta zona.</p>
        <ul>${ps.map(p => `<li data-acao="focoPoi" data-id="${p.id}"><b>${esc(p.n)}</b><span>${fmtH(p.h)}</span></li>`).join('')}</ul></article>`;
    });
    $('#explorarIntro').innerHTML = `Para ver tudo com calma recomendamos cerca de <b>${Math.round(totMad)} dias na Madeira</b> e <b>${totPS} no Porto Santo</b>, a 7 horas por dia. Ao lado de cada zona está o tempo que ela merece; ao lado de cada sítio, o tempo para o visitar. Toque num sítio para o ver no mapa.`;
    $('#zonas').innerHTML = cartoes.join('');
  }

  // ---------- aluguer ----------
  const FROTA = [
    { t: 0, n: 'Campervan', d: '2 a 3 pessoas · até 6 m', txt: 'A mais fácil de conduzir nas estradas estreitas da ilha.', p: PRECO.aluguer[0] },
    { t: 1, n: 'Perfilada', d: '4 pessoas · 6 a 7,5 m', txt: 'Mais espaço e casa de banho a bordo. Algumas estradas de serra pedem cuidado.', p: PRECO.aluguer[1] },
    { t: 2, n: 'Capuchinha', d: '5 a 6 pessoas · mais de 7,5 m', txt: 'Para famílias. Na Madeira convém planear bem por onde passar.', p: PRECO.aluguer[2] },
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
    limitesDatas(f);
  }
  async function pedirOrcamento(via) {
    const f = $('#orc');
    if (!validarDatas(f, true)) return;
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
    if (tab === 'planear') { if (!map.hasLayer(camadaPlano)) camadaPlano.addTo(map); desenharPlano(!!S); } else { map.removeLayer(camadaPlano); $('#filtroDias').hidden = true; }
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
  function verDiaNoMapa(k) {
    UI.diaMapa = k;
    if (telemovel()) { abrirMapa(true); setTimeout(() => desenharPlano(true), 120); }
    else desenharPlano(true);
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
        S.B[nb].d[nd] = ordenarDia(nb, nd, [...S.B[nb].d[nd], id]);
        atualizar(); break;
      }
      case 'tirar': S.B[bi].d[di] = S.B[bi].d[di].filter(x => x !== id); S.B[bi].x.unshift(id); atualizar(); break;
      case 'trocarAloj': S.B[bi].yk = +el.value; reordenarCasa(bi); atualizar(); break;
      case 'usarAloj': S.B[bi].yk = +id; reordenarCasa(bi); map.closePopup(); atualizar(); toast('Alojamento escolhido em ' + ZONA[S.B[bi].z].n + '.'); break;
      case 'verAloj': focar(ALOJ[id].lat, ALOJ[id].lng, marcadorAloj[id]); break;
      case 'focoPoi': focarPoi(id); break;
      case 'refazer': encher(bi, prioridade([...S.B[bi].d.flat(), ...S.B[bi].x])); atualizar(); toast('Dias de ' + ZONA[S.B[bi].z].n + ' reorganizados.'); break;
      case 'tirarBase': {
        const zs = S.B.filter((_, i) => i !== bi).map(b => b.z);
        replanear(zs); toast('Zona tirada. As noites e os sítios foram redistribuídos.'); break;
      }
      case 'porBase': {
        if (!el.value) return;
        replanear([...S.B.map(b => b.z), el.value]); toast('Zona acrescentada. Os dias foram redistribuídos.'); break;
      }
      case 'addPoi': adicionarPoi(id); break;
      case 'porAqui': {
        S.B.forEach(b => { b.x = b.x.filter(x => x !== id); b.d = b.d.map(d => d.filter(x => x !== id)); });
        S.B[bi].d[di] = ordenarDia(bi, di, [...S.B[bi].d[di], id]);
        atualizar(); toast(`${POI[id].n} entrou no dia.`); break;
      }
      case 'porBaseZ': replanear([...S.B.map(b => b.z), el.dataset.z]); toast('Zona acrescentada. Os dias foram redistribuídos.'); break;
      case 'orc': S.o = Math.max(0, +el.value || 0); atualizar(); break;
      case 'refeicao': {
        const k = el.dataset.k, R = refs();
        S.ref = R.includes(k) ? R.replace(k, '') : REFEICOES.map(r => r.k).filter(x => x === k || R.includes(x)).join('');
        UI.ref = new Set(S.ref);
        if (k === 'a') S.B.forEach((b, i) => encher(i, prioridade([...b.d.flat(), ...b.x]))); // o almoço muda o tempo dos dias
        atualizar(); renderFormulario();
        toast(`${REF[k].l} ${S.ref.includes(k) ? 'fora' : 'em casa'}.${k === 'a' ? ' Os dias foram reorganizados.' : ''}`); break;
      }
      case 'passarNoite': {
        const de = +el.dataset.de, para = +el.dataset.para;
        S.B[de].n--; S.B[para].n++; normalizar(); arrumarExtras(de); arrumarExtras(para);
        atualizar(); toast(`Uma noite passou para ${ZONA[S.B[para].z].n}. As datas das reservas mudaram.`); break;
      }
      case 'tam': S.t = UI.t = +el.dataset.t; renderFormulario(); construirCamadas(); atualizar(); toast(`Autocaravana: ${TAMANHOS[S.t].l}.`); break;
      case 'partilhar': partilhar(); break;
      case 'imprimir': window.print(); break;
      case 'limparOpcoes': abrirLimpar(); break;
      case 'verDia': verDiaNoMapa(+el.dataset.k); break;
      case 'editar': preencherFormulario(); $('#form').hidden = false; $('#form').scrollIntoView({ behavior: 'smooth' }); break;
      case 'novo': apagarPlano(); break;
      case 'irAluguer': irPara('aluguer'); break;
      case 'escolherCarro': UI.t = +el.dataset.t; if (S) { S.t = UI.t; guardar(); renderPlano(); } renderFormulario(); construirCamadas(); renderAluguer(); break;
      default: return;
    }
    if (ev) ev.preventDefault();
  }
  function replanear(zs) {
    const ps = zs.includes('ps');
    const P = { s: S.s, e: addDias(S.s, totalNoites()), a: S.a, c: S.c, r: S.r, t: S.t, i: S.i, ps, nb: 0, zs: zs.filter(z => z !== 'ps'), o: S.o, al: S.al, ref: refs() };
    planear(P); atualizar(true);
  }
  function adicionarPoi(id) {
    const p = POI[id];
    let best = -1, bt = Infinity;
    S.B.forEach((b, bi) => { const t = tv('Z' + b.z, id); if (t != null && t < bt) { bt = t; best = bi; } });
    if (best < 0) { toast('Para este sítio acrescente o Porto Santo às zonas onde dorme.'); return; }
    S.B.forEach(b => (b.x = b.x.filter(x => x !== id)));
    S.B[best].x.unshift(id); arrumarExtras(best);
    map.closePopup(); atualizar();
    const ficou = S.B[best].x.includes(id);
    toast(ficou ? `Sem tempo livre em ${ZONA[S.B[best].z].n}: ${p.n} ficou em "Mais sítios".` : `${p.n} entrou no plano.`);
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
    const rf = e.target.closest('[data-ref]');
    if (rf) { const k = rf.dataset.ref; UI.ref.has(k) ? UI.ref.delete(k) : UI.ref.add(k); renderFormulario(); return; }
    const chip = e.target.closest('[data-int]');
    if (chip) { const k = chip.dataset.int; UI.i.has(k) ? UI.i.delete(k) : UI.i.add(k); renderFormulario(); return; }
    const zc = e.target.closest('[data-zona]');
    if (zc) { const k = zc.dataset.zona; UI.zs.has(k) ? UI.zs.delete(k) : UI.zs.add(k); renderFormulario(); return; }
    const tm = e.target.closest('[data-tam]'); if (tm) { UI.t = +tm.dataset.tam; renderFormulario(); if (!S) construirCamadas(); return; }
    const nb = e.target.closest('[data-nb]'); if (nb) { UI.nb = +nb.dataset.nb; renderFormulario(); return; }
    const el = e.target.closest('[data-acao]');
    if (el && el.tagName !== 'SELECT' && el.tagName !== 'INPUT') acao(el, e);
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.matches('select[data-acao], input[data-acao]')) acao(el, e);
    if (el.closest('#form') && ['ini', 'fim', 'ps'].includes(el.name)) renderFormulario();
    if (el.closest('#form, #orc') && ['ini', 'fim'].includes(el.name)) validarDatas(el.form);
    if (el.matches('[data-camada]')) mostrarCamada(el.dataset.camada, el.checked);
    if (el.id === 'so24' || el.id === 'soCabe') construirCamadas();
  });
  $('#form').addEventListener('input', e => { if (e.target.name === 'h') { UI.r = +e.target.value; renderFormulario(); } });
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
  $('#limparForm').addEventListener('click', abrirLimpar);
  $('#filtroDias').addEventListener('click', e => {
    const b = e.target.closest('[data-diamapa]');
    if (!b) return;
    UI.diaMapa = b.dataset.diamapa === '' ? null : +b.dataset.diamapa;
    desenharPlano(true);
  });
  L.DomEvent.disableClickPropagation($('#filtroDias')); L.DomEvent.disableScrollPropagation($('#filtroDias'));
  $('#dlgLimpar').addEventListener('close', () => {
    const d = $('#dlgLimpar');
    if (d.returnValue !== 'sim') return;
    const apagar = !!S && !d.querySelector('[name=manter]').checked;
    limparFormulario();
    if (apagar) apagarPlano();
    if (!S) { construirCamadas(); renderAluguer(); }
    $('#form').hidden = false; // com plano o formulário está escondido; vindo do quadro dos custos mostra-se limpo
    $('#form').scrollIntoView({ behavior: 'smooth', block: 'start' });
    toast(apagar ? 'Opções limpas e plano apagado.' : S ? 'Opções limpas. O plano fica como estava até criar outro.' : 'Opções limpas.');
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
    const [ini, fim] = datasIniciais();
    $('#form').ini.value = ini; $('#form').fim.value = fim;
    renderFormulario();
    let tem = await carregarDoLink();
    if (!tem) {
      try { const g = JSON.parse(localStorage.getItem('ykm-plano') || 'null'); if (g && g.B) { S = g; S.r = horas(S.r); normalizar(); tem = true; } } catch (e) { /* */ }
    }
    if (tem) preencherFormulario();
    construirCamadas();
    irPara('planear');
    renderPlano(); desenharPlano(true);
    if (tem) guardar();
  })();
})();
