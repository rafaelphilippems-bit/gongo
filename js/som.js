// Sons via Web Audio. De propósito não há <audio>: no Android, um elemento de mídia
// pede o foco de áudio e pausaria o Spotify; o Web Audio toca por cima da música.
import { avisos } from './nucleo.js';

const INICIO_GONGO = 0.14; // silêncio no começo do arquivo
let ctx, saida, gongo, marcados = [], ate = 0, aoVoltar = null;

const arquivo = fetch('sons/sino.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);

/** A gravação do gongo é baixa. Satura de leve para soar bem mais forte sem passar do limite. */
function reforcar(b) {
  if (!b) return b;
  for (let k = 0; k < b.numberOfChannels; k++) {
    const x = b.getChannelData(k);
    let pico = 0;
    for (const v of x) pico = Math.max(pico, Math.abs(v));
    if (pico) for (let i = 0; i < x.length; i++) x[i] = Math.tanh(2.5 * x[i] / pico) * .95;
  }
  return b;
}

/** Precisa ser chamado a partir de um toque na tela. */
export async function ligar(volume) {
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch {}
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -4; limite.ratio.value = 16; limite.attack.value = 0.002;
    saida = ctx.createGain();
    // O compressor compensa o ganho por conta própria; esta folga evita distorcer na saída.
    const folga = ctx.createGain();
    folga.gain.value = 0.7;
    saida.connect(limite).connect(folga).connect(ctx.destination);
    ctx.onstatechange = () => { if (ctx.state === 'running') aoVoltar?.(); };
    arquivo.then((b) => b && ctx.decodeAudioData(b)).then((b) => { gongo = reforcar(b); aoVoltar?.(); }).catch(console.error);
  }
  volumeEm(volume);
  if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 400))]);
}
export const volumeEm = (v) => { if (saida) saida.gain.value = (v / 100) * 1.8; };
export const quandoVoltar = (f) => { aoVoltar = f; };
export const retomarAudio = () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };

function guardar(no) {
  marcados.push(no);
  no.onended = () => { marcados = marcados.filter((x) => x !== no); };
}
function nota(freq, em, dur, vol, tipo = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, em);
  g.gain.exponentialRampToValueAtTime(vol, em + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, em + dur);
  o.connect(g).connect(saida);
  o.start(em); o.stop(em + dur + 0.02);
  guardar(o);
}
function bater(em) {
  // Se o arquivo não carregar, um som sintetizado assume o lugar.
  if (!gongo) { nota(1240, em, 0.9, 0.8, 'triangle'); nota(1870, em, 0.6, 0.4); return; }
  const s = ctx.createBufferSource();
  s.buffer = gongo; s.connect(saida); s.start(em, INICIO_GONGO);
  guardar(s);
}
// O número de toques diz o que aconteceu sem olhar a tela: 1 começa, 2 descansa, 4 acabou.
const TOQUES = {
  inicio: bater,
  descanso: (t) => { bater(t); bater(t + 0.7); },
  fim: (t) => [0, 0.7, 1.4, 2.1].forEach((s) => bater(t + s)),
  bipe: (t) => nota(988, t, 0.14, 1.2, 'triangle'),
};
export const tocar = (som) => { if (ctx) TOQUES[som](ctx.currentTime + 0.03); };

export function silenciar() {
  marcados.forEach((n) => { n.onended = null; try { n.stop(); } catch {} });
  marcados = []; ate = 0;
}

/**
 * Agenda os sons dos próximos 90 s no relógio do áudio. Assim as batidas saem no
 * instante certo mesmo que o Android atrase os timers da página.
 */
export function agendar(linha, pos, aj, recomecar) {
  if (!ctx || ctx.state !== 'running') return;
  if (recomecar) { silenciar(); ate = pos; }
  if (ate - pos > 30000 || ate > linha.total) return;
  const limite = pos + 90000, base = ctx.currentTime + 0.02;
  for (const a of avisos(linha)) {
    if (a.em < ate || a.em >= limite) continue;
    if (a.som === 'bipe' ? !aj.bipes : !aj.sino) continue;
    TOQUES[a.som](Math.max(base, base + (a.em - pos) / 1000));
  }
  ate = limite;
}

export function falar(txt) {
  if (!('speechSynthesis' in window)) return;
  const f = new SpeechSynthesisUtterance(txt);
  f.lang = 'pt-BR'; f.rate = 1.1;
  const voz = speechSynthesis.getVoices().find((v) => /^pt[-_]BR/i.test(v.lang));
  if (voz) f.voice = voz;
  speechSynthesis.cancel(); speechSynthesis.speak(f);
}
