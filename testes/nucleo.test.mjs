import test from 'node:test';
import assert from 'node:assert/strict';
import * as n from '../js/nucleo.js';

const corda = { id: 'a', nome: 'Corda', mod: 'corda', preparo: 5, rounds: 20, etapas: [{ mod: 'corda', nome: '', seg: 60 }, { mod: 'descanso', nome: '', seg: 30 }] };

test('exemplo do cliente: 20 x 1:00/0:30 dá 30:00 com o preparo à parte', () => {
  assert.deepEqual(n.totais(corda), { ativo: 1200, descanso: 600, total: 1800, preparo: 5 });
  const l = n.linhaDoTempo(corda);
  assert.equal(l.total, 1805000);
  assert.equal(l.fases.filter((f) => f.tipo === 'preparo').length, 1);
  assert.equal(l.fases.at(-1).tipo, 'descanso');
});

test('treino completo credita tudo, em qualquer tamanho de passo', () => {
  const l = n.linhaDoTempo(corda);
  for (const passo of [100, 777, 70000, 2e6]) {
    const ac = n.novoAcumulado();
    for (let p = 0; p < l.total; p += passo) n.creditar(l, p, Math.min(p + passo, l.total), ac);
    assert.equal(ac.ativo, 1200000); assert.equal(ac.descanso, 600000); assert.equal(ac.rounds, 20);
    assert.deepEqual(ac.porMod, { corda: 1200000 });
  }
});

test('o que foi pulado não conta', () => {
  const l = n.linhaDoTempo(corda), ac = n.novoAcumulado();
  n.creditar(l, 0, 25000, ac);          // 5 s de preparo + 20 s de corda
  n.creditar(l, 65000, 70000, ac);      // pulou para o descanso
  assert.equal(ac.ativo, 20000); assert.equal(ac.descanso, 5000); assert.equal(ac.rounds, 0);
});

test('avisos: início do exercício, descanso, bipes e fim', () => {
  const l = n.linhaDoTempo({ ...corda, rounds: 2 }), a = n.avisos(l);
  const q = (s) => a.filter((x) => x.som === s).map((x) => x.em);
  assert.deepEqual(q('inicio'), [5000, 95000]);
  assert.deepEqual(q('descanso'), [65000, 155000]);
  assert.deepEqual(q('fim'), [185000]);
  assert.deepEqual(q('bipe').slice(0, 3), [2000, 3000, 4000]);
  assert.equal(q('bipe').length, 15);
});

test('sem descanso e sem preparo', () => {
  const l = n.linhaDoTempo({ ...corda, preparo: 0, rounds: 3, etapas: [{ mod: 'corda', seg: 60 }, { mod: 'descanso', seg: 0 }] });
  assert.equal(l.fases.length, 3); assert.equal(l.total, 180000);
});

test('circuito junta os campos e dá cores diferentes a etapas repetidas', () => {
  assert.deepEqual(n.camposDoRegistro({ mod: 'circuito', porMod: { corda: 1, corrida: 1 } }), ['pulos', 'tropecos', 'distancia', 'reps']);
  const c = n.coresDasEtapas([{ mod: 'hiit', nome: 'Burpee', seg: 1 }, { mod: 'hiit', nome: 'Prancha', seg: 1 }, { mod: 'descanso', seg: 1 }]);
  assert.equal(new Set(c).size, 3);
});

test('tempo digitado', () => {
  assert.equal(n.lerTempo('1:30'), 90); assert.equal(n.lerTempo('130'), 90); assert.equal(n.lerTempo('90'), 90);
  assert.equal(n.lerTempo('abc'), null); assert.equal(n.lerTempo(''), null);
  assert.equal(n.tempo(1800), '30:00'); assert.equal(n.tempo(3661), '1:01:01');
});

test('números em português', () => {
  assert.equal(n.lerInteiro('2.400'), 2400); assert.equal(n.lerDecimal('5,2'), 5.2); assert.equal(n.lerDecimal(''), null);
});

test('pulos por minuto e calorias', () => {
  const r = { porMod: { corda: 1200 }, descanso: 600, pulos: 2200 };
  assert.equal(n.pulosPorMinuto(r), 110);
  assert.equal(n.estimarCalorias(r, 80), Math.round((20 * 11.8 + 10 * 1.5) * 3.5 * 80 / 200));
  assert.equal(n.estimarCalorias(r, null), null);
});

test('sequência semanal: a semana atual incompleta não zera', () => {
  const agora = new Date(2026, 11, 30, 12); // quarta
  const em = (...d) => d.map((x) => ({ em: +new Date(2026, 11, x, 10) }));
  assert.equal(n.sequencia(em(21, 22, 14, 15), 2, agora), 2);
  assert.equal(n.sequencia(em(28, 29, 21, 22, 14, 15), 2, agora), 3);
  assert.equal(n.sequencia(em(28, 14, 15), 2, agora), 0);
  assert.equal(n.chaveDia(n.inicioSemana(new Date(2026, 11, 27, 23))), '2026-12-21'); // domingo fecha a semana
});

test('backup malformado é descartado', () => {
  assert.equal(n.limparTreino({ id: '"><img>', mod: 'corda', etapas: [] }), null);
  assert.equal(n.limparTreino({ id: 'x', mod: 'constructor', etapas: corda.etapas }), null);
  assert.equal(n.limparRegistro({ id: 'x', mod: 'corda' }), null);
  assert.equal(n.limparTreino({ ...corda, rounds: 9999 }).rounds, 99);
});

test('imagem: só mostra o que foi anotado, no máximo seis itens', () => {
  const r = { mod: 'corda', em: Date.now(), ativo: 1200, descanso: 600, porMod: { corda: 1200 }, rounds: 20, planejados: 20, pulos: 2400, tropecos: 0, distancia: null, reps: null, calorias: 310, estimado: true, esforco: 7 };
  const nomes = (x) => n.itensDoCartao(x).map((i) => i[0]);
  assert.deepEqual(nomes(r), ['Pulos', 'Calorias', 'Início', 'Tempo ativo', 'Rounds', 'Pulos por minuto']);
  assert.equal(n.itensDoCartao(r)[1][1], '≈ 310');
  const vazio = { ...r, pulos: null, tropecos: null, calorias: null, esforco: null, rounds: 7 };
  assert.deepEqual(nomes(vazio), ['Início', 'Tempo ativo', 'Rounds']);
  assert.equal(n.itensDoCartao(vazio)[2][1], '7/20');
});
