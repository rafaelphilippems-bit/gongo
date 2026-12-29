// Folha inferior: sobe por mola, acompanha o dedo e pode ser jogada para baixo.
import { criarMola, projetar, elastico, rastro, poucoMovimento } from './mola.js';
import { $, esc } from './visual.js';

const d = $('#folha'), veu = $('#veu');
let responder = null, altura = 1, arrasto = null, arrastou = false;

const mola = criarMola(0, (y) => {
  const aberto = Math.max(0, Math.min(1, 1 - y / altura));
  d.style.transform = poucoMovimento() ? 'none' : `translateY(${y}px)`;
  d.style.opacity = poucoMovimento() ? aberto : 1;
  veu.style.opacity = aberto;
});

/** Entrega a resposta na hora e deixa a folha sair sem travar a tela. */
function fechar(valor, velocidade = 0) {
  const r = responder;
  if (!r) return;
  responder = null; arrasto = null;
  d.close();
  d.inert = true; d.show(); // deixa de ser modal, mas continua visível enquanto desce
  mola.mudar(altura, { amort: 1, resposta: 0.3, velocidade, fim: () => { d.close(); d.inert = false; } });
  r(valor);
}

/** Pergunta com botões. Resolve com o valor escolhido, ou null se for dispensada. `peca` é um elemento mostrado antes dos botões. */
export function perguntar(titulo, corpo, botoes, peca) {
  responder?.(null);
  if (d.open) d.close();
  d.inert = false;
  d.innerHTML = `<i class="puxador" aria-hidden="true"></i><h2 id="folha-t">${esc(titulo)}</h2><p class="fraca">${esc(corpo)}</p><div class="botoes">${botoes.map((b) => `<button class="botao ${b.tipo || ''}" value="${b.valor}">${esc(b.texto)}</button>`).join('')}</div>`;
  if (peca) $('.botoes', d).before(peca);
  d.setAttribute('aria-labelledby', 'folha-t');
  d.showModal();
  altura = d.offsetHeight || 1;
  mola.fixar(altura);
  mola.mudar(0, { amort: 1, resposta: 0.35 });
  return new Promise((ok) => { responder = ok; });
}

d.addEventListener('click', (e) => {
  if (arrastou) { arrastou = false; return; }
  const b = e.target.closest('button');
  if (b) return fechar(b.value);
  if (e.target === d && e.clientY < d.getBoundingClientRect().top) fechar(null); // toque fora
});
d.addEventListener('cancel', (e) => { e.preventDefault(); fechar(null); });
// O Android pode fechar direto pelo botão voltar, sem passar por "cancel".
d.addEventListener('close', () => { if (responder && !d.open) { const r = responder; responder = null; mola.fixar(altura); r(null); } });

d.addEventListener('pointerdown', (e) => {
  arrastou = false;
  if (!responder || e.clientY < d.getBoundingClientRect().top) return;
  arrasto = { id: e.pointerId, y0: e.clientY, base: 0, ativo: false, r: rastro() };
  arrasto.r.anotar(e.clientY, e.timeStamp);
});
d.addEventListener('pointermove', (e) => {
  const a = arrasto;
  if (!a || e.pointerId !== a.id) return;
  a.r.anotar(e.clientY, e.timeStamp);
  if (!a.ativo) {
    if (Math.abs(e.clientY - a.y0) < 10) return;
    // Começa de onde a folha está agora, mesmo no meio da animação.
    a.ativo = true; a.y0 = e.clientY; mola.parar(); a.base = mola.x;
    try { d.setPointerCapture(e.pointerId); } catch {}
  }
  const y = a.base + e.clientY - a.y0;
  mola.fixar(y < 0 ? elastico(y, altura) : y);
});
const soltar = (e) => {
  const a = arrasto;
  if (!a || e.pointerId !== a.id) return;
  arrasto = null;
  if (!a.ativo) return;
  arrastou = e.type === 'pointerup';
  setTimeout(() => { arrastou = false; }, 50);
  const v = a.r.velocidade(e.timeStamp);
  // A direção do gesto decide; sem velocidade, vale a posição.
  if (e.type === 'pointerup' && (v > 400 || (v > -100 && mola.x + projetar(v) > altura / 2))) fechar(null, v);
  else mola.mudar(0, { amort: 0.8, resposta: 0.35, velocidade: v });
};
d.addEventListener('pointerup', soltar);
d.addEventListener('pointercancel', soltar);
