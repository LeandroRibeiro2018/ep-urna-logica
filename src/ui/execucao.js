import { esc, opcoes } from './dom.js';
import { svgMapa } from './svg.js';
import { fmt } from './graficos.js';

/**
 * "Ver o código executando": um reprodutor de quadros gravados pelos
 * rastreadores de src/core/rastreio/. Mostra lado a lado o código com a linha
 * em execução destacada, o estado das estruturas (vetor, fila/pilha, mapa) e as
 * variáveis locais, com controles de passo, reprodução e velocidade.
 *
 * Estado em ctx.ui.exec = { tipo: 'ordenacao' | 'busca', titulo, rastreio, idx, tocando, vel, ... }.
 * Durante a reprodução só o painel #exec-player é redesenhado (não a tela toda).
 */

const VELOCIDADES = [
  { valor: '1000', rotulo: '1 passo/s' },
  { valor: '400', rotulo: '2,5 passos/s' },
  { valor: '150', rotulo: '~7 passos/s' },
  { valor: '50', rotulo: '20 passos/s' },
  { valor: '15', rotulo: 'turbo' },
];

let timer = null;
let ctxRef = null;

export function abrirExecucao(ctx, dados) {
  parar();
  ctx.ui.exec = { idx: 0, tocando: false, vel: ctx.ui.exec ? ctx.ui.exec.vel : '150', ...dados };
}

export function fecharExecucao(ctx) {
  parar();
  ctx.ui.exec = null;
}

function parar() {
  clearInterval(timer);
  timer = null;
  if (ctxRef && ctxRef.ui.exec) ctxRef.ui.exec.tocando = false;
}

function redesenharPlayer(ctx) {
  const el = document.getElementById('exec-player');
  if (!el) {
    parar();
    return;
  }
  el.outerHTML = renderExecucao(ctx);
  rolarCodigo();
}

/** Mantém a linha em execução visível dentro do painel de código. */
export function rolarCodigo() {
  const box = document.querySelector('#exec-player .codigo');
  const atual = box && box.querySelector('.atual');
  if (!box || !atual) return;
  const topo = atual.offsetTop - box.offsetTop;
  if (topo < box.scrollTop + 20 || topo > box.scrollTop + box.clientHeight - 40) {
    box.scrollTop = Math.max(0, topo - box.clientHeight / 3);
  }
}

function ir(ctx, idx) {
  const ex = ctx.ui.exec;
  if (!ex) return;
  ex.idx = Math.max(0, Math.min(ex.rastreio.quadros.length - 1, idx));
  if (ex.idx === ex.rastreio.quadros.length - 1) parar();
  redesenharPlayer(ctx);
}

function tocar(ctx) {
  const ex = ctx.ui.exec;
  if (!ex) return;
  if (ex.idx >= ex.rastreio.quadros.length - 1) ex.idx = 0;
  ex.tocando = true;
  ctxRef = ctx;
  clearInterval(timer);
  timer = setInterval(() => {
    if (!ctx.ui.exec || !document.getElementById('exec-player')) return parar();
    ir(ctx, ctx.ui.exec.idx + 1);
  }, Number(ex.vel) || 150);
  redesenharPlayer(ctx);
}

// ------------------------------------------------------------------ render
function painelCodigo(q, codigo) {
  return `<div class="codigo" aria-label="Código em execução">${codigo.linhas
    .map(
      (l, i) =>
        `<div class="ln ${i === q.linha ? 'atual' : ''}" ${i === q.linha ? 'aria-current="step"' : ''}><span class="nl">${i + 1}</span><code>${esc(l) || ' '}</code></div>`,
    )
    .join('')}</div>`;
}

function variaveis(vars) {
  const ent = Object.entries(vars || {});
  if (!ent.length) return '';
  return `<dl class="vars">${ent.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
}

function vetorBarras(q, posto) {
  const n = q.vetor.length;
  const W = 560;
  const H = 170;
  const passo = W / Math.max(n, 1);
  const larg = Math.max(2, passo - 2);
  const ord = new Set(q.ordenados);
  const rotular = n <= 40;
  const faixa = q.faixa
    ? `<rect class="faixa" x="${q.faixa[0] * passo}" y="0" width="${(q.faixa[1] - q.faixa[0] + 1) * passo}" height="${H - 18}"/>`
    : '';
  const barras = q.vetor
    .map((r, i) => {
      const h = ((posto.get(r.id) + 1) / n) * (H - 34);
      const marca = q.marcas[i] || (ord.has(i) ? 'ordenado' : '');
      const x = i * passo + (passo - larg) / 2;
      const dica = `posição ${i}: ${r.descricao()}`;
      return `<g data-tip="${esc(dica)}"><rect class="item ${marca}" x="${x}" y="${H - 18 - h}" width="${larg}" height="${h}" rx="2"/>${
        rotular ? `<text x="${x + larg / 2}" y="${H - 5}" text-anchor="middle">${esc(r.id.slice(-2))}</text>` : ''
      }</g>`;
    })
    .join('');
  return `<svg class="vetor-viz" viewBox="0 0 ${W} ${H}" role="img" aria-label="Vetor de registros: altura = posição final na ordem do critério">${faixa}${barras}</svg>
    <p class="legenda"><span class="lg comparando"></span>comparando <span class="lg trocando"></span>trocando <span class="lg pivo"></span>pivô <span class="lg escrito"></span>escrito pelo merge <span class="lg ordenado"></span>posição definitiva <span class="lg faixa"></span>trecho em trabalho · altura da barra = lugar do registro na ordem final; rótulo = final do id.</p>`;
}

function vizOrdenacao(ex, q) {
  return `
    ${vetorBarras(q, ex.posto)}
    <div class="metricas">
      <div><span>Comparações</span><b>${fmt(q.comparacoes)}</b></div>
      <div><span>Movimentações</span><b>${fmt(q.movimentacoes)}</b></div>
      ${q.pilha.length ? `<div><span>Pilha de chamadas (${q.pilha.length})</span><b class="mono">${esc(q.pilha.slice(-3).join(' › '))}</b></div>` : ''}
    </div>`;
}

function vizBusca(ex, q) {
  const fr = q.fronteira;
  const nomeFr = ex.estrategia === 'bfs' ? 'Fila (frente →)' : 'Pilha (topo →)';
  const rot = ex.rotuloAcao || ((a) => a);
  const mapa = ex.cenario
    ? svgMapa(ex.cenario, q.estadoAtual || ex.cenario.estadoInicial(), { caminho: [ex.cenario.inicio, ...q.caminhoAtual], interativo: false })
    : '';
  return `
    ${mapa}
    <div class="metricas">
      <div><span>Estado em expansão</span><b class="mono">${q.atual ? esc(q.atual) : '—'}</b></div>
      <div><span>Caminho até ele</span><b>${q.caminhoAtual.length ? esc(q.caminhoAtual.map(rot).join(' → ')) : 'início'}</b></div>
      ${q.vizinho ? `<div><span>Sucessor analisado</span><b class="mono">${esc(q.vizinho)}</b></div>` : ''}
      <div><span>Expandidos</span><b>${q.expandidos}</b></div>
      <div><span>Repetidos evitados</span><b>${q.repetidos}</b></div>
      <div><span>AVL de visitados (tam. / altura)</span><b>${q.tamanhoAVL} / ${q.alturaAVL}</b></div>
    </div>
    <div class="fronteira"><b>${nomeFr} · ${q.tamanhoFronteira}</b>
      <div class="fila">${fr.length ? fr.map((k, i) => `<span class="chip mono ${i === 0 ? 'frente' : ''}">${esc(k)}</span>`).join('') : '<em>vazia</em>'}${q.tamanhoFronteira > fr.length ? `<span class="nota">+${q.tamanhoFronteira - fr.length}</span>` : ''}</div>
    </div>`;
}

export function renderExecucao(ctx) {
  const ex = ctx.ui.exec;
  if (!ex) return '<div id="exec-player"></div>';
  const qs = ex.rastreio.quadros;
  const q = qs[ex.idx];
  const fim = ex.idx === qs.length - 1;
  return `
  <section class="painel execucao" id="exec-player" aria-label="Código em execução">
    <header class="exec-cab">
      <h3>👁 Código em execução <small>${esc(ex.titulo)}</small></h3>
      <button class="btn sec mini" data-acao="execFechar" title="Fechar o visualizador">✕ Fechar</button>
    </header>
    <div class="exec-controles">
      <button class="btn sec" data-acao="execIr" data-para="0" title="Primeiro passo" ${ex.idx === 0 ? 'disabled' : ''}>⏮</button>
      <button class="btn sec" data-acao="execIr" data-delta="-1" title="Passo anterior (←)" ${ex.idx === 0 ? 'disabled' : ''}>◀ Anterior</button>
      ${ex.tocando ? '<button class="btn" data-acao="execPausar">⏸ Pausar</button>' : `<button class="btn" data-acao="execTocar">▶ ${fim ? 'Repetir' : 'Reproduzir'}</button>`}
      <button class="btn sec" data-acao="execIr" data-delta="1" title="Próximo passo (→)" ${fim ? 'disabled' : ''}>Próximo ▶</button>
      <button class="btn sec" data-acao="execIr" data-para="${qs.length - 1}" title="Último passo" ${fim ? 'disabled' : ''}>⏭</button>
      <label>Velocidade<select data-acao-change="execVel">${opcoes(VELOCIDADES, ex.vel)}</select></label>
      <label class="exec-slider">Passo ${ex.idx + 1} de ${qs.length}
        <input type="range" min="0" max="${qs.length - 1}" value="${ex.idx}" data-exec-slider aria-label="Passo da execução"/></label>
    </div>
    <p class="exec-nota" role="status" aria-live="polite">${esc(q.nota || '')}</p>
    <div class="exec-grade">
      <div>
        ${painelCodigo(q, ex.rastreio.codigo)}
        ${variaveis(q.vars)}
      </div>
      <div class="exec-estado">${ex.tipo === 'ordenacao' ? vizOrdenacao(ex, q) : vizBusca(ex, q)}</div>
    </div>
    ${ex.rastreio.truncado ? `<p class="aviso-txt">⚠ Execução longa: só os primeiros ${qs.length} passos foram gravados (o resultado final do algoritmo não muda).</p>` : ''}
    <p class="nota">Este código é a versão instrumentada do algoritmo real do jogo: os testes (<code>tests/rastreio.test.js</code>) garantem as mesmas comparações, trocas e ordem de visita. Use ← e → para avançar passo a passo.</p>
  </section>`;
}

export const acoes = {
  execFechar(el, ctx) {
    fecharExecucao(ctx);
    ctx.rerender();
  },
  execIr(el, ctx) {
    const ex = ctx.ui.exec;
    if (!ex) return;
    parar();
    ir(ctx, el.dataset.para !== undefined ? Number(el.dataset.para) : ex.idx + Number(el.dataset.delta));
  },
  execTocar(el, ctx) {
    tocar(ctx);
  },
  execPausar(el, ctx) {
    parar();
    redesenharPlayer(ctx);
  },
};

/** Liga eventos que o despachante genérico de app.js não cobre (slider, velocidade, setas). */
export function instalarEventos(ctx) {
  ctxRef = ctx;
  document.addEventListener('input', (ev) => {
    if (ev.target.matches('[data-exec-slider]') && ctx.ui.exec) {
      parar();
      ctx.ui.exec.idx = Number(ev.target.value);
      const el = document.getElementById('exec-player');
      if (el) {
        // redesenha mantendo o foco no slider
        el.outerHTML = renderExecucao(ctx);
        rolarCodigo();
        const s = document.querySelector('[data-exec-slider]');
        if (s) s.focus();
      }
    }
  });
  document.addEventListener('change', (ev) => {
    if (ev.target.matches('[data-acao-change="execVel"]') && ctx.ui.exec) {
      ctx.ui.exec.vel = ev.target.value;
      if (ctx.ui.exec.tocando) tocar(ctx);
    }
  });
  document.addEventListener('keydown', (ev) => {
    if (!ctx.ui.exec || !document.getElementById('exec-player')) return;
    if (ev.target.matches('input[type=text], input[type=number], select, textarea')) return;
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      if (ev.target.matches('[data-exec-slider]')) return; // o próprio slider trata as setas
      ev.preventDefault();
      parar();
      ir(ctx, ctx.ui.exec.idx + (ev.key === 'ArrowRight' ? 1 : -1));
    }
  });
}
