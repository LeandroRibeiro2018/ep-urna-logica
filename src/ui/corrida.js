import { esc, opcoes, tabela, ms } from './dom.js';
import { barrasH, SERIE, fmt } from './graficos.js';
import { ALGORITMOS } from '../core/ordenacao/ordenacao.js';
import { CRITERIOS } from '../core/registros.js';
import { rastrearOrdenacao } from '../core/rastreio/ordenacaoPassos.js';

/**
 * Comparação DINÂMICA da Fase 1: "corrida" dos três algoritmos sobre o mesmo lote.
 *
 * O relógio da corrida é a operação básica da ordenação — a comparação: a cada
 * tique, cada algoritmo ainda em execução faz mais uma comparação. Quem precisa
 * de menos comparações termina primeiro. Os quadros vêm dos rastreadores
 * (src/core/rastreio), idênticos às implementações reais (testado).
 *
 * Estado em ctx.ui.corrida = { chave, dados, t, tocando, vel }.
 * Durante a animação só o bloco #corrida é redesenhado.
 */

const VELOCIDADES = [
  { valor: '120', rotulo: 'lenta' },
  { valor: '45', rotulo: 'normal' },
  { valor: '15', rotulo: 'rápida' },
];

let timer = null;

function preparar(lote, criterio) {
  const cmp = CRITERIOS[criterio].cmp;
  const algs = Object.values(ALGORITMOS).map((a) => {
    const r = rastrearOrdenacao(a.id, lote, cmp);
    const real = a.fn(lote, cmp); // tempo medido na implementação real (sem gravação)
    // quadroEm[c] = último quadro com até c comparações feitas
    const quadroEm = new Array(r.comparacoes + 1).fill(0);
    let q = 0;
    for (let c = 0; c <= r.comparacoes; c++) {
      while (q + 1 < r.quadros.length && r.quadros[q + 1].comparacoes <= c) q++;
      quadroEm[c] = q;
    }
    // no fim, mostra o último quadro (vetor ordenado, tudo definitivo)
    quadroEm[r.comparacoes] = r.quadros.length - 1;
    return { id: a.id, nome: a.nome, r, quadroEm, tempoMs: real.tempoMs };
  });
  const posto = new Map(algs[0].r.vetor.map((reg, i) => [reg.id, i]));
  const tMax = Math.max(...algs.map((a) => a.r.comparacoes));
  const ordemChegada = algs.slice().sort((x, y) => x.r.comparacoes - y.r.comparacoes).map((a) => a.id);
  return { algs, posto, tMax, ordemChegada, criterio, n: lote.length };
}

function estadoEm(alg, t) {
  const c = Math.min(t, alg.r.comparacoes);
  return { quadro: alg.r.quadros[alg.quadroEm[c]], terminou: t >= alg.r.comparacoes };
}

function miniVetor(q, posto, terminou) {
  const n = q.vetor.length;
  const W = 300;
  const H = 64;
  const passo = W / Math.max(n, 1);
  const larg = Math.max(1.5, passo - 1.5);
  const ord = new Set(q.ordenados);
  return `<svg class="vetor-viz mini-vetor" viewBox="0 0 ${W} ${H}" aria-hidden="true">${
    q.faixa && !terminou ? `<rect class="faixa" x="${q.faixa[0] * passo}" y="0" width="${(q.faixa[1] - q.faixa[0] + 1) * passo}" height="${H}"/>` : ''
  }${q.vetor
    .map((r, i) => {
      const h = ((posto.get(r.id) + 1) / n) * (H - 4);
      const marca = terminou ? 'ordenado' : q.marcas[i] || (ord.has(i) ? 'ordenado' : '');
      return `<rect class="item ${marca}" x="${i * passo + (passo - larg) / 2}" y="${H - h}" width="${larg}" height="${h}" rx="1.5"/>`;
    })
    .join('')}</svg>`;
}

function blocoCorrida(ctx) {
  const c = ctx.ui.corrida;
  const d = c.dados;
  const t = c.t;
  const est = d.algs.map((a) => ({ a, ...estadoEm(a, t) }));
  const lugar = (id) => d.ordemChegada.indexOf(id) + 1;
  const maxMov = Math.max(...d.algs.map((a) => a.r.movimentacoes));
  const itens = (k) =>
    est.map(({ a, quadro, terminou }) => ({
      rotulo: a.nome,
      valor: quadro[k],
      serie: SERIE[a.id],
      destaque: a.id === c.atual,
      marca: terminou ? `🏁${lugar(a.id)}º` : '',
    }));
  const fim = t >= d.tMax;
  return `<div id="corrida">
    <div class="exec-controles">
      ${c.tocando ? '<button class="btn" data-acao="corPausar">⏸ Pausar</button>' : `<button class="btn" data-acao="corTocar">▶ ${fim ? 'Corrida: ver de novo' : t === 0 ? 'Iniciar corrida' : 'Continuar'}</button>`}
      <button class="btn sec" data-acao="corIr" data-para="0" ${t === 0 ? 'disabled' : ''}>⏮ Largada</button>
      <button class="btn sec" data-acao="corIr" data-para="${d.tMax}" ${fim ? 'disabled' : ''}>⏭ Resultado final</button>
      <label>Velocidade<select data-cor-vel>${opcoes(VELOCIDADES, c.vel)}</select></label>
      <label class="exec-slider"><span>Comparações feitas por cada algoritmo: <b>${fmt(Math.min(t, d.tMax))}</b> de ${fmt(d.tMax)}</span>
        <input type="range" min="0" max="${d.tMax}" value="${t}" data-cor-slider aria-label="Momento da corrida"/></label>
    </div>
    <div class="corrida-pistas">
      ${est
        .map(
          ({ a, quadro, terminou }) => `<div class="pista ${terminou ? 'chegou' : ''}">
            <div class="pista-cab"><i class="cor serie-${SERIE[a.id]}"></i><b>${esc(a.nome)}</b>
              <small>${terminou ? `🏁 terminou em ${lugar(a.id)}º · ${fmt(a.r.comparacoes)} comparações` : esc(quadro.nota || '')}</small></div>
            ${miniVetor(quadro, d.posto, terminou)}
          </div>`,
        )
        .join('')}
    </div>
    <div class="duas">
      ${barrasH({ titulo: 'Comparações', subtitulo: 'chamadas ao comparador', itens: itens('comparacoes'), escalaMax: d.tMax })}
      ${barrasH({ titulo: 'Movimentações', subtitulo: 'escritas no vetor', itens: itens('movimentacoes'), escalaMax: maxMov })}
    </div>
  </div>`;
}

/** Painel completo de comparação da Fase 1 (dinâmico). */
export function painelComparacao(ctx, lote, { seed, criterio, atual }) {
  const chave = `${seed}|${lote.length}|${criterio}`;
  if (!ctx.ui.corrida || ctx.ui.corrida.chave !== chave) {
    pararCorrida(ctx);
    const dados = preparar(lote, criterio);
    ctx.ui.corrida = { chave, dados, t: dados.tMax, tocando: false, vel: ctx.ui.corrida ? ctx.ui.corrida.vel : '45' };
  }
  const c = ctx.ui.corrida;
  c.atual = atual;
  const d = c.dados;
  const L = d.algs.map((a) => ({ id: a.id, nome: a.nome, comparacoes: a.r.comparacoes, movimentacoes: a.r.movimentacoes, tempoMs: a.tempoMs }));
  const menor = L.reduce((a, b) => (b.comparacoes < a.comparacoes ? b : a));
  const bub = L.find((l) => l.id === 'bubble');
  return `<section class="painel">
    <h3>Comparação dos três algoritmos neste lote <small>(${d.n} registros · critério: ${esc(CRITERIOS[criterio].nome)})</small></h3>
    <p class="nota">Os três ordenam exatamente a mesma entrada; o gráfico acompanha o critério selecionado acima. Na <b>corrida</b>, a cada tique cada algoritmo faz mais uma comparação: quem precisa de menos chega primeiro.
    Resultado: <b>${esc(menor.nome)}</b> usa menos comparações${bub && menor.id !== 'bubble' ? `; o Bubble Sort faz ${fmt(+(bub.comparacoes / menor.comparacoes).toFixed(1))}× mais` : ''}. Com n = ${d.n}: n² = ${fmt(d.n * d.n)} e n·log₂n ≈ ${fmt(Math.round(d.n * Math.log2(d.n)))}.${atual ? ' ◀ marca o algoritmo selecionado.' : ''}</p>
    ${blocoCorrida(ctx)}
    <details><summary>Ver em tabela</summary>${tabela(
      [
        { titulo: 'Algoritmo', valor: (x) => x.nome + (x.id === atual ? ' ◀' : '') },
        { titulo: 'Comparações', valor: (x) => fmt(x.comparacoes), classe: 'num' },
        { titulo: 'Movimentações', valor: (x) => fmt(x.movimentacoes), classe: 'num' },
        { titulo: 'Tempo (ms)', valor: (x) => ms(x.tempoMs), classe: 'num' },
      ],
      L,
    )}<p class="nota">Com poucos registros o tempo é dominado por ruído da máquina; compare pelas contagens. Tempos com lotes maiores: <a href="#/resultados">Resultados</a>.</p></details>
  </section>`;
}

// ----------------------------------------------------------------- animação
function redesenhar(ctx) {
  const el = document.getElementById('corrida');
  if (!el || !ctx.ui.corrida) return pararCorrida(ctx);
  el.outerHTML = blocoCorrida(ctx);
}

export function pararCorrida(ctx) {
  clearInterval(timer);
  timer = null;
  if (ctx && ctx.ui.corrida) ctx.ui.corrida.tocando = false;
}

function tocar(ctx) {
  const c = ctx.ui.corrida;
  if (!c) return;
  if (c.t >= c.dados.tMax) c.t = 0;
  c.tocando = true;
  clearInterval(timer);
  timer = setInterval(() => {
    const cc = ctx.ui.corrida;
    if (!cc || !document.getElementById('corrida')) return pararCorrida(ctx);
    cc.t = Math.min(cc.dados.tMax, cc.t + 1);
    if (cc.t >= cc.dados.tMax) pararCorrida(ctx);
    redesenhar(ctx);
  }, Number(c.vel) || 45);
  redesenhar(ctx);
}

export const acoes = {
  corTocar(el, ctx) {
    tocar(ctx);
  },
  corPausar(el, ctx) {
    pararCorrida(ctx);
    redesenhar(ctx);
  },
  corIr(el, ctx) {
    if (!ctx.ui.corrida) return;
    pararCorrida(ctx);
    ctx.ui.corrida.t = Number(el.dataset.para);
    redesenhar(ctx);
  },
};

export function instalarEventosCorrida(ctx) {
  document.addEventListener('input', (ev) => {
    if (!ev.target.matches('[data-cor-slider]') || !ctx.ui.corrida) return;
    pararCorrida(ctx);
    ctx.ui.corrida.t = Number(ev.target.value);
    redesenhar(ctx);
    const s = document.querySelector('[data-cor-slider]');
    if (s) s.focus();
  });
  document.addEventListener('change', (ev) => {
    if (!ev.target.matches('[data-cor-vel]') || !ctx.ui.corrida) return;
    ctx.ui.corrida.vel = ev.target.value;
    if (ctx.ui.corrida.tocando) tocar(ctx);
  });
}
