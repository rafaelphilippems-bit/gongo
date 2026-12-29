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

/* No modo noturno cada cor tem a sua versão acesa, em neon. */
const NEON = {
  '#8E2FB8': '#C24DFF', '#E5383B': '#FF3D55', '#1296E0': '#1FB8FF', '#00897B': '#00F0D0', '#F26B1D': '#FF7A1F', '#D81B78': '#FF2FA0',
  '#5B4BD6': '#7F70FF', '#4A6078': '#9DBBE0', '#946B2D': '#E5AE52', '#7CC242': '#5DFF4F', '#FFB000': '#FFD21F',
};
export const noturno = () => document.documentElement.dataset.tema === 'escuro';
export const neon = (hex) => NEON[hex] || hex;
export const corNaTela = (hex) => (noturno() ? neon(hex) : hex);

const circulo = (r, esp, extra = '') => `<circle cx="180" cy="180" r="${r}" pathLength="1000" stroke-width="${+esp.toFixed(1)}"${extra}/>`;
const nucleoAceso = (r, esp) => circulo(r, esp * .8) + circulo(r, esp * .28, ' class="miolo"');

/**
 * Anel que se move: o halo é feito de traços finos empilhados, e não de um filtro
 * de desfoque, que teria de ser recalculado a cada quadro e pesaria no telefone.
 */
const HALO = Array.from({ length: 14 }, (_, i) => [3.7 - i * .2, .012 + .06 * (i / 13) ** 2]);
export function tubo(r, esp) {
  if (!noturno()) return circulo(r, esp);
  return HALO.map(([k, o]) => circulo(r, esp * k, ` stroke-opacity="${o.toFixed(3)}"`)).join('') + nucleoAceso(r, esp);
}

/** Um arco por etapa do treino inteiro. Fica parado, então o halo pode ser desfocado de verdade. */
export function segmentos(treino, r, esp) {
  const { fases, total } = linhaDoTempo(treino);
  const folga = fases.length > 1 ? Math.min(3.2, 420 / fases.length) : 0; // em milésimos da volta
  const arcos = (traco) => fases.map((f) => {
    const ini = (f.inicio / total) * 1000, tam = ((f.fim - f.inicio) / total) * 1000;
    const v = Math.max(tam - folga, tam * 0.5);
    return `<g stroke="${corNaTela(f.cor)}" stroke-dasharray="${v.toFixed(2)} 1000" stroke-dashoffset="${(-ini).toFixed(2)}">${traco}</g>`;
  }).join('');
  if (!noturno()) return arcos(circulo(r, esp));
  return `<g style="filter:blur(${+(esp * .7).toFixed(1)}px)">${arcos(circulo(r, esp * 1.5))}</g>${arcos(nucleoAceso(r, esp))}`;
}
export const anel = (treino, r, esp) => `<svg class="anel" viewBox="0 0 360 360" aria-hidden="true">${segmentos(treino, r, esp)}</svg>`;

export const passo = (campo, valor, rotulo) => `<span class="passo">
  <button type="button" data-passo="${campo}" data-d="-1" aria-label="Diminuir ${esc(rotulo)}">${icones.menos}</button>
  <input data-valor="${campo}" value="${valor}" inputmode="numeric" autocomplete="off" aria-label="${esc(rotulo)}">
  <button type="button" data-passo="${campo}" data-d="1" aria-label="Aumentar ${esc(rotulo)}">${icones.mais}</button></span>`;

let relogio;
/** Mensagem curta. Com `acao`, mostra um botão (por exemplo, Desfazer). */
export function avisar(txt, rotulo, acao) {
  const el = $('#aviso');
  el.textContent = txt;
  const fechar = () => el.classList.remove('on');
  el.classList.toggle('com-acao', !!acao);
  if (acao) {
    const b = document.createElement('button');
    b.textContent = rotulo;
    b.onclick = () => { fechar(); acao(); };
    el.append(b);
  }
  el.classList.add('on');
  clearTimeout(relogio); relogio = setTimeout(fechar, acao ? 7000 : 3200);
}
