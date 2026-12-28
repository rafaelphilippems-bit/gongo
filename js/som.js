// Sons via Web Audio. De propósito não há <audio>: no Android, um elemento de mídia
// pede o foco de áudio e pausaria o Spotify; o Web Audio toca por cima da música.
import { avisos } from './nucleo.js';

const INICIO_SINO = 0.14; // silêncio no começo do arquivo
let ctx, saida, sino, marcados = [], ate = 0, aoVoltar = null;

const arquivo = fetch('sons/sino.mp3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);

/** Precisa ser chamado a partir de um toque na tela. */
export async function ligar(volume) {
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'transient'; } catch {}
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -4; limite.ratio.value = 16; limite.attack.value = 0.002;
    saida = ctx.createGain();
    saida.connect(limite).connect(ctx.destination);
    ctx.onstatechange = () => { if (ctx.state === 'running') aoVoltar?.(); };
    arquivo.then((b) => b && ctx.decodeAudioData(b)).then((b) => { sino = b; aoVoltar?.(); }).catch(console.error);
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
  if (!sino) { nota(1240, em, 0.9, 0.6, 'triangle'); nota(1870, em, 0.6, 0.25); return; }
  const s = ctx.createBufferSource();
  s.buffer = sino; s.connect(saida); s.start(em, INICIO_SINO);
  guardar(s);
}
const TOQUES = {
  sino: (t) => bater(t),
  fim: (t) => { bater(t); bater(t + 0.55); bater(t + 1.1); },
  descanso: (t) => { nota(294, t, 0.45, 0.6, 'triangle'); nota(196, t + 0.2, 0.7, 0.7, 'triangle'); },
  bipe: (t) => nota(988, t, 0.12, 0.45),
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
