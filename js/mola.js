// Molas: o movimento parte sempre do valor atual e herda a velocidade, então pode
// ser interrompido e redirecionado a qualquer instante. Sem dependências.

export const poucoMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Avança { x, v } em direção ao alvo. amort 1 = sem balanço; resposta em segundos. */
export function avancar(m, alvo, dt, amort = 1, resposta = 0.35) {
  const w = (2 * Math.PI) / resposta;
  for (let t = Math.min(dt, 0.064); t > 0; t -= 0.004) {
    const h = Math.min(t, 0.004);
    m.v += (w * w * (alvo - m.x) - 2 * amort * w * m.v) * h;
    m.x += m.v * h;
  }
  return m;
}

/** Mola contínua com um único valor. `mudar` troca o alvo sem perder a velocidade. */
export function criarMola(x, desenhar) {
  const m = { x, v: 0 };
  let quadro = 0, antes = 0, alvo = x, op = {};
  const passo = (agora) => {
    avancar(m, alvo, (agora - antes) / 1000, op.amort, op.resposta);
    antes = agora;
    if (Math.abs(m.x - alvo) < 0.4 && Math.abs(m.v) < 12) return chegar();
    desenhar(m.x);
    quadro = requestAnimationFrame(passo);
  };
  const chegar = () => { quadro = 0; m.x = alvo; m.v = 0; desenhar(alvo); op.fim?.(); };
  const parar = () => { cancelAnimationFrame(quadro); quadro = 0; };
  return {
    get x() { return m.x; },
    parar,
    /** Segue o dedo, sem animação. */
    fixar(v) { parar(); m.x = v; m.v = 0; desenhar(v); },
    mudar(novo, opcoes = {}) {
      parar();
      alvo = novo; op = opcoes;
      if (opcoes.velocidade != null) m.v = opcoes.velocidade;
      if (document.hidden) return chegar(); // sem quadros em segundo plano
      antes = performance.now();
      quadro = requestAnimationFrame(passo);
    },
  };
}

/** Onde o gesto pararia sozinho, pela desaceleração da rolagem. Velocidade em px/s. */
export const projetar = (v, taxa = 0.99) => (v / 1000) * taxa / (1 - taxa);
/** Resistência crescente depois do limite. */
export const elastico = (sobra, tamanho, c = 0.55) => (sobra * tamanho * c) / (tamanho + c * Math.abs(sobra));

/** Velocidade a partir dos últimos 100 ms de movimento. */
export function rastro() {
  let p = [];
  return {
    anotar(y, t) { p.push([y, t]); p = p.filter((a) => t - a[1] < 100); },
    velocidade(t) {
      p = p.filter((a) => t - a[1] < 100);
      if (p.length < 2) return 0;
      const [a, b] = [p[0], p.at(-1)];
      return b[1] > a[1] ? ((b[0] - a[0]) / (b[1] - a[1])) * 1000 : 0;
    },
  };
}
