// Armazenamento no próprio telefone. O endereço do GitHub Pages é compartilhado
// entre projetos da mesma conta, por isso toda chave começa com "gongo.".
import { limparTreino, limparRegistro } from './nucleo.js';

const CHAVE = 'gongo.dados', SESSAO = 'gongo.sessao';
const D = (seg) => ({ mod: 'descanso', nome: '', seg });
const E = (mod, seg) => ({ mod, nome: '', seg });

const PRONTOS = [
  { id: 'corda-30', nome: 'Corda 30 minutos', mod: 'corda', preparo: 5, rounds: 20, etapas: [E('corda', 60), D(30)] },
  { id: 'corda-leve', nome: 'Corda iniciante', mod: 'corda', preparo: 5, rounds: 10, etapas: [E('corda', 30), D(30)] },
  { id: 'tabata', nome: 'Tabata', mod: 'tabata', preparo: 10, rounds: 8, etapas: [E('tabata', 20), D(10)] },
  { id: 'hiit', nome: 'HIIT', mod: 'hiit', preparo: 10, rounds: 10, etapas: [E('hiit', 40), D(20)] },
  { id: 'corre-anda', nome: 'Corrida e caminhada', mod: 'corrida', preparo: 5, rounds: 10, etapas: [E('corrida', 60), E('caminhada', 60)] },
  { id: 'circuito', nome: 'Circuito cardio', mod: 'circuito', preparo: 10, rounds: 5, etapas: [E('corrida', 60), E('caminhada', 60), E('corda', 60), D(30)] },
];
const AJUSTES = {
  peso: null, meta: 3, volume: 80, sino: true, bipes: true, vibrar: true, voz: false,
  telaAcesa: true, noturno: true, ultimoBackup: 0, avisoBackup: 0,
};

export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function limparAjustes(a = {}) {
  const r = { ...AJUSTES };
  for (const k in AJUSTES) if (typeof a?.[k] === typeof AJUSTES[k]) r[k] = a[k];
  r.peso = typeof a?.peso === 'number' && a.peso >= 20 && a.peso <= 350 ? a.peso : null;
  r.meta = Math.min(14, Math.max(1, Math.round(r.meta) || 3));
  r.volume = Math.min(100, Math.max(0, r.volume));
  return r;
}

function carregar() {
  try {
    const b = JSON.parse(localStorage.getItem(CHAVE));
    if (b) return {
      treinos: (b.treinos || []).map(limparTreino).filter(Boolean),
      registros: (b.registros || []).map(limparRegistro).filter(Boolean),
      ajustes: limparAjustes(b.ajustes),
    };
  } catch (e) {
    // Não sobrescreve dados ilegíveis: guarda uma cópia antes de recomeçar.
    try { localStorage.setItem(CHAVE + '.copia', localStorage.getItem(CHAVE)); } catch {}
    console.error(e);
  }
  return { treinos: structuredClone(PRONTOS), registros: [], ajustes: { ...AJUSTES } };
}

export const dados = carregar();

/** Retorna false se o telefone recusar a gravação (sem espaço, por exemplo). */
export function gravar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); return true; } catch (e) { console.error(e); return false; }
}

const pôr = (lista, item) => {
  const i = lista.findIndex((x) => x.id === item.id);
  i < 0 ? lista.push(item) : (lista[i] = item);
};
export const salvarTreino = (t) => { pôr(dados.treinos, t); return gravar(); };
export const salvarRegistro = (r) => { pôr(dados.registros, r); return gravar(); };
/** Remove e devolve uma função que desfaz, no mesmo lugar da lista. */
export function remover(tipo, id) {
  const i = dados[tipo].findIndex((x) => x.id === id), item = dados[tipo][i];
  if (!item) return () => {};
  dados[tipo].splice(i, 1); gravar();
  return () => { if (!dados[tipo].some((x) => x.id === id)) dados[tipo].splice(i, 0, item); gravar(); };
}
export const acharTreino = (id) => dados.treinos.find((t) => t.id === id);
export const acharRegistro = (id) => dados.registros.find((r) => r.id === id);

export const lerSessao = () => { try { return JSON.parse(localStorage.getItem(SESSAO)); } catch { return null; } };
export const gravarSessao = (s) => { try { s ? localStorage.setItem(SESSAO, JSON.stringify(s)) : localStorage.removeItem(SESSAO); } catch {} };

export const textoBackup = () => JSON.stringify({ app: 'gongo', versao: 1, em: Date.now(), ...dados }, null, 1);

/** Junta o backup ao que já existe; itens iguais ficam com a versão do backup. */
export function restaurar(txt) {
  const b = JSON.parse(txt);
  if (b?.app !== 'gongo' || !Array.isArray(b.treinos) || !Array.isArray(b.registros)) throw new Error('formato');
  const treinos = b.treinos.map(limparTreino).filter(Boolean);
  const registros = b.registros.map(limparRegistro).filter(Boolean);
  const antes = structuredClone(dados);
  treinos.forEach((t) => pôr(dados.treinos, t));
  registros.forEach((r) => pôr(dados.registros, r));
  dados.ajustes = limparAjustes({ ...dados.ajustes, ...b.ajustes });
  if (!gravar()) { Object.assign(dados, antes); throw new Error('espaco'); }
  return registros.length;
}
