// Gera os ícones PNG sem dependências externas.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';

const tabela = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b) => {
  let c = 0xffffffff;
  for (const x of b) c = tabela[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const bloco = (tipo, dados) => {
  const corpo = Buffer.concat([Buffer.from(tipo), dados]);
  const tam = Buffer.alloc(4), fim = Buffer.alloc(4);
  tam.writeUInt32BE(dados.length);
  fim.writeUInt32BE(crc(corpo));
  return Buffer.concat([tam, corpo, fim]);
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ROXO = hex('#8E2FB8'), VERDE = hex('#7CC242'), AZUL = hex('#1296E0'), LARANJA = hex('#FF9500'), TINTA = hex('#15171A');
// [início, fim, cor] em voltas, no sentido horário a partir do topo
const ARCOS = [[0.03, 0.4, ROXO], [0.46, 0.6, VERDE], [0.66, 0.83, AZUL], [0.89, 0.97, VERDE]];

function cor(x, y, escala, canto) {
  if (canto) {
    const dx = Math.max(Math.abs(x) - (1 - canto), 0), dy = Math.max(Math.abs(y) - (1 - canto), 0);
    if (Math.hypot(dx, dy) > canto) return null;
  }
  x /= escala; y /= escala;
  const r = Math.hypot(x, y);
  if (r < 0.16) return TINTA;
  if (r < 0.5) return LARANJA;
  const meio = 0.82, esp = 0.12;
  for (const [a, b, c] of ARCOS) {
    const v = (Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1;
    if (v >= a && v <= b && Math.abs(r - meio) < esp) return c;
    for (const p of [a, b]) {
      const t = p * 2 * Math.PI;
      if (Math.hypot(x - meio * Math.sin(t), y + meio * Math.cos(t)) < esp) return c;
    }
  }
  return [255, 255, 255];
}

function png(n, escala, canto) {
  const S = 4, linhas = Buffer.alloc(n * (n * 4 + 1));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let s = 0; s < S * S; s++) {
      const c = cor(((i + ((s % S) + 0.5) / S) / n) * 2 - 1, ((j + (Math.floor(s / S) + 0.5) / S) / n) * 2 - 1, escala, canto);
      if (c) { r += c[0]; g += c[1]; b += c[2]; a++; }
    }
    const o = j * (n * 4 + 1) + 1 + i * 4;
    if (a) { linhas[o] = r / a; linhas[o + 1] = g / a; linhas[o + 2] = b / a; linhas[o + 3] = (a / (S * S)) * 255; }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', ihdr), bloco('IDAT', deflateSync(linhas, { level: 9 })), bloco('IEND', Buffer.alloc(0))]);
}

const pasta = new URL('../icones/', import.meta.url);
writeFileSync(new URL('icone-192.png', pasta), png(192, 0.86, 0.4));
writeFileSync(new URL('icone-512.png', pasta), png(512, 0.86, 0.4));
writeFileSync(new URL('icone-mascara-512.png', pasta), png(512, 0.66, 0));
writeFileSync(new URL('icone-180.png', pasta), png(180, 0.78, 0));
