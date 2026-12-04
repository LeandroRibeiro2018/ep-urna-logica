import { compilarCodigo, criarGravador } from './codigo.js';

/**
 * Versões RASTREADAS de Bubble, Merge e Quick Sort.
 *
 * Executam exatamente os mesmos passos de ../ordenacao/ordenacao.js (mesmas
 * comparações, mesmas trocas, mesma ordem final — há testes garantindo isso),
 * mas, a cada linha relevante, gravam um quadro com:
 *   linha          índice da linha do código exibido que está executando
 *   vetor          retrato do vetor naquele instante (cópia rasa)
 *   marcas         { índice: 'comparando' | 'trocando' | 'pivo' | 'escrito' }
 *   faixa          [lo, hi] do subvetor em trabalho (ou null)
 *   ordenados      índices que já estão na posição final
 *   vars           variáveis locais visíveis (i, j, lo, hi, meio...)
 *   pilha          pilha de chamadas recursivas (ex.: ["ordenar(0, 23)", ...])
 *   comparacoes, movimentacoes, nota (explicação em português)
 */

const CODIGO_FONTE = {
  bubble: `
function bubbleSort(a, cmp) {                         «inicio»
  for (let i = 0; i < a.length - 1; i++) {           «for-i»
    let trocou = false;
    for (let j = 0; j < a.length - 1 - i; j++) {
      comparacoes++;
      if (cmp(a[j], a[j + 1]) > 0) {                  «cmp»
        trocar(a, j, j + 1);   // 2 movimentações     «troca»
        trocou = true;
      }
    }
    // a[n-1-i] já está na posição final               «fim-passada»
    if (!trocou) break;        // parada antecipada   «break»
  }
  return a;                                           «fim»
}`,
  merge: `
function mergeSort(a, cmp) {
  const aux = new Array(a.length);
  ordenar(0, a.length - 1);                           «inicio»
  return a;                                           «fim»

  function ordenar(lo, hi) {                          «ordenar»
    if (hi - lo < 1) return;   // caso-base: 0 ou 1    «caso-base»
    const meio = (lo + hi) >> 1;                      «meio»
    ordenar(lo, meio);
    ordenar(meio + 1, hi);
    intercalar(lo, meio, hi);                         «chama-intercalar»
  }

  function intercalar(lo, meio, hi) {
    let i = lo, j = meio + 1, k = lo;
    while (i <= meio && j <= hi) {
      comparacoes++;
      // <= 0 preserva a ordem dos empates (estável)
      aux[k++] = cmp(a[i], a[j]) <= 0 ? a[i++] : a[j++]; «cmp»
    }
    while (i <= meio) aux[k++] = a[i++];              «sobra-esq»
    while (j <= hi) aux[k++] = a[j++];                «sobra-dir»
    for (k = lo; k <= hi; k++) a[k] = aux[k];         «copia»
  }
}`,
  quick: `
function quickSort(a, cmp) {
  ordenar(0, a.length - 1);                           «inicio»
  return a;                                           «fim»

  function ordenar(lo, hi) {                          «ordenar»
    while (lo < hi) {
      const meio = (lo + hi) >> 1;
      if (meio !== hi) trocar(a, meio, hi);  // pivô ao fim «pivo-fim»
      const pivo = a[hi];                             «pivo»
      let i = lo;
      for (let j = lo; j < hi; j++) {
        comparacoes++;
        if (cmp(a[j], pivo) < 0) {                    «cmp»
          if (i !== j) trocar(a, i, j);               «troca»
          i++;
        }
      }
      if (i !== hi) trocar(a, i, hi);   // pivô na posição final «pivo-final»
      // recursão na MENOR partição; laço na maior (pilha O(log n))
      if (i - lo < hi - i) { ordenar(lo, i - 1); lo = i + 1; } «rec-esq»
      else { ordenar(i + 1, hi); hi = i - 1; }        «rec-dir»
    }
  }
}`,
};

export const CODIGOS_ORDENACAO = Object.fromEntries(
  Object.entries(CODIGO_FONTE).map(([k, v]) => [k, compilarCodigo(v)]),
);

function rastrearBubble(entrada, cmp, limite) {
  const cod = CODIGOS_ORDENACAO.bubble;
  const g = criarGravador(cod, limite);
  const a = entrada.slice();
  const n = a.length;
  const ctx = { comparacoes: 0, movimentacoes: 0 };
  const ordenados = new Set();
  const q = (tag, { marcas = {}, vars = {}, nota = '' } = {}) =>
    g.gravar(tag, { vetor: a.slice(), marcas, faixa: null, ordenados: [...ordenados], vars, pilha: [], ...ctx, nota });

  q('inicio', { nota: `Vetor com ${n} registros. Cada passada leva o maior elemento restante para o fim.` });
  for (let i = 0; i < n - 1; i++) {
    let trocou = false;
    q('for-i', { vars: { i }, nota: `Passada ${i + 1}: percorre as posições 0 a ${n - 2 - i}.` });
    for (let j = 0; j < n - 1 - i; j++) {
      ctx.comparacoes++;
      const maior = cmp(a[j], a[j + 1]) > 0;
      q('cmp', {
        marcas: { [j]: 'comparando', [j + 1]: 'comparando' },
        vars: { i, j, trocou },
        nota: `Compara posições ${j} e ${j + 1}: ${maior ? `${a[j].id} deve vir depois de ${a[j + 1].id} → troca` : 'já estão em ordem'}.`,
      });
      if (maior) {
        const t = a[j];
        a[j] = a[j + 1];
        a[j + 1] = t;
        ctx.movimentacoes += 2;
        trocou = true;
        q('troca', { marcas: { [j]: 'trocando', [j + 1]: 'trocando' }, vars: { i, j, trocou }, nota: `Trocou posições ${j} e ${j + 1} (+2 movimentações).` });
      }
    }
    ordenados.add(n - 1 - i);
    q('fim-passada', { vars: { i, trocou }, nota: `Fim da passada ${i + 1}: a posição ${n - 1 - i} está definitiva.` });
    if (!trocou) {
      for (let k = 0; k < n; k++) ordenados.add(k);
      q('break', { vars: { i, trocou }, nota: 'Nenhuma troca nesta passada: o vetor já está ordenado (parada antecipada).' });
      break;
    }
  }
  for (let k = 0; k < n; k++) ordenados.add(k);
  q('fim', { nota: `Concluído: ${ctx.comparacoes} comparações e ${ctx.movimentacoes} movimentações.` });
  return { vetor: a, ...ctx, quadros: g.quadros, truncado: g.truncado, codigo: cod };
}

function rastrearMerge(entrada, cmp, limite) {
  const cod = CODIGOS_ORDENACAO.merge;
  const g = criarGravador(cod, limite);
  const a = entrada.slice();
  const aux = new Array(a.length);
  const ctx = { comparacoes: 0, movimentacoes: 0 };
  const pilha = [];
  const q = (tag, { marcas = {}, faixa = null, vars = {}, nota = '', ordenados = [] } = {}) =>
    g.gravar(tag, { vetor: a.slice(), marcas, faixa, ordenados, vars, pilha: pilha.slice(), ...ctx, nota });

  function ordenar(lo, hi) {
    pilha.push(`ordenar(${lo}, ${hi})`);
    q('ordenar', { faixa: [lo, hi], vars: { lo, hi }, nota: `Chamada recursiva para o trecho [${lo}..${hi}] (profundidade ${pilha.length}).` });
    if (hi - lo < 1) {
      q('caso-base', { faixa: [lo, hi], vars: { lo, hi }, nota: 'Caso-base: trecho com 0 ou 1 elemento já está ordenado; retorna.' });
      pilha.pop();
      return;
    }
    const meio = (lo + hi) >> 1;
    q('meio', { faixa: [lo, hi], vars: { lo, hi, meio }, nota: `Divide em [${lo}..${meio}] e [${meio + 1}..${hi}].` });
    ordenar(lo, meio);
    ordenar(meio + 1, hi);
    q('chama-intercalar', { faixa: [lo, hi], vars: { lo, meio, hi }, nota: `As duas metades estão ordenadas; agora intercala [${lo}..${meio}] com [${meio + 1}..${hi}].` });
    intercalar(lo, meio, hi);
    pilha.pop();
  }

  function intercalar(lo, meio, hi) {
    let i = lo;
    let j = meio + 1;
    let k = lo;
    while (i <= meio && j <= hi) {
      ctx.comparacoes++;
      const esq = cmp(a[i], a[j]) <= 0;
      ctx.movimentacoes++;
      q('cmp', {
        faixa: [lo, hi],
        marcas: { [i]: 'comparando', [j]: 'comparando' },
        vars: { lo, meio, hi, i, j, k },
        nota: `Compara a[${i}] (${a[i].id}) com a[${j}] (${a[j].id}): copia ${esq ? 'o da esquerda' : 'o da direita'} para aux[${k}].`,
      });
      aux[k++] = esq ? a[i++] : a[j++];
    }
    if (i <= meio) {
      const de = i;
      while (i <= meio) {
        aux[k++] = a[i++];
        ctx.movimentacoes++;
      }
      q('sobra-esq', { faixa: [lo, hi], vars: { lo, meio, hi, i, j, k }, nota: `Copia o que sobrou da metade esquerda (${meio - de + 1} elemento(s)) para aux.` });
    }
    if (j <= hi) {
      const de = j;
      while (j <= hi) {
        aux[k++] = a[j++];
        ctx.movimentacoes++;
      }
      q('sobra-dir', { faixa: [lo, hi], vars: { lo, meio, hi, i, j, k }, nota: `Copia o que sobrou da metade direita (${hi - de + 1} elemento(s)) para aux.` });
    }
    const marcas = {};
    for (k = lo; k <= hi; k++) {
      a[k] = aux[k];
      ctx.movimentacoes++;
      marcas[k] = 'escrito';
    }
    q('copia', { faixa: [lo, hi], marcas, vars: { lo, meio, hi }, nota: `Copia aux[${lo}..${hi}] de volta para o vetor: este trecho agora está ordenado.` });
  }

  q('inicio', { faixa: [0, a.length - 1], nota: `Vetor com ${a.length} registros. Divide ao meio até o caso-base e intercala na volta.` });
  ordenar(0, a.length - 1);
  q('fim', { ordenados: a.map((_, i) => i), nota: `Concluído: ${ctx.comparacoes} comparações e ${ctx.movimentacoes} movimentações.` });
  return { vetor: a, ...ctx, quadros: g.quadros, truncado: g.truncado, codigo: cod };
}

function rastrearQuick(entrada, cmp, limite) {
  const cod = CODIGOS_ORDENACAO.quick;
  const g = criarGravador(cod, limite);
  const a = entrada.slice();
  const ctx = { comparacoes: 0, movimentacoes: 0 };
  const pilha = [];
  const ordenados = new Set();
  const q = (tag, { marcas = {}, faixa = null, vars = {}, nota = '' } = {}) =>
    g.gravar(tag, { vetor: a.slice(), marcas, faixa, ordenados: [...ordenados], vars, pilha: pilha.slice(), ...ctx, nota });
  const trocar = (i, j) => {
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
    ctx.movimentacoes += 2;
  };

  function ordenar(lo, hi) {
    pilha.push(`ordenar(${lo}, ${hi})`);
    q('ordenar', { faixa: lo <= hi ? [lo, hi] : null, vars: { lo, hi }, nota: `Chamada para o trecho [${lo}..${hi}] (profundidade ${pilha.length}).` });
    if (lo === hi) ordenados.add(lo);
    while (lo < hi) {
      const meio = (lo + hi) >> 1;
      if (meio !== hi) {
        trocar(meio, hi);
        q('pivo-fim', { faixa: [lo, hi], marcas: { [meio]: 'trocando', [hi]: 'pivo' }, vars: { lo, hi, meio }, nota: `Pivô = elemento do meio (posição ${meio}); trocado com a última posição ${hi}.` });
      }
      const pivo = a[hi];
      let i = lo;
      q('pivo', { faixa: [lo, hi], marcas: { [hi]: 'pivo' }, vars: { lo, hi, pivo: pivo.id, i }, nota: `Particiona [${lo}..${hi}] em torno do pivô ${pivo.id}.` });
      for (let j = lo; j < hi; j++) {
        ctx.comparacoes++;
        const menor = cmp(a[j], pivo) < 0;
        q('cmp', {
          faixa: [lo, hi],
          marcas: { [j]: 'comparando', [hi]: 'pivo' },
          vars: { lo, hi, pivo: pivo.id, i, j },
          nota: `${a[j].id} ${menor ? 'vem antes do pivô → vai para a parte esquerda (posição ' + i + ')' : 'não vem antes do pivô → fica à direita'}.`,
        });
        if (menor) {
          if (i !== j) {
            trocar(i, j);
            q('troca', { faixa: [lo, hi], marcas: { [i]: 'trocando', [j]: 'trocando', [hi]: 'pivo' }, vars: { lo, hi, pivo: pivo.id, i, j }, nota: `Trocou posições ${i} e ${j} (+2 movimentações).` });
          }
          i++;
        }
      }
      if (i !== hi) trocar(i, hi);
      ordenados.add(i);
      q('pivo-final', { faixa: [lo, hi], marcas: { [i]: 'pivo' }, vars: { lo, hi, i }, nota: `Pivô colocado na posição final ${i}: à esquerda, só menores; à direita, só maiores.` });
      if (i - lo < hi - i) {
        q('rec-esq', { faixa: [lo, hi], vars: { lo, hi, i }, nota: `Recursão na parte menor [${lo}..${i - 1}]; depois o laço continua em [${i + 1}..${hi}].` });
        ordenar(lo, i - 1);
        lo = i + 1;
      } else {
        q('rec-dir', { faixa: [lo, hi], vars: { lo, hi, i }, nota: `Recursão na parte menor [${i + 1}..${hi}]; depois o laço continua em [${lo}..${i - 1}].` });
        ordenar(i + 1, hi);
        hi = i - 1;
      }
      if (lo === hi) ordenados.add(lo);
    }
    pilha.pop();
  }

  q('inicio', { faixa: [0, a.length - 1], nota: `Vetor com ${a.length} registros. Escolhe um pivô, particiona e repete em cada parte.` });
  ordenar(0, a.length - 1);
  for (let k = 0; k < a.length; k++) ordenados.add(k);
  q('fim', { nota: `Concluído: ${ctx.comparacoes} comparações e ${ctx.movimentacoes} movimentações.` });
  return { vetor: a, ...ctx, quadros: g.quadros, truncado: g.truncado, codigo: cod };
}

const RASTREADORES = { bubble: rastrearBubble, merge: rastrearMerge, quick: rastrearQuick };

/** Executa o algoritmo `id` gravando os quadros. Não altera `vetor`. */
export function rastrearOrdenacao(id, vetor, cmp, { limite = 6000 } = {}) {
  const fn = RASTREADORES[id];
  if (!fn) throw new Error(`Algoritmo desconhecido: ${id}`);
  return fn(vetor, cmp, limite);
}
