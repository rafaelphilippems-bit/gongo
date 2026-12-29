// Tela do treino em andamento.
import * as n from './nucleo.js';
import * as som from './som.js';
import { icones } from './icones.js';
import { dados, gravarSessao, novoId, salvarRegistro } from './dados.js';
import { $, esc, segmentos, tubo, corNaTela, avisar } from './visual.js';
import { perguntar } from './folha.js';
import { avancar, poucoMovimento } from './mola.js';

let s = null, quadro = 0, laco = 0, trava = null, aoFim = null;
export const ativo = () => !!s;

/* ---------- Tela sempre acesa ---------- */
async function acender() {
  if (!s || !dados.ajustes.telaAcesa || trava || document.hidden) return;
  if (!navigator.wakeLock) return avisar('Este navegador não mantém a tela acesa. Aumente o tempo de tela nos ajustes do Android.');
  try {
    const t = await navigator.wakeLock.request('screen');
    if (!s) return void t.release();
    trava = t;
    t.addEventListener('release', () => { if (trava === t) trava = null; });
  } catch { avisar('A tela pode apagar: o Android recusou mantê-la acesa. Verifique a economia de bateria.'); }
}
const apagarTrava = () => { trava?.release().catch(() => {}); trava = null; };

document.addEventListener('visibilitychange', () => {
  if (!s) return;
  if (document.hidden) return guardarSessao();
  acender(); som.retomarAudio(); passar(); ressoar();
});
addEventListener('pagehide', () => s && guardarSessao());

/* ---------- Relógio ---------- */
const guardarSessao = () => s && gravarSessao({ treino: s.t, pos: s.pos, ac: s.ac, em: s.em });
const ressoar = () => { if (s?.rodando) som.agendar(s.linha, s.pos, dados.ajustes, true); };
const ancorar = () => { s.base = Date.now() - s.pos; };

function passar() {
  if (!s) return;
  if (s.rodando) {
    const agora = Date.now() - s.base;
    if (agora < s.pos) ancorar(); // o relógio do telefone foi atrasado
    const nova = Math.min(s.linha.total, Math.max(s.pos, agora));
    n.creditar(s.linha, s.pos, nova, s.ac);
    s.pos = nova;
    if (nova >= s.linha.total) return concluir(true);
    som.agendar(s.linha, s.pos, dados.ajustes);
    if (Date.now() - s.guardada > 5000) { s.guardada = Date.now(); guardarSessao(); }
  }
  const i = n.indiceEm(s.linha, s.pos);
  if (i !== s.i) { s.i = i; trocarFase(s.rodando); }
}

function saltar(i) {
  passar();
  if (!s) return;
  if (i >= s.linha.fases.length) return concluir(true);
  s.pos = s.linha.fases[Math.max(0, i)].inicio;
  ancorar(); s.i = -1; passar(); ressoar(); s.txt = ''; pintar();
}

function alternar(rodando) {
  passar();
  if (!s) return;
  s.rodando = rodando;
  if (rodando) { ancorar(); som.ligar(dados.ajustes.volume).then(ressoar); } else { som.silenciar(); guardarSessao(); }
  s.el.classList.toggle('pausado', !rodando);
  s.r.central.innerHTML = rodando ? icones.pausa : icones.play;
  s.r.central.setAttribute('aria-label', rodando ? 'Pausar' : 'Continuar');
  baixo(); pintar();
}

/* ---------- Desenho ---------- */
function baixo() {
  const f = s.linha.fases[s.i];
  const ultimo = s.i === s.linha.fases.length - 1 && f.tipo === 'descanso';
  s.r.baixo.innerHTML = ultimo ? '<button class="botao forte" data-r="finalizar">Finalizar</button>' : s.rodando ? '' : 'Pausado';
}

function trocarFase(anunciar) {
  const { fases } = s.linha, f = fases[s.i], prox = fases[s.i + 1];
  const cor = corNaTela(f.cor);
  s.el.style.setProperty('--c', cor);
  s.r.arco.setAttribute('stroke', cor);
  s.r.icone.innerHTML = icones[f.tipo === 'ativo' ? f.mod : f.tipo];
  s.r.nome.textContent = f.nome;
  s.r.round.textContent = `${f.round || 1}/${s.t.rounds}`;
  s.r.seguir.innerHTML = prox
    ? `<span class="menor">A seguir</span><b style="--c2:${corNaTela(prox.cor)}"><i></i>${esc(prox.nome)} <span class="num">${n.tempo((prox.fim - prox.inicio) / 1000)}</span></b>`
    : '<span class="menor">A seguir</span><b>Fim do treino</b>';
  baixo();
  // Os anéis partem de onde estão na tela e correm até a nova fase.
  if (s.arcoVisto != null && !poucoMovimento()) {
    s.arco = { x: s.arcoVisto - (f.fim - s.pos) / (f.fim - f.inicio), v: s.arco.v };
    s.volta = { x: s.voltaVista - s.pos / s.linha.total, v: s.volta.v };
  }
  if (!anunciar) return;
  // O golpe do anel sai no mesmo instante do sino e da vibração.
  if (f.tipo === 'ativo') bater(s.r.roda, 1.035, 420);
  const aj = dados.ajustes;
  if (aj.vibrar) navigator.vibrate?.(f.tipo === 'ativo' ? 350 : f.tipo === 'descanso' ? [120, 90, 120] : 60);
  if (aj.voz) {
    const abre = f.tipo === 'ativo' && fases[s.i - 1]?.round !== f.round;
    const frase = f.tipo === 'preparo' ? 'Prepara' : f.tipo === 'descanso' ? 'Descansa'
      : (abre && f.round === s.t.rounds && s.t.rounds > 1 ? 'Último round. ' : '') + (f.nome === n.MODALIDADES[f.mod].nome ? n.MODALIDADES[f.mod].voz : f.nome);
    const de = s.i;
    setTimeout(() => { if (s?.i === de && s.rodando) som.falar(frase); }, 1400); // depois do gongo
  }
}

const bater = (el, escala, ms) => { if (!poucoMovimento()) el.animate([{ transform: `scale(${escala})` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.22, 1, .36, 1)' }); };
const mexendo = () => Math.abs(s.arco.x) > 0.0005 || Math.abs(s.volta.x) > 0.0005;

function pintar() {
  if (!s) return;
  const agora = performance.now(), dt = (agora - s.pintado) / 1000;
  s.pintado = agora;
  for (const m of [s.arco, s.volta]) {
    avancar(m, 0, dt, 1, 0.4);
    if (Math.abs(m.x) < 0.0005 && Math.abs(m.v) < 0.01) m.x = m.v = 0;
  }
  const f = s.linha.fases[s.i], falta = f.fim - s.pos;
  const txt = n.tempo(Math.ceil(falta / 1000));
  if (txt !== s.txt) {
    if (s.txt && s.rodando && falta <= 3000 && falta > 0) bater(s.r.relogio, 1.09, 300);
    s.txt = txt;
    s.r.relogio.textContent = txt;
    s.r.relogio.classList.toggle('longo', txt.length > 4);
    // Os dois mudam junto com o relógio grande, para a tela não piscar fora de compasso.
    const resta = Math.ceil((s.linha.total - s.pos) / 1000);
    s.r.restante.textContent = n.tempo(resta);
    s.r.decorrido.textContent = n.tempo(s.linha.total / 1000 - resta);
  }
  const parte = Math.min(1, Math.max(0, falta / (f.fim - f.inicio) + s.arco.x));
  s.arcoVisto = parte;
  s.r.arco.setAttribute('stroke-dasharray', `${(parte * 1000).toFixed(1)} 1000`);
  s.r.arco.style.visibility = parte < 0.002 ? 'hidden' : '';
  const feito = Math.min(1, Math.max(0, s.pos / s.linha.total + s.volta.x));
  s.voltaVista = feito;
  s.r.feito.setAttribute('stroke-dasharray', `${(feito * 1000).toFixed(2)} 1000`);
  s.r.ponto.setAttribute('transform', `rotate(${(feito * 360).toFixed(2)} 180 180)`);
}

const animar = () => { if (!s) return; if (s.rodando) passar(); if (s && (s.rodando || mexendo())) pintar(); quadro = requestAnimationFrame(animar); };

/* ---------- Começo e fim ---------- */
export function comecar(treino, tela, fim, retomada) {
  parar();
  aoFim = fim;
  const linha = n.linhaDoTempo(treino);
  tela.innerHTML = `<section class="rodar" aria-label="Treino em andamento">
    <div class="cabeca"><div><span>Decorrido</span><b class="num" data-e="decorrido"></b></div><div><span>Round</span><b class="num" data-e="round"></b></div><div><span>Restante</span><b class="num" data-e="restante"></b></div></div>
    <div class="seguir" data-e="seguir"></div>
    <div class="roda" data-e="roda"><svg class="anel parado" viewBox="0 0 360 360" aria-hidden="true">${segmentos(treino, 170, 11)}</svg>
      <svg class="anel" viewBox="0 0 360 360" aria-hidden="true">
      <circle data-e="feito" class="feito" cx="180" cy="180" r="170" pathLength="1000"/>
      <circle cx="180" cy="180" r="149" stroke="var(--tinta)" stroke-opacity=".09" stroke-width="18"/>
      <g data-e="arco" stroke-linecap="round">${tubo(149, 18)}</g>
      <g data-e="ponto"><circle cx="350" cy="180" r="8" style="fill:var(--tinta)" stroke="var(--f)" stroke-width="3"/></g></svg>
      <div class="centro"><span data-e="icone"></span><span class="nome" data-e="nome"></span><span class="relogio num" data-e="relogio" role="timer"></span></div></div>
    <div class="meio-baixo" data-e="baixo"></div>
    <div class="controles"><button data-r="sair" aria-label="Encerrar treino">${icones.fechar}</button><button data-r="anterior" aria-label="Etapa anterior">${icones.anterior}</button><button class="central" data-r="alternar" data-e="central"></button><button data-r="proxima" aria-label="Próxima etapa">${icones.proxima}</button><button data-r="trancar" aria-label="Trancar toques">${icones.cadeado}</button></div>
    <div class="tranca" data-e="tranca" hidden><button data-e="soltar">${icones.cadeado}<span>Segure para destravar</span></button></div>
  </section>`;
  const el = $('.rodar', tela), r = {};
  el.querySelectorAll('[data-e]').forEach((x) => { r[x.dataset.e] = x; });
  s = { t: treino, linha, el, r, i: -1, pos: retomada?.pos || 0, ac: retomada?.ac || n.novoAcumulado(), em: retomada?.em || Date.now(), rodando: false, guardada: Date.now(), base: 0, arco: { x: 0, v: 0 }, volta: { x: 0, v: 0 }, arcoVisto: null, voltaVista: 0, pintado: performance.now() };
  ancorar();
  el.addEventListener('click', clicar);
  prepararTranca();
  som.quandoVoltar(ressoar);
  passar();
  acender();
  alternar(!retomada);
  // O laço de apoio mantém o treino andando quando a página não está visível.
  laco = setInterval(passar, 500);
  animar();
}

function clicar(e) {
  const b = e.target.closest('[data-r]');
  if (!b || s.trancado) return;
  const a = b.dataset.r;
  if (a === 'alternar') alternar(!s.rodando);
  if (a === 'proxima') saltar(s.i + 1);
  if (a === 'anterior') saltar(s.pos - s.linha.fases[s.i].inicio > 2500 ? s.i : s.i - 1);
  if (a === 'finalizar') concluir(true);
  if (a === 'trancar') trancar(true);
  if (a === 'sair') pedirSaida();
}

function trancar(sim) {
  s.trancado = sim;
  s.r.tranca.hidden = !sim;
  s.el.classList.toggle('trancado', sim);
}
function prepararTranca() {
  const b = s.r.soltar;
  let espera;
  const inicio = () => { b.classList.add('segurando'); clearTimeout(espera); espera = setTimeout(() => { solta(); if (s) { trancar(false); if (dados.ajustes.vibrar) navigator.vibrate?.(40); } }, 1000); };
  const solta = () => { clearTimeout(espera); b.classList.remove('segurando'); };
  b.addEventListener('pointerdown', (e) => { inicio(); try { b.setPointerCapture(e.pointerId); } catch {} });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) b.addEventListener(ev, solta);
  b.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) inicio(); });
  b.addEventListener('keyup', solta);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
}

export async function pedirSaida() {
  if (!s || s.trancado || s.perguntando) return;
  const rodava = s.rodando;
  alternar(false);
  if (!s) return;
  s.perguntando = true;
  const temAlgo = s.ac.ativo >= 1000;
  const v = await perguntar('Encerrar o treino?', temAlgo ? `Você fez ${n.tempo(s.ac.ativo / 1000)} de exercício até aqui.` : 'Nenhum exercício foi feito ainda.', [
    ...(temAlgo ? [{ valor: 'registrar', texto: 'Encerrar e registrar', tipo: 'forte' }] : []),
    { valor: 'continuar', texto: 'Continuar treino', tipo: temAlgo ? '' : 'forte' },
    { valor: 'descartar', texto: temAlgo ? 'Sair sem registrar' : 'Sair', tipo: 'perigo' },
  ]);
  if (!s) return;
  s.perguntando = false;
  if (v === 'registrar') return concluir(false);
  if (v === 'descartar') { parar(); gravarSessao(null); return aoFim(null); }
  if (rodava) alternar(true);
}

export function montarRegistro({ treino, ac, em }) {
  const seg = (ms) => Math.round(ms / 1000);
  const reg = {
    id: novoId(), nome: treino.nome, mod: treino.mod, em,
    ativo: seg(ac.ativo), descanso: seg(ac.descanso),
    porMod: Object.fromEntries(Object.entries(ac.porMod).map(([m, v]) => [m, seg(v)])),
    rounds: ac.rounds, planejados: treino.rounds,
    pulos: null, tropecos: null, distancia: null, reps: null, calorias: null, estimado: false, esforco: null, nota: '',
  };
  reg.calorias = n.estimarCalorias(reg, dados.ajustes.peso);
  reg.estimado = reg.calorias != null;
  return reg;
}

function concluir(comSinal) {
  const { t, ac, em } = s, aj = dados.ajustes;
  if (comSinal) {
    // No fim natural o gongo já está agendado; no "Finalizar" é preciso tocá-lo agora.
    if (s.pos < s.linha.total) { som.silenciar(); if (aj.sino) som.tocar('fim'); }
    if (aj.vibrar) navigator.vibrate?.([400, 150, 400, 150, 600]);
    if (aj.voz) setTimeout(() => som.falar('Treino concluído'), 3300);
  }
  const fim = aoFim;
  parar();
  if (ac.ativo < 1000) { gravarSessao(null); return fim(null); }
  // Grava antes de mostrar o formulário: fechar o app aqui não perde o treino.
  const reg = montarRegistro({ treino: t, ac, em });
  if (salvarRegistro(reg)) gravarSessao(null);
  else avisar('O telefone está sem espaço para gravar o treino.');
  fim(reg.id);
}

function parar() {
  if (!s) return;
  cancelAnimationFrame(quadro); clearInterval(laco);
  s = null; apagarTrava(); som.quandoVoltar(null);
}
