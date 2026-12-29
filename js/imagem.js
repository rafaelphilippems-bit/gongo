// Cartão 9:16 do treino, para compartilhar. É desenhado no próprio telefone.
import * as n from './nucleo.js';
import { icones } from './icones.js';
import { neon } from './visual.js';

const L = 1080, A = 1920, MEIO = L / 2;
const FUNDO = '#080a10', TINTA = '#f3f5fa', FRACA = '#a9b2c3';

function carregarIcone(svg, cor) {
  const fonte = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" ').replaceAll('currentColor', cor);
  return new Promise((ok) => {
    const i = new Image();
    i.onload = () => ok(i); i.onerror = () => ok(null);
    i.src = 'data:image/svg+xml,' + encodeURIComponent(fonte);
  });
}

export async function desenharCartao(r) {
  const tela = document.createElement('canvas');
  tela.width = L; tela.height = A;
  const c = tela.getContext('2d');
  const est = getComputedStyle(document.documentElement);
  const base = est.getPropertyValue('--base'), numeros = est.getPropertyValue('--num');
  const mod = n.MODALIDADES[r.mod], cor = neon(mod.cor);
  const icone = await carregarIcone(icones[r.mod], cor);

  /** Escreve centralizado e diminui a letra até caber. */
  const escrever = (txt, x, y, tam, larg, { peso = 700, fam = base, tinta = TINTA } = {}) => {
    do c.font = `${peso} ${tam}px ${fam}`; while (c.measureText(txt).width > larg && (tam -= 2) > 20);
    c.fillStyle = tinta; c.textAlign = 'center'; c.fillText(txt, x, y);
  };
  /** Arco de neon. `de` e `ate` em voltas, a partir do topo. */
  const arco = (raio, esp, de, ate, tinta, aceso = true) => {
    if (ate <= de) return;
    const a = (v) => v * 2 * Math.PI - Math.PI / 2;
    const traco = (w, estilo, brilho, op) => {
      c.save();
      c.globalAlpha = op; c.lineWidth = w; c.strokeStyle = estilo; c.shadowColor = tinta; c.shadowBlur = brilho;
      c.beginPath(); c.arc(MEIO, 830, raio, a(de), a(ate)); c.stroke(); c.restore();
    };
    if (!aceso) return traco(esp * .8, tinta, 0, .2);
    traco(esp * .8, tinta, 70, .9); traco(esp * .8, tinta, 28, 1); traco(esp * .28, '#fff', 0, .85);
  };

  c.fillStyle = FUNDO; c.fillRect(0, 0, L, A);
  const luz = c.createRadialGradient(MEIO, 830, 100, MEIO, 830, 1000);
  luz.addColorStop(0, cor + '26'); luz.addColorStop(1, cor + '00');
  c.fillStyle = luz; c.fillRect(0, 0, L, A);

  // As margens de cima e de baixo ficam livres: os Stories põem botões ali.
  escrever(r.nome || mod.nome, MEIO, 310, 76, 900);
  const d = new Date(r.em);
  const dia = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  escrever(dia[0].toUpperCase() + dia.slice(1), MEIO, 376, 38, 900, { peso: 400, tinta: FRACA });

  // Anel de fora: rounds feitos e não feitos.
  const q = Math.max(1, r.planejados || r.rounds || 1), folga = q > 1 ? Math.min(.012, .3 / q) : 0;
  for (let i = 0; i < q; i++) arco(372, 24, i / q + folga / 2, (i + 1) / q - folga / 2, cor, i < r.rounds);
  // Anel de dentro: quanto do tempo foi de cada modalidade e de descanso.
  const partes = [...Object.entries(r.porMod).map(([m, s]) => [neon(n.MODALIDADES[m].cor), s]), [neon(n.COR_DESCANSO), r.descanso]].filter(([, s]) => s > 0);
  const soma = partes.reduce((s, [, v]) => s + v, 0) || 1, vao = partes.length > 1 ? .012 : 0;
  let em = 0;
  for (const [tinta, s] of partes) { arco(318, 38, em / soma + vao / 2, (em + s) / soma - vao / 2, tinta); em += s; }

  if (icone) c.drawImage(icone, MEIO - 56, 592, 112, 112);
  escrever(mod.nome, MEIO, 758, 50, 440);
  c.save(); c.shadowColor = cor; c.shadowBlur = 46;
  escrever(n.tempo(r.ativo + r.descanso), MEIO, 928, 190, 500, { fam: numeros });
  c.restore();
  escrever('Duração total', MEIO, 992, 36, 440, { peso: 400, tinta: FRACA });

  const itens = n.itensDoCartao(r), porLinha = 3, larg = 310;
  itens.forEach(([rotulo, valor], i) => {
    const linha = Math.floor(i / porLinha), nesta = Math.min(porLinha, itens.length - linha * porLinha);
    const x = MEIO + (i % porLinha - (nesta - 1) / 2) * larg, y = 1375 + linha * 160;
    escrever(valor, x, y, 82, larg - 34, { fam: numeros });
    escrever(rotulo, x, y + 48, 34, larg - 24, { peso: 400, tinta: FRACA });
  });
  escrever('Gongo', MEIO, 1690, 44, 400, { tinta: cor });
  return tela;
}
