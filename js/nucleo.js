// Lógica pura: sem DOM, sem armazenamento. Tudo aqui é testado em testes/nucleo.test.mjs.

// met: intensidade aproximada (Compendium of Physical Activities), usada só para estimar calorias.
export const MODALIDADES = Object.assign(Object.create(null), {
  corda: { nome: 'Corda', cor: '#8E2FB8', met: 11.8, campos: ['pulos', 'tropecos'], voz: 'Pula!' },
  corrida: { nome: 'Corrida', cor: '#E5383B', met: 8.3, campos: ['distancia'], voz: 'Corre!' },
  caminhada: { nome: 'Caminhada', cor: '#1296E0', met: 3.5, campos: ['distancia'], voz: 'Anda!' },
  bike: { nome: 'Bike', cor: '#00897B', met: 7, campos: ['distancia'], voz: 'Pedala!' },
  hiit: { nome: 'HIIT', cor: '#F26B1D', met: 8, campos: ['reps'], voz: 'Vai!' },
  tabata: { nome: 'Tabata', cor: '#D81B78', met: 8, campos: ['reps'], voz: 'Vai!' },
  boxe: { nome: 'Boxe', cor: '#5B4BD6', met: 7.8, campos: ['reps'], voz: 'Luta!' },
  circuito: { nome: 'Circuito', cor: '#4A6078', met: 8, campos: ['reps'], voz: 'Vai!' },
  outro: { nome: 'Outro', cor: '#946B2D', met: 6, campos: ['reps'], voz: 'Vai!' },
});
export const COR_DESCANSO = '#7CC242';
export const COR_PREPARO = '#FFB000';
const MET_DESCANSO = 1.5;
const CORES_EXTRAS = ['#1296E0', '#F26B1D', '#8E2FB8', '#E5383B', '#00897B', '#D81B78', '#5B4BD6'];

export const LIMITES = { rounds: [1, 99], preparo: [0, 300], etapa: [0, 5999] };
export const limitar = (v, [a, b]) => Math.min(b, Math.max(a, v));

/* ---------- Treino ---------- */
// treino = { id, nome, mod, preparo, rounds, etapas: [{ mod | 'descanso', nome, seg }] }

export const ehSimples = (t) =>
  t.etapas.length === 2 && t.etapas[0].mod !== 'descanso' && t.etapas[1].mod === 'descanso';

export const nomeEtapa = (e) =>
  e.nome || (e.mod === 'descanso' ? 'Descanso' : MODALIDADES[e.mod].nome);

/** Uma cor por etapa. Se a mesma modalidade se repete no circuito, usa outra cor livre. */
export function coresDasEtapas(etapas) {
  const usadas = new Set(etapas.map((e) => MODALIDADES[e.mod]?.cor));
  const vistas = new Map();
  return etapas.map((e) => {
    if (e.mod === 'descanso') return COR_DESCANSO;
    const chave = `${e.mod}|${nomeEtapa(e)}`;
    if (vistas.has(chave)) return vistas.get(chave);
    let cor = MODALIDADES[e.mod].cor;
    if ([...vistas.values()].includes(cor)) {
      cor = CORES_EXTRAS.find((c) => !usadas.has(c)) || cor;
      usadas.add(cor);
    }
    vistas.set(chave, cor);
    return cor;
  });
}

/** Linha do tempo em ms. Preparo só uma vez; o descanso do último round conta. */
export function linhaDoTempo(t) {
  const fases = [];
  let em = 0;
  const por = (f, seg) => {
    if (seg <= 0) return;
    fases.push({ ...f, inicio: em, fim: em + seg * 1000 });
    em += seg * 1000;
  };
  const cores = coresDasEtapas(t.etapas);
  por({ tipo: 'preparo', nome: 'Preparar', cor: COR_PREPARO, round: 0 }, t.preparo);
  for (let r = 1; r <= t.rounds; r++) {
    t.etapas.forEach((e, i) => por({
      tipo: e.mod === 'descanso' ? 'descanso' : 'ativo',
      mod: e.mod, nome: nomeEtapa(e), cor: cores[i], round: r,
    }, e.seg));
    const doRound = fases.filter((f) => f.round === r && f.tipo === 'ativo');
    if (doRound.length) doRound.at(-1).fechaRound = true;
  }
  return { fases, total: em };
}

/** Totais em segundos. `total` não inclui o preparo. */
export function totais(t) {
  let ativo = 0, descanso = 0;
  for (const e of t.etapas) e.mod === 'descanso' ? (descanso += e.seg) : (ativo += e.seg);
  ativo *= t.rounds; descanso *= t.rounds;
  return { ativo, descanso, total: ativo + descanso, preparo: t.preparo };
}

export function indiceEm(linha, pos) {
  const i = linha.fases.findIndex((f) => pos < f.fim);
  return i < 0 ? linha.fases.length - 1 : i;
}

/** Sons de cada momento. Os bipes marcam os 3 segundos finais da fase. */
export function avisos(linha) {
  const lista = [];
  for (const f of linha.fases) {
    if (f.tipo === 'ativo') lista.push({ em: f.inicio, som: 'inicio' });
    if (f.tipo === 'descanso') lista.push({ em: f.inicio, som: 'descanso' });
    for (const s of [3, 2, 1]) if (f.fim - s * 1000 > f.inicio) lista.push({ em: f.fim - s * 1000, som: 'bipe' });
  }
  lista.push({ em: linha.total, som: 'fim' });
  return lista;
}

export const novoAcumulado = () => ({ ativo: 0, descanso: 0, porMod: {}, rounds: 0, feitos: {} });

/** Soma ao acumulado o que foi realmente vivido entre duas posições (o que foi pulado não conta). */
export function creditar(linha, de, ate, ac) {
  for (const f of linha.fases) {
    const ms = Math.min(ate, f.fim) - Math.max(de, f.inicio);
    if (ms <= 0) continue;
    if (f.tipo === 'ativo') {
      ac.ativo += ms;
      ac.porMod[f.mod] = (ac.porMod[f.mod] || 0) + ms;
      if (f.fechaRound && ate >= f.fim && !ac.feitos[f.round]) { ac.feitos[f.round] = 1; ac.rounds++; }
    } else if (f.tipo === 'descanso') ac.descanso += ms;
  }
  return ac;
}

/* ---------- Registro ---------- */

export function camposDoRegistro(reg) {
  const campos = new Set();
  for (const m of [reg.mod, ...Object.keys(reg.porMod || {})]) MODALIDADES[m]?.campos.forEach((c) => campos.add(c));
  return ['pulos', 'tropecos', 'distancia', 'reps'].filter((c) => campos.has(c));
}

const COM_DISTANCIA = ['corrida', 'caminhada', 'bike'];
const segundosDe = (reg, mods) => mods.reduce((s, m) => s + (reg.porMod?.[m] || 0), 0);
export const segCorda = (reg) => segundosDe(reg, ['corda']);
export const segDistancia = (reg) => segundosDe(reg, COM_DISTANCIA);

export function pulosPorMinuto(reg) {
  const s = segCorda(reg);
  return reg.pulos && s ? reg.pulos / (s / 60) : null;
}
/** Segundos por km */
export function ritmo(reg) {
  const s = segDistancia(reg);
  return reg.distancia && s ? s / reg.distancia : null;
}

export function estimarCalorias(reg, peso) {
  if (!peso) return null;
  const ppm = pulosPorMinuto(reg);
  let metSeg = reg.descanso * MET_DESCANSO;
  for (const [m, s] of Object.entries(reg.porMod)) {
    let met = MODALIDADES[m]?.met ?? 6;
    if (m === 'corda' && ppm) met = ppm < 100 ? 8.8 : ppm <= 120 ? 11.8 : 12.3;
    metSeg += s * met;
  }
  return Math.round((metSeg / 60) * 3.5 * peso / 200);
}

/** Até seis números para a imagem compartilhada, só os que existem, do mais ao menos importante. */
export function itensDoCartao(r) {
  const ppm = pulosPorMinuto(r), rit = ritmo(r);
  return [
    r.pulos && ['Pulos', num(r.pulos)],
    r.distancia && ['Quilômetros', num(r.distancia, 2)],
    r.reps && ['Repetições', num(r.reps)],
    r.calorias && ['Calorias', `${r.estimado ? '≈ ' : ''}${num(r.calorias)}`],
    ['Início', new Date(r.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })],
    ['Tempo ativo', tempo(r.ativo)],
    r.planejados && ['Rounds', r.rounds === r.planejados ? String(r.rounds) : `${r.rounds}/${r.planejados}`],
    ppm && ['Pulos por minuto', num(ppm)],
    rit && ['Ritmo por km', tempo(rit)],
    r.esforco && ['Esforço', `${r.esforco}/10`],
    r.tropecos != null && ['Tropeços', num(r.tropecos)],
  ].filter(Boolean).slice(0, 6);
}

/* ---------- Datas e progresso ---------- */

const d2 = (n) => String(n).padStart(2, '0');
export const chaveDia = (d) => `${d.getFullYear()}-${d2(d.getMonth() + 1)}-${d2(d.getDate())}`;
export function inicioSemana(data) {
  const d = new Date(data);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
const somaDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** Semanas seguidas com a meta cumprida. A semana atual só soma quando for cumprida; nunca zera antes de acabar. */
export function sequencia(regs, meta, agora = new Date()) {
  const cont = {};
  for (const r of regs) { const k = chaveDia(inicioSemana(r.em)); cont[k] = (cont[k] || 0) + 1; }
  let sem = inicioSemana(agora);
  let n = (cont[chaveDia(sem)] || 0) >= meta ? 1 : 0;
  for (sem = somaDias(sem, -7); (cont[chaveDia(sem)] || 0) >= meta; sem = somaDias(sem, -7)) n++;
  return n;
}

export const METRICAS = {
  minutos: { nome: 'Minutos', un: 'min' },
  pulos: { nome: 'Pulos', un: 'pulos' },
  ppm: { nome: 'Pulos/min', un: 'pulos/min' },
  distancia: { nome: 'Distância', un: 'km' },
  calorias: { nome: 'Calorias', un: 'kcal' },
};

export function medir(regs, metrica) {
  const soma = (f) => regs.reduce((s, r) => s + (f(r) || 0), 0);
  if (metrica === 'minutos') return soma((r) => r.ativo) / 60;
  if (metrica === 'ppm') {
    const com = regs.filter((r) => pulosPorMinuto(r));
    const seg = com.reduce((s, r) => s + segCorda(r), 0);
    return seg ? com.reduce((s, r) => s + r.pulos, 0) / (seg / 60) : 0;
  }
  return soma((r) => r[metrica]);
}

/** Períodos do gráfico, do mais antigo ao atual. */
export function periodos(regs, modo, agora = new Date()) {
  const lista = [];
  const n = modo === 'meses' ? 6 : 8;
  for (let i = n - 1; i >= 0; i--) {
    let ini, fim;
    if (modo === 'meses') {
      ini = new Date(agora.getFullYear(), agora.getMonth() - i, 1);
      fim = new Date(agora.getFullYear(), agora.getMonth() - i + 1, 1);
    } else {
      ini = somaDias(inicioSemana(agora), -7 * i);
      fim = somaDias(ini, 7);
    }
    lista.push({ ini, regs: regs.filter((r) => r.em >= +ini && r.em < +fim) });
  }
  return lista;
}

export function recordes(regs) {
  const melhor = (f) => regs.reduce((m, r) => { const v = f(r); return v && (!m || v > m.v) ? { v, r } : m; }, null);
  return {
    ativo: melhor((r) => r.ativo),
    pulos: melhor((r) => r.pulos),
    ppm: melhor(pulosPorMinuto),
    distancia: melhor((r) => r.distancia),
  };
}

/* ---------- Formatos ---------- */

export function tempo(seg) {
  seg = Math.max(0, Math.round(seg));
  const h = Math.floor(seg / 3600), m = Math.floor(seg / 60) % 60, s = seg % 60;
  return h ? `${h}:${d2(m)}:${d2(s)}` : `${m}:${d2(s)}`;
}
/** "1:30", "130" e "90" viram 90 segundos. Retorna null se não der para entender. */
export function lerTempo(txt) {
  const t = String(txt).trim();
  let m = t.match(/^(\d{1,3})[:.,](\d{1,2})$/);
  if (m) return +m[1] * 60 + +m[2];
  if (!/^\d{1,5}$/.test(t)) return null;
  return t.length <= 2 ? +t : +t.slice(0, -2) * 60 + +t.slice(-2);
}
export const num = (v, casas = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas });
/** Aceita "5,2" e "5.2". */
export function lerDecimal(txt) {
  const v = parseFloat(String(txt).trim().replace(',', '.'));
  return Number.isFinite(v) && v > 0 ? v : null;
}
/** Só dígitos: "2.400" vira 2400. */
export function lerInteiro(txt) {
  const s = String(txt).replace(/\D/g, '');
  return s ? Math.min(+s, 9999999) : null;
}

/* ---------- Leitura segura de backup ---------- */

const texto = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const numero = (v, a, b) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : null);
const id = (v) => (typeof v === 'string' && /^[\w-]{1,40}$/.test(v) ? v : null);

export function limparTreino(t) {
  if (!t || !id(t.id) || !MODALIDADES[t.mod] || !Array.isArray(t.etapas)) return null;
  const etapas = t.etapas.slice(0, 30)
    .filter((e) => e && (e.mod === 'descanso' || MODALIDADES[e.mod]))
    .map((e) => ({ mod: e.mod, nome: texto(e.nome, 30), seg: Math.round(numero(e.seg, ...LIMITES.etapa) ?? 0) }));
  if (!etapas.some((e) => e.mod !== 'descanso' && e.seg > 0)) return null;
  return {
    id: t.id, nome: texto(t.nome, 40) || MODALIDADES[t.mod].nome, mod: t.mod, etapas,
    preparo: Math.round(numero(t.preparo, ...LIMITES.preparo) ?? 5),
    rounds: Math.round(numero(t.rounds, ...LIMITES.rounds) ?? 1),
  };
}

export function limparRegistro(r) {
  if (!r || !id(r.id) || !MODALIDADES[r.mod] || !numero(r.em, 1, 8e15)) return null;
  const porMod = {};
  for (const m of Object.keys(MODALIDADES)) { const v = numero(r.porMod?.[m], 0, 1e6); if (v) porMod[m] = v; }
  return {
    id: r.id, nome: texto(r.nome, 40), mod: r.mod, em: r.em, porMod,
    ativo: numero(r.ativo, 0, 1e6) ?? 0, descanso: numero(r.descanso, 0, 1e6) ?? 0,
    rounds: numero(r.rounds, 0, 99) ?? 0, planejados: numero(r.planejados, 0, 99) ?? 0,
    pulos: numero(r.pulos, 0, 1e7), tropecos: numero(r.tropecos, 0, 1e7),
    distancia: numero(r.distancia, 0, 1e5), reps: numero(r.reps, 0, 1e7),
    calorias: numero(r.calorias, 0, 1e5), estimado: r.estimado === true,
    esforco: numero(r.esforco, 1, 10), nota: texto(r.nota, 500),
  };
}
