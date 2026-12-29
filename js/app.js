import * as n from './nucleo.js';
import * as som from './som.js';
import * as rodar from './rodar.js';
import { icones } from './icones.js';
import { dados, gravar, novoId, salvarTreino, salvarRegistro, remover, acharTreino, acharRegistro, lerSessao, gravarSessao, textoBackup, restaurar } from './dados.js';
import { $, esc, tintaSobre, corNaTela, noturno, anel, passo, avisar } from './visual.js';
import { perguntar } from './folha.js';
import { desenharCartao } from './imagem.js';
import { poucoMovimento } from './mola.js';

const tela = $('#tela'), abas = $('#abas');
const M = n.MODALIDADES;
const RAIZES = ['treinos', 'progresso', 'ajustes'];
let rota = { v: 'treinos' };
let ed = null;           // rascunho do editor
let alvo = null;         // treino que os botões − e + alteram
let pedidoInstalar = null;
let liberado = false;    // o treino só abre a partir de um toque em "Começar"
const pf = { mod: '', metrica: 'minutos', modo: 'semanas', sel: null };

/* ---------- Navegação ---------- */
const ir = (r) => { history.pushState(r, ''); mostrar(r, 1); };
const trocar = (r) => { history.replaceState(r, ''); mostrar(r); };

addEventListener('popstate', async (e) => {
  if (rodar.ativo()) { history.pushState(rota, ''); return rodar.pedirSaida(); }
  if (rota.v === 'editar' && ed?.sujo) {
    history.pushState(rota, '');
    const v = await perguntar('Descartar as alterações?', 'O treino não foi salvo.', [
      { valor: 'ficar', texto: 'Continuar editando', tipo: 'forte' }, { valor: 'sair', texto: 'Descartar', tipo: 'perigo' }]);
    if (v === 'sair') { ed = null; history.back(); }
    return;
  }
  mostrar(e.state || { v: 'treinos' }, -1);
});

let entrada = null;
/** Avançar entra pela direita e voltar entra pela esquerda. Trocar de aba só esmaece. */
function animarEntrada(sentido) {
  entrada?.cancel();
  // Na tela do treino só a opacidade muda: transform deslocaria o que é fixo.
  const lado = poucoMovimento() || rota.v === 'rodar' ? 0 : sentido * 32;
  entrada = tela.animate([{ opacity: 0, transform: lado ? `translateX(${lado}px)` : 'none' }, { opacity: 1, transform: 'none' }], { duration: lado ? 340 : 180, easing: 'cubic-bezier(.22, 1, .36, 1)' });
}

function mostrar(r, sentido) {
  const mudou = rota.v !== r.v || rota.id !== r.id;
  rota = r;
  alvo = null;
  if (r.v !== 'editar') ed = null;
  document.body.classList.toggle('rodando', r.v === 'rodar');
  abas.hidden = !RAIZES.includes(r.v);
  (TELAS[r.v] || TELAS.treinos)(r);
  if (!abas.hidden) desenharAbas();
  if (r.v !== 'rodar') { scrollTo(0, 0); tela.focus({ preventScroll: true }); }
  if (mudou && rota === r) animarEntrada(sentido || 0);
}
function desenharAbas() {
  abas.innerHTML = [['treinos', 'Treinos', 'tabata'], ['progresso', 'Meu Progresso', 'progresso'], ['ajustes', 'Ajustes', 'ajustes']]
    .map(([v, t, i]) => `<button data-a="aba" data-v="${v}" ${rota.v === v ? 'aria-current="page"' : ''}>${icones[i]}${t}</button>`).join('');
}
const cabecalho = (titulo, extra = '') => `<header class="topo sub"><button class="redondo voltar" data-a="voltar" aria-label="Voltar">${icones.voltar}</button><h1>${esc(titulo)}</h1>${extra}</header>`;

const resumoEtapas = (t) => n.ehSimples(t)
  ? `${t.rounds} × ${n.tempo(t.etapas[0].seg)}${t.etapas[1].seg ? ` / ${n.tempo(t.etapas[1].seg)}` : ''}`
  : `${t.rounds} × ${t.etapas.length} etapas`;

const daSemana = () => { const i = +n.inicioSemana(new Date()); return dados.registros.filter((r) => r.em >= i); };

/* ---------- Telas ---------- */
const TELAS = {
  treinos() {
    const feitos = daSemana().length, { meta } = dados.ajustes;
    const lista = [...dados.treinos].sort((a, b) => (b.mod === 'corda') - (a.mod === 'corda'));
    tela.innerHTML = `<header class="topo"><h1>Treinos</h1></header>
      ${pedidoInstalar ? `<div class="instalar"><p><strong>Instale no telefone.</strong> O Gongo abre em tela cheia e funciona sem internet.</p><button class="botao forte" data-a="instalar">Instalar o Gongo</button></div>` : ''}
      <button class="semana-curta" data-a="aba" data-v="progresso"><span><strong>${feitos} de ${meta}</strong> ${meta === 1 ? 'treino' : 'treinos'} nesta semana</span><span class="pontos" aria-hidden="true">${Array.from({ length: meta }, (_, i) => `<i class="${i < feitos ? 'on' : ''}"></i>`).join('')}</span></button>
      ${lista.map((t) => `<button class="linha-treino" data-a="treino" data-id="${t.id}"><span class="mini">${anel(t, 158, 30)}${icones[t.mod]}</span><span class="meio"><strong>${esc(t.nome)}</strong><span class="fraca">${resumoEtapas(t)}</span></span><span class="num">${n.tempo(n.totais(t).total)}</span></button>`).join('')
        || '<div class="vazio"><strong>Nenhum treino por aqui</strong>Crie o primeiro com preparo, exercício, descanso e rounds.</div>'}
      <button class="botao novo" data-a="novo">${icones.mais} Criar treino</button>`;
  },

  treino({ id }) {
    const t = acharTreino(id);
    if (!t) return trocar({ v: 'treinos' });
    alvo = t;
    const cores = n.coresDasEtapas(t.etapas);
    tela.innerHTML = `${cabecalho(t.nome)}
      <div class="previa" data-e="previa"></div>
      <dl class="tres"><div><dt>Ativo</dt><dd class="num" data-e="ativo"></dd></div><div><dt>Descanso</dt><dd class="num" data-e="descanso"></dd></div><div><dt>Preparo</dt><dd class="num" data-e="preparo"></dd></div></dl>
      <div class="campo"><span><strong>Rounds</strong></span>${passo('rounds', t.rounds, 'rounds')}</div>
      <div class="campo" style="display:block">${t.etapas.filter((e) => e.seg > 0).map((e) => {
        const c = corNaTela(cores[t.etapas.indexOf(e)]);
        return `<div class="etapa-lida"><span class="selo" style="--c:${c}">${icones[e.mod]}</span><span>${esc(n.nomeEtapa(e))}</span><span class="pilula" style="--c:${c};--ct:${tintaSobre(c)}">${n.tempo(e.seg)}</span></div>`;
      }).join('')}</div>
      <div class="botoes"><button class="botao forte" data-a="comecar">${icones.play} Começar</button>
      <div class="dupla"><button class="botao" data-a="editar">Editar</button><button class="botao" data-a="duplicar">Duplicar</button></div>
      <button class="botao perigo" data-a="apagar-treino">Apagar treino</button></div>`;
    aoMudarAlvo();
  },

  editar({ id }) {
    if (!ed) {
      const base = id && acharTreino(id);
      ed = base ? structuredClone(base) : { id: novoId(), nome: '', mod: 'corda', preparo: 5, rounds: 10, etapas: [{ mod: 'corda', nome: '', seg: 60 }, { mod: 'descanso', nome: '', seg: 30 }] };
      ed.circuito = !n.ehSimples(ed);
      ed.novo = !base;
    }
    alvo = ed;
    const cores = n.coresDasEtapas(ed.etapas);
    const campo = (nome, dica, c, v) => `<div class="campo"><span><strong>${nome}</strong>${dica ? `<br><span class="fraca menor">${dica}</span>` : ''}</span>${passo(c, v, nome)}</div>`;
    const simples = () => `<div class="fichas" role="group" aria-label="Modalidade">${Object.entries(M).filter(([k]) => k !== 'circuito').map(([k, m]) => `<button class="ficha" data-a="mod" data-v="${k}" aria-pressed="${ed.etapas[0].mod === k}">${icones[k]}${m.nome}</button>`).join('')}</div>
      ${campo('Preparo', 'Só uma vez, no começo', 'preparo', n.tempo(ed.preparo))}
      ${campo('Exercício', '', 'etapas.0', n.tempo(ed.etapas[0].seg))}
      ${campo('Descanso', '', 'etapas.1', n.tempo(ed.etapas[1].seg))}
      ${campo('Rounds', '', 'rounds', ed.rounds)}
      <div class="campo" style="display:block"><button class="botao" data-a="mais-etapa">${icones.mais} Adicionar etapa</button><p class="fraca menor" style="margin-top:8px">Com mais etapas, cada round vira um circuito. Por exemplo: correr, andar, pular corda e descansar.</p></div>`;
    const circuito = () => `${campo('Preparo', 'Só uma vez, no começo', 'preparo', n.tempo(ed.preparo))}
      ${campo('Rounds', 'Repetições do circuito', 'rounds', ed.rounds)}
      <h2>Etapas de cada round</h2>
      ${ed.etapas.map((e, i) => `<div class="etapa" style="--c:${corNaTela(cores[i])}"><div class="tipo"><span class="selo">${icones[e.mod]}</span>
        <select data-mod="${i}" aria-label="Tipo da etapa ${i + 1}">${[...Object.entries(M).filter(([k]) => k !== 'circuito').map(([k, m]) => [k, m.nome]), ['descanso', 'Descanso']].map(([k, nome]) => `<option value="${k}" ${k === e.mod ? 'selected' : ''}>${nome}</option>`).join('')}</select></div>
        ${e.mod === 'descanso' ? '' : `<input class="nome" data-nome="${i}" maxlength="30" value="${esc(e.nome)}" placeholder="Nome próprio, se quiser" aria-label="Nome da etapa ${i + 1}">`}
        <div class="linha"><span class="ordem"><button data-a="sobe" data-i="${i}" aria-label="Subir etapa" ${i ? '' : 'disabled'}>${icones.subir}</button><button data-a="desce" data-i="${i}" aria-label="Descer etapa" ${i < ed.etapas.length - 1 ? '' : 'disabled'}>${icones.descer}</button><button data-a="tira" data-i="${i}" aria-label="Remover etapa" ${ed.etapas.length > 1 ? '' : 'disabled'}>${icones.fechar}</button></span>${passo(`etapas.${i}`, n.tempo(e.seg), `tempo da etapa ${i + 1}`)}</div></div>`).join('')}
      <div class="dupla"><button class="botao" data-a="mais-etapa">${icones.mais} Etapa</button><button class="botao" data-a="mais-descanso">${icones.mais} Descanso</button></div>`;
    tela.innerHTML = `${cabecalho(ed.novo ? 'Novo treino' : 'Editar treino')}
      <label class="entrada"><span>Nome</span><input data-campo="nome" maxlength="40" value="${esc(ed.nome)}" placeholder="Ex.: Corda da manhã" autocomplete="off"></label>
      ${ed.circuito ? circuito() : simples()}
      <p class="fraca menor" style="margin-top:12px">Toque no número para digitar: 130 vira 1:30.</p>
      <div class="fixo"><p><span>Ativo <strong class="num" data-e="ativo"></strong></span><span>Descanso <strong class="num" data-e="descanso"></strong></span><span>Total <strong class="num" data-e="total"></strong></span></p><button class="botao forte" data-a="salvar-treino">Salvar treino</button></div>`;
    aoMudarAlvo();
  },

  rodar({ id, retomar }) {
    const sessao = retomar ? lerSessao() : null;
    const t = sessao ? n.limparTreino(sessao.treino) : acharTreino(id);
    if (!t || rodar.ativo()) return trocar({ v: 'treinos' });
    // Depois de recarregar a página não há toque para ligar o som: volta ao detalhe.
    if (!liberado) return trocar({ v: 'treino', id });
    liberado = false;
    rodar.comecar(structuredClone(t), tela, (reg) => {
      if (reg) trocar({ v: 'registro', id: reg, fim: true });
      else trocar({ v: 'treinos' });
    }, sessao);
  },

  registro({ id, fim }) {
    const r = acharRegistro(id);
    if (!r) return trocar({ v: 'progresso' });
    const campos = n.camposDoRegistro(r);
    const entrada = (c, nome, dica = '', modo = 'numeric') => `<label class="entrada"><span>${nome}</span><input class="grande" data-reg="${c}" inputmode="${modo}" autocomplete="off" value="${r[c] == null ? '' : n.num(r[c], 2)}" placeholder="0">${dica}</label>`;
    tela.innerHTML = `${cabecalho(fim ? 'Treino concluído' : 'Registro')}
      <p><strong>${esc(r.nome)}</strong><br><span class="fraca">${dataLonga(r.em)}${r.planejados ? `, ${r.rounds} de ${r.planejados} rounds` : ''}</span></p>
      <dl class="tres" style="margin-top:20px"><div><dt>Total</dt><dd class="num">${n.tempo(r.ativo + r.descanso)}</dd></div><div><dt>Ativo</dt><dd class="num">${n.tempo(r.ativo)}</dd></div><div><dt>Descanso</dt><dd class="num">${n.tempo(r.descanso)}</dd></div></dl>
      ${campos.includes('pulos') ? entrada('pulos', 'Quantos pulos?', '<span class="dica" data-e="d-pulos"></span>') + entrada('tropecos', 'Tropeços na corda') : ''}
      ${campos.includes('distancia') ? entrada('distancia', 'Distância (km)', '<span class="dica" data-e="d-dist"></span>', 'decimal') : ''}
      ${campos.includes('reps') ? entrada('reps', 'Repetições') : ''}
      <label class="entrada"><span>Calorias (kcal)</span><input class="grande" data-reg="calorias" inputmode="numeric" autocomplete="off" value="${r.calorias != null && !r.estimado ? n.num(r.calorias) : ''}"><span class="dica" data-e="d-kcal"></span></label>
      ${dados.ajustes.peso ? '' : `<label class="entrada" data-e="peso"><span>Seu peso (kg)</span><input data-peso inputmode="decimal" autocomplete="off" placeholder="Ex.: 78"><span class="dica">Só para estimar as calorias. Fica guardado neste telefone.</span></label>`}
      <div class="entrada"><span id="rot-esf">Esforço, de 1 (leve) a 10 (máximo)</span><div class="esforco" role="group" aria-labelledby="rot-esf">${Array.from({ length: 10 }, (_, i) => `<button data-a="esforco" data-v="${i + 1}" aria-pressed="${r.esforco === i + 1}">${i + 1}</button>`).join('')}</div></div>
      <label class="entrada"><span>Observação</span><textarea data-reg="nota" maxlength="500" placeholder="Como foi o treino?">${esc(r.nota)}</textarea></label>
      <div class="botoes"><button class="botao forte" data-a="salvar-registro">Salvar</button><button class="botao" data-a="compartilhar">${icones.compartilhar}Compartilhar imagem</button><button class="botao perigo" data-a="apagar-registro">Apagar registro</button></div>`;
    dicasRegistro(r);
  },

  progresso() {
    const todos = dados.registros, { meta } = dados.ajustes;
    const semana = daSemana(), seq = n.sequencia(todos, meta);
    const ini = n.inicioSemana(new Date()), hoje = n.chaveDia(new Date());
    const dias = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((l, i) => {
      const d = new Date(ini); d.setDate(d.getDate() + i);
      const k = n.chaveDia(d), q = semana.filter((r) => n.chaveDia(new Date(r.em)) === k).length;
      return `<div class="${q ? 'on' : ''} ${k === hoje ? 'hoje' : ''}"><span aria-hidden="true">${l}</span><i role="img" aria-label="${d.toLocaleDateString('pt-BR', { weekday: 'long' })}: ${q || 'nenhum'} treino${q > 1 ? 's' : ''}">${q || ''}</i></div>`;
    }).join('');
    tela.innerHTML = `<header class="topo"><h1>Meu Progresso</h1></header>
      <section class="painel" aria-label="Esta semana"><p><span class="num grande">${semana.length}</span> de ${meta} ${meta === 1 ? 'treino' : 'treinos'} nesta semana</p>
      <p class="fraca">${n.tempo(semana.reduce((s, r) => s + r.ativo, 0))} de exercício${seq ? `. ${seq === 1 ? '1 semana' : `${seq} semanas seguidas`} com a meta cumprida` : ''}</p><div class="dias">${dias}</div></section>
      <div data-e="corpo"></div>`;
    corpoProgresso();
  },

  ajustes() {
    const a = dados.ajustes;
    const chave = (k, nome, dica = '') => `<button class="campo chave" role="switch" aria-checked="${a[k]}" data-a="chave" data-k="${k}"><span><strong>${nome}</strong>${dica ? `<br><span class="fraca menor">${dica}</span>` : ''}</span><i></i></button>`;
    tela.innerHTML = `<header class="topo"><h1>Ajustes</h1></header>
      <div class="campo"><span><strong>Meta semanal</strong><br><span class="fraca menor">Treinos por semana</span></span>${passo('meta', a.meta, 'meta semanal')}</div>
      <div class="campo"><label for="peso"><strong>Seu peso (kg)</strong><br><span class="fraca menor">Para estimar as calorias</span></label><span class="passo"><input id="peso" data-peso inputmode="decimal" autocomplete="off" placeholder="0" style="width:110px;background:var(--faixa)" value="${a.peso ? n.num(a.peso, 1) : ''}"></span></div>
      <h2>Avisos do treino</h2>
      <div class="campo" style="display:block"><label for="vol"><strong>Volume dos avisos</strong><br><span class="fraca menor">Em relação à música. O volume geral é o do telefone.</span></label><input id="vol" type="range" min="10" max="100" step="5" value="${a.volume}" data-volume></div>
      ${chave('sino', 'Gongo', '1 toque no início, 2 no descanso e 4 no fim do treino')}
      ${chave('bipes', 'Bipes nos 3 segundos finais')}
      ${chave('vibrar', 'Vibração')}
      ${chave('voz', 'Voz', 'Diz "Pula!", "Descansa" e "Último round"')}
      <button class="botao" style="margin-top:10px" data-a="testar">Testar os avisos</button>
      <h2>Tela</h2>
      ${chave('telaAcesa', 'Manter a tela acesa no treino', 'Os avisos dependem disso. Se a tela apagar, podem atrasar.')}
      ${chave('noturno', 'Modo noturno', 'Gasta menos bateria em telas OLED')}
      <h2>Backup</h2>
      <p class="fraca">Seus treinos ficam só neste telefone. Guarde uma cópia no Drive ou no e-mail antes de trocar de aparelho ou limpar o Chrome.</p>
      <p class="fraca" style="margin-top:8px">${a.ultimoBackup ? `Última cópia: ${dataLonga(a.ultimoBackup)}.` : 'Nenhuma cópia feita ainda.'}</p>
      <div class="botoes" style="margin-top:14px"><button class="botao" data-a="exportar">Salvar uma cópia</button><button class="botao" data-a="importar">Restaurar uma cópia</button></div>
      <input type="file" id="arquivo" accept=".json,application/json" hidden>
      ${matchMedia('(display-mode: standalone)').matches ? '' : `<h2>Instalar no telefone</h2>${pedidoInstalar ? '<button class="botao forte" data-a="instalar">Instalar o Gongo</button>' : '<p class="fraca">No Chrome, abra o menu ⋮ e toque em "Adicionar à tela inicial" ou "Instalar app".</p>'}`}`;
  },
};

/* ---------- Treino: rounds, tempos e editor ---------- */
function aoMudarAlvo() {
  if (!alvo) return;
  const t = n.totais(alvo), pôr = (e, v) => { const el = $(`[data-e="${e}"]`, tela); if (el) el.textContent = n.tempo(v); };
  for (const k of ['ativo', 'descanso', 'preparo', 'total']) pôr(k, t[k]);
  const p = $('[data-e="previa"]', tela);
  if (p) p.innerHTML = `${anel(alvo, 168, noturno() ? 15 : 20)}<div><span class="num">${n.tempo(t.total)}</span><br><span class="fraca">total</span></div>`;
}
const lerCampo = (c) => c === 'meta' ? dados.ajustes.meta : c.startsWith('etapas.') ? alvo.etapas[+c.slice(7)].seg : alvo[c];
const mostrarCampo = (c) => (c === 'rounds' || c === 'meta' ? lerCampo(c) : n.tempo(lerCampo(c)));
function porCampo(c, v) {
  if (c === 'meta') { dados.ajustes.meta = n.limitar(v, [1, 14]); gravar(); }
  else if (c.startsWith('etapas.')) {
    const e = alvo.etapas[+c.slice(7)];
    e.seg = n.limitar(v, [e.mod === 'descanso' ? 0 : 1, n.LIMITES.etapa[1]]);
  } else alvo[c] = n.limitar(v, n.LIMITES[c]);
  if (alvo === ed && ed) ed.sujo = true;
  else if (alvo && c !== 'meta') gravar();
  const el = $(`[data-valor="${c}"]`, tela);
  if (el) el.value = mostrarCampo(c);
  aoMudarAlvo();
}
function darPasso(c, d) {
  const v = lerCampo(c);
  if (c === 'rounds' || c === 'meta') return porCampo(c, v + d);
  const p = v > 120 || (v === 120 && d > 0) ? 15 : 5; // passos maiores em tempos longos
  porCampo(c, d > 0 ? (Math.floor(v / p) + 1) * p : (Math.ceil(v / p) - 1) * p);
}
// Segurar − ou + repete.
let repete, repetiu = false;
const pararRepeticao = () => { clearTimeout(repete); };
tela.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-passo]');
  if (!b) return;
  repetiu = false;
  pararRepeticao();
  const de = () => { if (!b.isConnected) return; repetiu = true; darPasso(b.dataset.passo, +b.dataset.d); repete = setTimeout(de, 110); };
  repete = setTimeout(de, 450);
});
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, pararRepeticao);
tela.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-passo]')) e.preventDefault(); });

function modDoTreino(t) {
  const mods = [...new Set(t.etapas.filter((e) => e.mod !== 'descanso').map((e) => e.mod))];
  if (mods.length === 1) return mods[0];
  return mods.every((m) => M[m].campos[0] === 'distancia') ? mods[0] : 'circuito';
}
function reeditar() { ed.sujo = true; const y = scrollY; TELAS.editar(rota); scrollTo(0, y); }

/* ---------- Registro ---------- */
const dataLonga = (em) => { const t = new Date(em).toLocaleString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); return t[0].toUpperCase() + t.slice(1); };
function dicasRegistro(r) {
  const dica = (e, v) => { const el = $(`[data-e="${e}"]`, tela); if (el) el.textContent = v; };
  const ppm = n.pulosPorMinuto(r), rit = n.ritmo(r);
  dica('d-pulos', ppm ? `${n.num(ppm)} pulos por minuto` : 'Se não contou, deixe em branco.');
  dica('d-dist', rit ? `Ritmo de ${n.tempo(rit)} por km` : '');
  const k = $('[data-reg="calorias"]', tela);
  if (k) k.placeholder = r.estimado ? `≈ ${n.num(r.calorias)}` : '0';
  dica('d-kcal', r.estimado ? `Estimativa: cerca de ${n.num(r.calorias)} kcal. Digite outro valor se o relógio mostrar.` : r.calorias == null ? 'Digite o valor do relógio ou informe seu peso para estimar.' : '');
}
function reestimar(r) {
  if (r.calorias != null && !r.estimado) return;
  r.calorias = n.estimarCalorias(r, dados.ajustes.peso);
  r.estimado = r.calorias != null;
}

/* ---------- Progresso ---------- */
const casas = (m) => (m === 'distancia' ? 1 : 0);
function valorBonito(teto) {
  if (teto <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(teto));
  return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((x) => x * p).find((x) => x >= teto);
}
function resultado(r) {
  const p = [];
  if (r.pulos) p.push(`${n.num(r.pulos)} pulos`);
  if (r.distancia) p.push(`${n.num(r.distancia, 2)} km`);
  if (r.reps) p.push(`${n.num(r.reps)} repetições`);
  if (r.calorias) p.push(`${r.estimado ? '≈ ' : ''}${n.num(r.calorias)} kcal`);
  return p.join(', ');
}
function corpoProgresso() {
  const el = $('[data-e="corpo"]', tela);
  const todos = [...dados.registros].sort((a, b) => b.em - a.em);
  if (!todos.length) {
    el.innerHTML = '<div class="vazio"><strong>Seu histórico começa no primeiro treino</strong>Ao terminar, anote pulos, distância ou calorias. A evolução e os recordes aparecem aqui.</div><button class="botao forte" data-a="aba" data-v="treinos">Escolher um treino</button>';
    return;
  }
  const mods = Object.keys(M).filter((m) => todos.some((r) => r.mod === m));
  if (!mods.includes(pf.mod)) pf.mod = '';
  const regs = pf.mod ? todos.filter((r) => r.mod === pf.mod) : todos;
  const metricas = Object.keys(n.METRICAS).filter((m) => m === 'minutos' || n.medir(regs, m) > 0);
  if (!metricas.includes(pf.metrica)) pf.metrica = 'minutos';
  const rec = n.recordes(regs);
  const linhaRec = (t, x, v) => x ? `<div class="recorde"><span>${t}<br><span class="fraca menor">${new Date(x.r.em).toLocaleDateString('pt-BR')}</span></span><span class="num">${v}</span></div>` : '';
  const aj = dados.ajustes, dia = 864e5;
  const semCopia = todos.filter((r) => r.em > aj.ultimoBackup).length;
  const lembrar = semCopia >= 8 && Date.now() - Math.max(aj.ultimoBackup, aj.avisoBackup) > 21 * dia;
  let mes = '';
  el.innerHTML = `${lembrar ? `<div class="instalar"><p><strong>${semCopia} treinos sem cópia.</strong> Guarde um backup para não perder o histórico se trocar de telefone.</p><div class="dupla"><button class="botao forte" data-a="exportar">Salvar cópia</button><button class="botao" data-a="adiar">Depois</button></div></div>` : ''}
    ${mods.length > 1 ? `<div class="fichas rola" role="group" aria-label="Filtrar por modalidade"><button class="ficha" data-a="filtro" data-v="" aria-pressed="${!pf.mod}">Todos</button>${mods.map((m) => `<button class="ficha" data-a="filtro" data-v="${m}" aria-pressed="${pf.mod === m}">${icones[m]}${M[m].nome}</button>`).join('')}</div>` : ''}
    <h2 style="margin-top:8px">Evolução</h2>
    ${metricas.length > 1 ? `<div class="fichas rola" role="group" aria-label="O que mostrar">${metricas.map((m) => `<button class="ficha" data-a="metrica" data-v="${m}" aria-pressed="${pf.metrica === m}">${n.METRICAS[m].nome}</button>`).join('')}</div>` : ''}
    <div data-e="grafico"></div>
    <h2>Recordes</h2>
    ${linhaRec('Mais tempo ativo', rec.ativo, rec.ativo && n.tempo(rec.ativo.v))}${linhaRec('Mais pulos em um treino', rec.pulos, rec.pulos && n.num(rec.pulos.v))}${linhaRec('Ritmo de corda mais rápido', rec.ppm, rec.ppm && `${n.num(rec.ppm.v)}/min`)}${linhaRec('Maior distância', rec.distancia, rec.distancia && `${n.num(rec.distancia.v, 2)} km`)}
    <h2>Histórico</h2>
    ${regs.map((r) => {
      const d = new Date(r.em), m = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      const titulo = m === mes ? '' : `<p class="fraca" style="margin:14px 0 2px">${m[0].toUpperCase() + m.slice(1)}</p>`;
      mes = m;
      return `${titulo}<button class="linha-treino" data-a="registro" data-id="${r.id}"><span class="selo" style="--c:${corNaTela(M[r.mod].cor)}">${icones[r.mod]}</span><span class="meio"><strong>${esc(r.nome || M[r.mod].nome)}</strong><span class="fraca menor">${d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' })}${resultado(r) ? `. ${resultado(r)}` : ''}</span></span><span class="num">${n.tempo(r.ativo + r.descanso)}</span></button>`;
    }).join('')}`;
  desenharGrafico(regs);
}

function desenharGrafico(regs) {
  const el = $('[data-e="grafico"]', tela), meses = pf.modo === 'meses';
  const ps = n.periodos(regs, pf.modo).map((p) => ({ ...p, v: n.medir(p.regs, pf.metrica) }));
  const sel = pf.sel == null || pf.sel >= ps.length ? ps.length - 1 : pf.sel;
  const teto = valorBonito(Math.max(...ps.map((p) => p.v))), un = n.METRICAS[pf.metrica].un, cs = casas(pf.metrica);
  const L = 340, base = 140, topo = 18, passoX = L / ps.length, larg = Math.min(24, passoX - 8);
  const curto = (d) => meses ? d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : `${d.getDate()}/${d.getMonth() + 1}`;
  const nome = (p, i) => i === ps.length - 1 ? (meses ? 'Este mês' : 'Esta semana') : meses ? p.ini.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : `Semana de ${p.ini.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}`;
  const barra = (p, i) => {
    const h = p.v > 0 ? Math.max(3, (p.v / teto) * (base - topo)) : 0, x = i * passoX + (passoX - larg) / 2, r = Math.min(4, h);
    const forma = h ? `<path class="barra" d="M${x} ${base}v${-(h - r)}q0 ${-r} ${r} ${-r}h${larg - 2 * r}q${r} 0 ${r} ${r}v${h - r}z"/>` : '';
    return `<g role="button" tabindex="0" data-a="barra" data-i="${i}" class="${i === sel ? 'sel' : ''}" aria-pressed="${i === sel}" aria-label="${nome(p, i)}: ${n.num(p.v, cs)} ${un}"><rect x="${i * passoX}" y="0" width="${passoX}" height="166" fill="transparent"/>${forma}<text x="${x + larg / 2}" y="${base + 18}" text-anchor="middle">${curto(p.ini)}</text></g>`;
  };
  el.innerHTML = `<div class="leitura" aria-live="polite"><span class="num">${n.num(ps[sel].v, cs)}</span> ${un}<br><span class="fraca menor">${nome(ps[sel], sel)}</span></div>
    <svg class="grafico" viewBox="0 0 ${L} 166" role="group" aria-label="${n.METRICAS[pf.metrica].nome} por ${meses ? 'mês' : 'semana'}"><line class="grade" x1="0" x2="${L}" y1="${topo}" y2="${topo}"/><text x="${L}" y="${topo - 5}" text-anchor="end">${n.num(teto, 1)}</text><line class="grade" x1="0" x2="${L}" y1="${base}" y2="${base}"/>${ps.map(barra).join('')}</svg>
    <div class="troca"><details ${pf.tabela ? 'open' : ''}><summary>Ver em tabela</summary></details><span style="display:flex;gap:6px">${[['semanas', '8 semanas'], ['meses', '6 meses']].map(([v, t]) => `<button class="ficha" data-a="modo" data-v="${v}" aria-pressed="${pf.modo === v}">${t}</button>`).join('')}</span></div>
    <table ${pf.tabela ? '' : 'hidden'}><thead><tr><th>Período</th><th>${n.METRICAS[pf.metrica].nome}</th></tr></thead><tbody>${ps.map((p, i) => `<tr><td>${nome(p, i)}</td><td>${n.num(p.v, cs)}</td></tr>`).reverse().join('')}</tbody></table>`;
  $('details', el).addEventListener('toggle', (e) => { pf.tabela = e.target.open; $('table', el).hidden = !pf.tabela; });
}

/* ---------- Ações ---------- */
function baixarArquivo(blob, nome) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: nome }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
const ACOES = {
  aba: ({ v }) => { if (v === 'progresso') pf.sel = null; trocar({ v }); },
  voltar: () => (rota.fim ? trocar({ v: 'progresso' }) : history.back()),
  treino: ({ id }) => ir({ v: 'treino', id }),
  registro: ({ id }) => ir({ v: 'registro', id }),
  novo: () => { ed = null; ir({ v: 'editar' }); },
  editar: () => { ed = null; ir({ v: 'editar', id: rota.id }); },
  comecar: () => iniciar({ v: 'rodar', id: rota.id }),
  duplicar: () => {
    const c = structuredClone(acharTreino(rota.id));
    c.id = novoId(); c.nome = `${c.nome} (cópia)`.slice(0, 40);
    salvarTreino(c); avisar('Treino duplicado'); trocar({ v: 'treino', id: c.id });
  },
  'apagar-treino': () => {
    const desfazer = remover('treinos', rota.id);
    trocar({ v: 'treinos' });
    avisar('Treino apagado', 'Desfazer', () => { desfazer(); if (rota.v === 'treinos') mostrar(rota); });
  },
  mod: ({ v }) => { ed.etapas[0].mod = v; reeditar(); },
  'mais-etapa': () => {
    ed.circuito = true;
    const nova = { mod: ed.etapas.some((e) => e.mod === 'corrida') ? 'caminhada' : 'corrida', nome: '', seg: 60 };
    // Entra antes do descanso final, que costuma fechar o round.
    ed.etapas.splice(ed.etapas.at(-1).mod === 'descanso' ? ed.etapas.length - 1 : ed.etapas.length, 0, nova);
    reeditar();
  },
  'mais-descanso': () => { ed.etapas.push({ mod: 'descanso', nome: '', seg: 30 }); reeditar(); },
  sobe: ({ i }) => { ed.etapas.splice(+i - 1, 0, ...ed.etapas.splice(+i, 1)); reeditar(); },
  desce: ({ i }) => { ed.etapas.splice(+i + 1, 0, ...ed.etapas.splice(+i, 1)); reeditar(); },
  tira: ({ i }) => { ed.etapas.splice(+i, 1); if (n.ehSimples(ed)) ed.circuito = false; reeditar(); },
  'salvar-treino': () => {
    const { sujo, circuito, novo, ...t } = ed;
    if (!t.etapas.some((e) => e.mod !== 'descanso' && e.seg > 0)) return avisar('Inclua pelo menos uma etapa de exercício.');
    t.mod = modDoTreino(t);
    t.nome = t.nome.trim() || `${M[t.mod].nome} ${n.tempo(n.totais(t).total)}`;
    if (!salvarTreino(t)) return avisar('O telefone está sem espaço para salvar.');
    ed = null;
    avisar('Treino salvo');
    novo ? trocar({ v: 'treino', id: t.id }) : history.back();
  },
  esforco: ({ v }) => {
    const r = acharRegistro(rota.id);
    r.esforco = r.esforco === +v ? null : +v; gravar();
    tela.querySelectorAll('[data-a="esforco"]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.v === r.esforco));
  },
  'salvar-registro': () => {
    if (!salvarRegistro(acharRegistro(rota.id))) return avisar('O telefone está sem espaço para salvar.');
    avisar('Treino registrado');
    rota.fim ? trocar({ v: 'progresso' }) : history.back();
  },
  compartilhar: async (_, b) => {
    const r = acharRegistro(rota.id);
    if (b.disabled) return;
    b.disabled = true;
    try {
      const cartao = await desenharCartao(r);
      const blob = await new Promise((ok) => cartao.toBlob(ok, 'image/png'));
      const arquivo = new File([blob], `gongo-${n.chaveDia(new Date(r.em))}.png`, { type: 'image/png' });
      const pode = !!navigator.canShare?.({ files: [arquivo] });
      cartao.className = 'cartao';
      cartao.setAttribute('role', 'img');
      cartao.setAttribute('aria-label', `${r.nome}: ${n.tempo(r.ativo + r.descanso)}. ${n.itensDoCartao(r).map((x) => x.join(' ')).join(', ')}`);
      const v = await perguntar('Sua imagem', 'Pronta para Stories e status, em 9:16.', [
        ...(pode ? [{ valor: 'enviar', texto: 'Compartilhar', tipo: 'forte' }] : []),
        { valor: 'baixar', texto: 'Salvar imagem', tipo: pode ? '' : 'forte' }], cartao);
      if (v === 'enviar') await navigator.share({ files: [arquivo] });
      if (v === 'baixar') { baixarArquivo(arquivo, arquivo.name); avisar('Imagem enviada para a pasta Downloads'); }
    } catch (e) {
      // Fechar o menu do Android sem escolher um app não é erro.
      if (e.name !== 'AbortError') { console.error(e); avisar('Não foi possível compartilhar. Tente salvar a imagem.'); }
    } finally { b.disabled = false; }
  },
  'apagar-registro': () => {
    const desfazer = remover('registros', rota.id);
    rota.fim ? trocar({ v: 'progresso' }) : history.back();
    avisar('Registro apagado', 'Desfazer', () => { desfazer(); if (RAIZES.includes(rota.v)) mostrar(rota); });
  },
  filtro: ({ v }) => { pf.mod = v; corpoProgresso(); },
  metrica: ({ v }) => { pf.metrica = v; corpoProgresso(); },
  modo: ({ v }) => { pf.modo = v; pf.sel = null; corpoProgresso(); },
  barra: ({ i }) => {
    pf.sel = +i;
    desenharGrafico(pf.mod ? dados.registros.filter((r) => r.mod === pf.mod) : dados.registros);
    $(`[data-a="barra"][data-i="${i}"]`, tela)?.focus({ preventScroll: true });
  },
  chave: async ({ k }, b) => {
    const a = dados.ajustes; a[k] = !a[k]; gravar(); b.setAttribute('aria-checked', a[k]);
    if (k === 'noturno') tema();
    if (k === 'voz' && a.voz) som.falar('Pula!');
    if (k === 'vibrar' && a.vibrar) navigator.vibrate?.(200);
  },
  testar: async () => {
    const a = dados.ajustes;
    await som.ligar(a.volume);
    if (!a.sino && !a.bipes && !a.voz && !a.vibrar) return avisar('Todos os avisos estão desligados.');
    if (a.vibrar) navigator.vibrate?.(350);
    setTimeout(() => {
      if (a.bipes) [0, 700, 1400].forEach((t) => setTimeout(() => som.tocar('bipe'), t));
      if (a.sino) { setTimeout(() => som.tocar('inicio'), 2100); setTimeout(() => som.tocar('descanso'), 4600); }
      if (a.voz) setTimeout(() => som.falar('Pula!'), 3500);
    }, 150);
  },
  instalar: async () => { const p = pedidoInstalar; pedidoInstalar = null; await p?.prompt(); mostrar(rota); },
  adiar: () => { dados.ajustes.avisoBackup = Date.now(); gravar(); corpoProgresso(); },
  exportar: () => {
    baixarArquivo(new Blob([textoBackup()], { type: 'application/json' }), `gongo-${n.chaveDia(new Date())}.json`);
    dados.ajustes.ultimoBackup = Date.now(); gravar();
    avisar('Cópia enviada para a pasta Downloads');
    mostrar(rota);
  },
  importar: () => $('#arquivo').click(),
};

// Deslizar o dedo pelo gráfico lê barra por barra. O recipiente segura o ponteiro
// porque as barras são redesenhadas a cada leitura.
let leitura = null;
const lerBarra = (e) => {
  const g = $('.grafico', tela);
  if (!g) return;
  const c = g.getBoundingClientRect(), total = g.querySelectorAll('[data-a="barra"]').length;
  const i = n.limitar(Math.floor(((e.clientX - c.left) / c.width) * total), [0, total - 1]);
  if (i !== (pf.sel ?? total - 1)) { pf.sel = i; desenharGrafico(pf.mod ? dados.registros.filter((r) => r.mod === pf.mod) : dados.registros); }
};
tela.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.grafico')) return;
  leitura = { id: e.pointerId, x: e.clientX, ativa: false };
});
tela.addEventListener('pointermove', (e) => {
  if (leitura?.id !== e.pointerId) return;
  if (!leitura.ativa) {
    if (Math.abs(e.clientX - leitura.x) < 8) return;
    leitura.ativa = true;
    try { $('[data-e="grafico"]', tela).setPointerCapture(e.pointerId); } catch {}
  }
  lerBarra(e);
});
for (const ev of ['pointerup', 'pointercancel']) tela.addEventListener(ev, () => { leitura = null; });

function iniciar(r) {
  som.ligar(dados.ajustes.volume); // dentro do toque, para o Android liberar o som
  liberado = true;
  ir(r);
}

document.addEventListener('click', (e) => {
  const p = e.target.closest('[data-passo]');
  if (p) { if (repetiu) { repetiu = false; return; } return darPasso(p.dataset.passo, +p.dataset.d); }
  const b = e.target.closest('[data-a]');
  if (b && ACOES[b.dataset.a]) ACOES[b.dataset.a](b.dataset, b);
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-a]')) { e.preventDefault(); ACOES[e.target.dataset.a](e.target.dataset, e.target); }
  if (e.key === 'Enter' && e.target.matches?.('input')) e.target.blur();
});
tela.addEventListener('focusin', (e) => { if (e.target.matches('[data-valor]')) e.target.select(); });
tela.addEventListener('input', (e) => {
  const x = e.target;
  if (x.dataset.campo === 'nome') { ed.nome = x.value; ed.sujo = true; }
  if (x.dataset.nome) { ed.etapas[+x.dataset.nome].nome = x.value.trim(); ed.sujo = true; }
  if ('volume' in x.dataset) { dados.ajustes.volume = +x.value; som.volumeEm(+x.value); gravar(); }
  if (x.dataset.reg) {
    const c = x.dataset.reg, r = acharRegistro(rota.id);
    if (!r) return;
    if (c === 'nota') r.nota = x.value;
    else r[c] = c === 'distancia' ? n.lerDecimal(x.value) : n.lerInteiro(x.value);
    if (c === 'calorias') r.estimado = false;
    reestimar(r); gravar(); dicasRegistro(r);
  }
});
tela.addEventListener('change', async (e) => {
  const x = e.target;
  if (x.dataset.valor) {
    const c = x.dataset.valor, v = c === 'rounds' || c === 'meta' ? n.lerInteiro(x.value) : n.lerTempo(x.value);
    v == null ? (x.value = mostrarCampo(c)) : porCampo(c, v);
  }
  if (x.dataset.mod) { const et = ed.etapas[+x.dataset.mod]; et.mod = x.value; if (x.value === 'descanso') et.nome = ''; else et.seg = Math.max(1, et.seg); reeditar(); }
  if ('peso' in x.dataset) {
    const v = n.lerDecimal(x.value);
    if (v && (v < 20 || v > 350)) return avisar('Informe um peso entre 20 e 350 kg.');
    dados.ajustes.peso = v; gravar();
    if (rota.v === 'registro') { const r = acharRegistro(rota.id); reestimar(r); gravar(); dicasRegistro(r); }
  }
  if (x.id === 'arquivo' && x.files[0]) {
    try {
      const q = restaurar(await x.files[0].text());
      tema(); avisar(`Cópia restaurada: ${q} ${q === 1 ? 'registro' : 'registros'}`); mostrar(rota);
    } catch (erro) { avisar(erro.message === 'espaco' ? 'O telefone está sem espaço para restaurar.' : 'Este arquivo não é uma cópia do Gongo.'); }
    x.value = '';
  }
});

/* ---------- Início ---------- */
function tema() {
  const e = dados.ajustes.noturno;
  document.documentElement.dataset.tema = e ? 'escuro' : 'claro';
  $('meta[name="theme-color"]').content = e ? '#080a10' : '#ffffff';
}
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedidoInstalar = e; if (rota.v === 'treinos' || rota.v === 'ajustes') mostrar(rota); });
addEventListener('appinstalled', () => { pedidoInstalar = null; if (RAIZES.includes(rota.v)) mostrar(rota); });

history.scrollRestoration = 'manual';
tema();
mostrar(history.state || { v: 'treinos' });
navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);

// Treino interrompido (bateria acabou, Android fechou o app)
(async () => {
  const s = lerSessao();
  if (!s) return;
  const treino = n.limparTreino(s.treino);
  if (!treino || !(s.ac?.ativo >= 5000) || !(s.pos >= 0)) return gravarSessao(null);
  const v = await perguntar('Treino interrompido', `${treino.nome}: ${n.tempo(s.ac.ativo / 1000)} de exercício feitos.`, [
    { valor: 'continuar', texto: 'Continuar de onde parou', tipo: 'forte' }, { valor: 'registrar', texto: 'Registrar assim' }, { valor: 'descartar', texto: 'Descartar', tipo: 'perigo' }]);
  if (v === 'continuar') return iniciar({ v: 'rodar', id: treino.id, retomar: true });
  if (v === 'registrar') { const r = rodar.montarRegistro({ treino, ac: s.ac, em: s.em }); if (salvarRegistro(r)) gravarSessao(null); return ir({ v: 'registro', id: r.id, fim: true }); }
  if (v === 'descartar') gravarSessao(null);
})();
