import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { gerarRegistros, embaralhar, CRITERIOS } from '../src/core/registros.js';
import { ALGORITMOS } from '../src/core/ordenacao/ordenacao.js';
import { rastrearOrdenacao, CODIGOS_ORDENACAO } from '../src/core/rastreio/ordenacaoPassos.js';
import { rastrearBusca, CODIGOS_BUSCA } from '../src/core/rastreio/buscaPassos.js';
import { compilarCodigo } from '../src/core/rastreio/codigo.js';
import { buscar } from '../src/core/grafo/busca.js';
import { Cenario } from '../src/core/grafo/cenario.js';
import { Triagem } from '../src/core/fases/fase2.js';
import { MAPAS } from '../src/dados/mapas.js';

const ids = (v) => v.map((r) => r.id);

describe('Rastreador: código com marcas', () => {
  test('remove as marcas do texto e indexa as linhas', () => {
    const c = compilarCodigo('\nlinha a «x»\nlinha b\nlinha c «y»\n');
    assert.deepEqual(c.linhas, ['linha a', 'linha b', 'linha c']);
    assert.equal(c.linhaDe.get('x'), 0);
    assert.equal(c.linhaDe.get('y'), 2);
  });
  test('nenhuma linha exibida contém marcas «»', () => {
    for (const c of [...Object.values(CODIGOS_ORDENACAO), ...Object.values(CODIGOS_BUSCA)]) {
      assert.ok(c.linhas.every((l) => !/[«»]/.test(l)));
    }
  });
});

describe('Rastreador de ordenação = implementação real', () => {
  const lotes = [
    ['lote da Fase 1 (24)', embaralhar(gerarRegistros(24, 2042), 2042)],
    ['lote de 60', embaralhar(gerarRegistros(60, 7), 7)],
    ['vetor vazio', []],
    ['um registro', gerarRegistros(1, 1)],
    ['já ordenado', gerarRegistros(30, 3).sort(CRITERIOS.composta.cmp)],
  ];
  for (const [nome, lote] of lotes) {
    for (const alg of Object.keys(ALGORITMOS)) {
      for (const crit of ['composta', 'zona']) {
        test(`${alg} · ${crit} · ${nome}: mesma ordem e mesmas contagens`, () => {
          const real = ALGORITMOS[alg].fn(lote, CRITERIOS[crit].cmp);
          const r = rastrearOrdenacao(alg, lote, CRITERIOS[crit].cmp);
          assert.deepEqual(ids(r.vetor), ids(real.vetor));
          assert.equal(r.comparacoes, real.comparacoes);
          assert.equal(r.movimentacoes, real.movimentacoes);
          assert.equal(r.truncado, false);
          const ultimo = r.quadros.at(-1);
          assert.equal(ultimo.tag, 'fim');
          assert.equal(ultimo.comparacoes, real.comparacoes);
          assert.deepEqual(ids(ultimo.vetor), ids(real.vetor));
        });
      }
    }
  }

  test('contadores nunca diminuem entre quadros e o vetor nunca perde registros', () => {
    const lote = embaralhar(gerarRegistros(24, 2042), 2042);
    for (const alg of Object.keys(ALGORITMOS)) {
      const r = rastrearOrdenacao(alg, lote, CRITERIOS.composta.cmp);
      for (let i = 1; i < r.quadros.length; i++) {
        assert.ok(r.quadros[i].comparacoes >= r.quadros[i - 1].comparacoes);
        assert.ok(r.quadros[i].movimentacoes >= r.quadros[i - 1].movimentacoes);
      }
      for (const qd of r.quadros) assert.deepEqual(ids(qd.vetor).sort(), ids(lote).sort());
    }
  });

  test('o limite de quadros trunca a gravação sem alterar o resultado', () => {
    const lote = embaralhar(gerarRegistros(40, 5), 5);
    const r = rastrearOrdenacao('bubble', lote, CRITERIOS.composta.cmp, { limite: 50 });
    assert.equal(r.quadros.length, 50);
    assert.equal(r.truncado, true);
    assert.deepEqual(ids(r.vetor), ids(ALGORITMOS.bubble.fn(lote, CRITERIOS.composta.cmp).vetor));
  });
});

describe('Rastreador de busca = buscar()', () => {
  const problemas = [
    ...Object.values(MAPAS).map((m) => [m.nome, () => new Cenario(m).problema()]),
    ['custódia', () => new Triagem().problema()],
  ];
  for (const [nome, criar] of problemas) {
    for (const est of ['bfs', 'dfs']) {
      test(`${est} · ${nome}: mesma ordem de visita, caminho e contagens`, () => {
        const real = buscar(criar(), { estrategia: est, registrarArvore: false });
        const r = rastrearBusca(criar(), { estrategia: est });
        assert.equal(r.encontrado, real.encontrado);
        assert.deepEqual(r.ordemVisita, real.ordemVisita);
        assert.deepEqual(r.caminho, real.caminho.map((p) => p.acao));
        assert.equal(r.expandidos, real.metricas.expandidos);
        assert.equal(r.repetidos, real.metricas.repetidosEvitados);
        assert.equal(r.quadros.at(-1).tag, r.encontrado ? 'objetivo' : 'sem-solucao');
      });
    }
  }
  test('estratégia sem rastreio é recusada', () => {
    assert.throws(() => rastrearBusca(new Triagem().problema(), { estrategia: 'xyz' }), /sem rastreio/);
  });
});
