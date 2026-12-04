import { Fila } from '../estruturas/Fila.js';
import { Pilha } from '../estruturas/Pilha.js';
import { AVL } from '../estruturas/AVL.js';
import { compilarCodigo, criarGravador } from './codigo.js';

/**
 * Versões RASTREADAS de BFS e DFS iterativa sobre o mesmo "problema" usado em
 * ../grafo/busca.js ({ inicial, chave, objetivo, sucessores }).
 *
 * Visitam os estados na MESMA ordem que buscar() (testado), e a cada linha
 * relevante gravam um quadro com:
 *   linha, atual (chave do estado em expansão), estadoAtual (o objeto),
 *   caminhoAtual (ações da raiz até o estado atual), fronteira (chaves, na
 *   ordem em que sairão), vizinho (chave do sucessor em análise),
 *   expandidos, repetidos, tamanhoAVL, alturaAVL, nota.
 */

const CODIGO_FONTE = {
  bfs: `
function bfs(problema) {
  const visitados = new AVL();          // chaves já vistas
  const fila = new Fila();              // FIFO: explora por camadas
  visitados.inserir(chave(inicial));
  fila.enqueue(raiz);                                   «inicio»
  while (!fila.isEmpty()) {
    const no = fila.dequeue();          // sai o mais antigo «desenfileira»
    expandidos++;
    if (problema.objetivo(no.estado)) return caminho(no); «objetivo»
    for (const s of problema.sucessores(no.estado)) {    «sucessores»
      const k = problema.chave(s.estado);
      if (visitados.tem(k)) { repetidos++; continue; }  «repetido»
      visitados.inserir(k);             // O(log n) na AVL
      fila.enqueue(filho(no, s));                       «enfileira»
    }
  }
  return null;                          // sem solução   «sem-solucao»
}`,
  dfs: `
function dfs(problema) {
  const visitados = new AVL();          // chaves já vistas
  const pilha = new Pilha();            // LIFO: mergulha num ramo
  pilha.push(raiz);                                     «inicio»
  while (!pilha.isEmpty()) {
    const no = pilha.pop();             // sai o mais recente «desempilha»
    const k = problema.chave(no.estado);
    if (visitados.tem(k)) { repetidos++; continue; }    «repetido»
    visitados.inserir(k);
    expandidos++;
    if (problema.objetivo(no.estado)) return caminho(no); «objetivo»
    const suc = problema.sucessores(no.estado);         «sucessores»
    // empilha ao contrário: o 1º sucessor sai primeiro
    for (let i = suc.length - 1; i >= 0; i--)
      pilha.push(filho(no, suc[i]));                     «empilha»
  }
  return null;                          // sem solução   «sem-solucao»
}`,
};

export const CODIGOS_BUSCA = Object.fromEntries(Object.entries(CODIGO_FONTE).map(([k, v]) => [k, compilarCodigo(v)]));

const acoesAte = (no) => {
  const out = [];
  for (let n = no; n && n.pai; n = n.pai) out.unshift(n.acao);
  return out;
};

/**
 * Executa BFS ('bfs') ou DFS iterativa ('dfs') gravando os quadros.
 * `rotuloAcao(acao)` permite exibir ações com nomes amigáveis.
 */
export function rastrearBusca(problema, { estrategia = 'bfs', limite = 6000, maxFronteiraExibida = 14 } = {}) {
  const cod = CODIGOS_BUSCA[estrategia];
  if (!cod) throw new Error(`Estratégia sem rastreio: ${estrategia}`);
  const g = criarGravador(cod, limite);
  const visitados = new AVL();
  const ordemVisita = [];
  const m = { expandidos: 0, repetidos: 0 };
  const fronteira = estrategia === 'bfs' ? new Fila() : new Pilha();
  const chaveNo = (no) => problema.chave(no.estado);

  const q = (tag, no, extra = {}) => {
    const fr = fronteira.toArray(); // Fila: frente primeiro; Pilha: topo primeiro
    g.gravar(tag, {
      atual: no ? chaveNo(no) : null,
      estadoAtual: no ? no.estado : null,
      caminhoAtual: no ? acoesAte(no) : [],
      fronteira: fr.slice(0, maxFronteiraExibida).map(chaveNo),
      tamanhoFronteira: fr.length,
      expandidos: m.expandidos,
      repetidos: m.repetidos,
      tamanhoAVL: visitados.tamanho,
      alturaAVL: visitados.altura,
      vizinho: null,
      ...extra,
    });
  };

  const raiz = { estado: problema.inicial, pai: null, acao: null };
  let final = null;

  if (estrategia === 'bfs') {
    visitados.inserir(chaveNo(raiz));
    fronteira.enqueue(raiz);
    q('inicio', null, { nota: 'A raiz (estado inicial) entra na fila e é marcada como visitada.' });
    while (!fronteira.isEmpty()) {
      const no = fronteira.dequeue();
      m.expandidos++;
      ordemVisita.push(chaveNo(no));
      q('desenfileira', no, { nota: `Retira da FRENTE da fila o estado mais antigo e o expande (${m.expandidos}º expandido).` });
      if (problema.objetivo(no.estado)) {
        final = no;
        q('objetivo', no, { nota: `Objetivo alcançado! Caminho com ${acoesAte(no).length} movimento(s) — o menor possível, pois a BFS explora por camadas.` });
        break;
      }
      const suc = problema.sucessores(no.estado);
      q('sucessores', no, { nota: `${suc.length} sucessor(es) válido(s) pelas regras do jogo.` });
      for (const s of suc) {
        const k = problema.chave(s.estado);
        if (visitados.tem(k)) {
          m.repetidos++;
          q('repetido', no, { vizinho: k, acao: s.acao, nota: `Ação ${s.acao}: estado já visto (a AVL achou a chave) → descartado.` });
          continue;
        }
        visitados.inserir(k);
        fronteira.enqueue({ estado: s.estado, pai: no, acao: s.acao });
        q('enfileira', no, { vizinho: k, acao: s.acao, nota: `Ação ${s.acao}: estado novo → inserido na AVL e no FIM da fila.` });
      }
    }
  } else {
    fronteira.push(raiz);
    q('inicio', null, { nota: 'A raiz (estado inicial) é empilhada.' });
    while (!fronteira.isEmpty()) {
      const no = fronteira.pop();
      const k = chaveNo(no);
      q('desempilha', no, { nota: 'Retira o estado do TOPO da pilha (o mais recente).' });
      if (visitados.tem(k)) {
        m.repetidos++;
        q('repetido', no, { nota: 'Este estado já foi visitado por outro ramo → descartado.' });
        continue;
      }
      visitados.inserir(k);
      m.expandidos++;
      ordemVisita.push(k);
      if (problema.objetivo(no.estado)) {
        final = no;
        q('objetivo', no, { nota: `Objetivo alcançado com ${acoesAte(no).length} movimento(s). A DFS acha uma solução, mas não garante a menor.` });
        break;
      }
      const suc = problema.sucessores(no.estado);
      q('sucessores', no, { nota: `Expande (${m.expandidos}º): ${suc.length} sucessor(es) válido(s).` });
      for (let i = suc.length - 1; i >= 0; i--) fronteira.push({ estado: suc[i].estado, pai: no, acao: suc[i].acao });
      if (suc.length) q('empilha', no, { nota: `Empilhou os ${suc.length} sucessor(es) em ordem inversa: o primeiro (${suc[0].acao}) fica no topo.` });
    }
  }
  if (!final) q('sem-solucao', null, { nota: 'A fronteira esvaziou sem atingir o objetivo: não há solução.' });

  return {
    encontrado: final !== null,
    caminho: final ? acoesAte(final) : [],
    ordemVisita,
    expandidos: m.expandidos,
    repetidos: m.repetidos,
    quadros: g.quadros,
    truncado: g.truncado,
    codigo: cod,
  };
}
