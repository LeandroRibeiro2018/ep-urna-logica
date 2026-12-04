/**
 * Utilitário do rastreador: transforma um código-fonte com marcas «tag» no fim
 * das linhas em { linhas: [texto], linhaDe: Map(tag -> índice) }.
 *
 * As marcas permitem que o rastreador diga "estou executando a linha X" sem
 * depender de números de linha fixos (que quebrariam a cada edição do texto).
 */
export function compilarCodigo(fonte) {
  const linhas = [];
  const linhaDe = new Map();
  fonte
    .replace(/^\n+|\s+$/g, '')
    .split('\n')
    .forEach((bruta, i) => {
      const m = bruta.match(/\s*«([\w-]+)»\s*$/);
      if (m) {
        if (linhaDe.has(m[1])) throw new Error(`Marca repetida no código: ${m[1]}`);
        linhaDe.set(m[1], i);
      }
      linhas.push(m ? bruta.slice(0, m.index) : bruta);
    });
  return { linhas, linhaDe };
}

/**
 * Cria o gravador de quadros (frames) de uma execução.
 * Cada quadro registra a linha em execução e um retrato do estado.
 * `limite` evita consumo excessivo de memória em execuções muito longas.
 */
export function criarGravador(codigo, limite = 6000) {
  const quadros = [];
  let truncado = false;
  const gravar = (tag, dados) => {
    if (quadros.length >= limite) {
      truncado = true;
      return;
    }
    const linha = codigo.linhaDe.get(tag);
    if (linha === undefined) throw new Error(`Marca inexistente no código: ${tag}`);
    quadros.push({ linha, tag, ...dados });
  };
  return { quadros, gravar, get truncado() { return truncado; } };
}
