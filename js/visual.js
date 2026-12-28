// Peças de HTML usadas por mais de uma tela.
import { icones } from './icones.js';
import { linhaDoTempo } from './nucleo.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const $ = (s, el = document) => el.querySelector(s);

/** Tinta clara ou escura, a que tiver mais contraste sobre a cor. */
export function tintaSobre(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.056 ? '#ffffff' : '#15171a';
}

/** Um arco por etapa do treino inteiro. */
export function segmentos(treino, r, esp) {
  const { fases, total } = linhaDoTempo(treino);
  const folga = fases.length > 1 ? Math.min(3.2, 420 / fases.length) : 0; // em milésimos da volta
  return fases.map((f) => {
    const ini = (f.inicio / total) * 1000, tam = ((f.fim - f.inicio) / total) * 1000;
    const v = Math.max(tam - folga, tam * 0.5);
    return `<circle cx="180" cy="180" r="${r}" pathLength="1000" stroke="${f.cor}" stroke-width="${esp}" stroke-dasharray="${v.toFixed(2)} 1000" stroke-dashoffset="${(-ini).toFixed(2)}"/>`;
  }).join('');
}
export const anel = (treino, r, esp) => `<svg class="anel" viewBox="0 0 360 360" aria-hidden="true">${segmentos(treino, r, esp)}</svg>`;

export const passo = (campo, valor, rotulo) => `<span class="passo">
  <button type="button" data-passo="${campo}" data-d="-1" aria-label="Diminuir ${esc(rotulo)}">${icones.menos}</button>
  <input data-valor="${campo}" value="${valor}" inputmode="numeric" autocomplete="off" aria-label="${esc(rotulo)}">
  <button type="button" data-passo="${campo}" data-d="1" aria-label="Aumentar ${esc(rotulo)}">${icones.mais}</button></span>`;

let relogio;
export function avisar(txt) {
  const el = $('#aviso');
  el.textContent = txt; el.classList.add('on');
  clearTimeout(relogio); relogio = setTimeout(() => el.classList.remove('on'), 3200);
}

/** Pergunta em folha inferior. Resolve com o valor do botão, ou null ao fechar. */
export function perguntar(titulo, corpo, botoes) {
  const d = $('#folha');
  if (d.open) d.close();
  d.innerHTML = `<form method="dialog"><h2>${esc(titulo)}</h2><p class="fraca">${esc(corpo)}</p><div class="botoes">${botoes.map((b) => `<button class="botao ${b.tipo || ''}" value="${b.valor}">${esc(b.texto)}</button>`).join('')}</div></form>`;
  d.returnValue = '';
  d.showModal();
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue || null), { once: true }));
}
