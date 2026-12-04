import { esc } from './dom.js';

/**
 * Gráficos em SVG puro (sem bibliotecas).
 *
 * Cores: cada entidade tem um "slot" fixo (--serie-1..3 no CSS), nunca pela
 * posição no gráfico — Bubble/BFS = 1, Merge/DFS = 2, Quick/DFS rec. = 3.
 * Paleta validada (daltonismo e contraste) em claro e escuro; como os tons 2 e 3
 * têm contraste < 3:1 no fundo claro, todo gráfico traz rótulos diretos de valor
 * e há sempre a tabela com os mesmos números ao lado.
 *
 * Interação: cada marca tem data-tip (dica flutuante, ver app.js) e é focável
 * pelo teclado (tabindex + aria-label).
 */

export const fmt = (v) => (Number.isInteger(v) ? v.toLocaleString('pt-BR') : v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }));

/** Valor "redondo" ≥ v para o topo do eixo, e o passo das linhas de grade. */
function escalaLinear(max, divisoes = 4) {
  if (!(max > 0)) return { topo: 1, passo: 0.25 };
  const bruto = max / divisoes;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= bruto);
  return { topo: passo * Math.ceil(max / passo), passo };
}

const curto = (v) => {
  if (v >= 1e6) return `${fmt(+(v / 1e6).toFixed(1))} mi`;
  if (v >= 1e4) return `${fmt(+(v / 1e3).toFixed(0))} mil`;
  return fmt(v);
};

/** Retângulo com cantos de 4px só na ponta do dado (base reta). */
function barra(x, y, w, h, dir) {
  const r = Math.min(4, dir === 'h' ? h / 2 : w / 2, dir === 'h' ? w : h);
  if (w <= 0 || h <= 0) return '';
  if (dir === 'h') {
    // cresce para a direita a partir de x
    return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
  }
  // cresce para cima a partir da base y+h
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

function legenda(series) {
  if (series.length < 2) return '';
  return `<ul class="graf-legenda">${series
    .map((s) => `<li><i class="serie-${s.serie}"></i>${esc(s.nome)}</li>`)
    .join('')}</ul>`;
}

/**
 * Barras horizontais: uma barra por item (um único eixo / uma medida).
 * itens: [{ rotulo, valor, serie, destaque? }]
 */
export function barrasH({ titulo, subtitulo = '', itens, unidade = '', largura: L = 520, escalaMax = null }) {
  const rotW = L < 420 ? 96 : 118;
  const valW = L < 420 ? 52 : 78;
  const linha = 30;
  const esp = 18;
  const top = 6;
  const H = top + itens.length * linha + 4;
  // escalaMax fixa o eixo (ex.: animação em que as barras crescem até o valor final)
  const max = escalaMax ?? Math.max(...itens.map((i) => i.valor), 0);
  const largura = L - rotW - valW;
  const linhas = itens
    .map((it, k) => {
      const y = top + k * linha;
      const w = max > 0 ? Math.max(it.valor > 0 ? 2 : 0, (it.valor / max) * largura) : 0;
      const dica = `${it.rotulo}: ${fmt(it.valor)}${unidade ? ' ' + unidade : ''}`;
      return `<g class="marca ${it.destaque ? 'destaque' : ''}" data-tip="${esc(dica)}" tabindex="0" aria-label="${esc(dica)}">
        <rect class="alvo" x="0" y="${y}" width="${L}" height="${linha}"/>
        <text class="graf-rot" x="${rotW - 8}" y="${y + linha / 2 + 4}" text-anchor="end">${esc(it.rotulo)}${it.destaque ? ' ◀' : ''}${it.marca ? ' ' + esc(it.marca) : ''}</text>
        <path class="serie-${it.serie}" d="${barra(rotW, y + (linha - esp) / 2, w, esp, 'h')}"/>
        <text class="graf-val" x="${rotW + w + 6}" y="${y + linha / 2 + 4}">${esc(curto(it.valor))}</text>
      </g>`;
    })
    .join('');
  return `<figure class="grafico">
    ${titulo ? `<figcaption><b>${esc(titulo)}</b>${subtitulo ? ` <small>${esc(subtitulo)}</small>` : ''}</figcaption>` : ''}
    <svg viewBox="0 0 ${L} ${H}" width="${L}" role="img" aria-label="${esc(titulo)}">
      <line class="graf-base" x1="${rotW}" y1="${top - 2}" x2="${rotW}" y2="${H - 2}"/>
      ${linhas}
    </svg></figure>`;
}

/**
 * Colunas agrupadas: categorias no eixo x, uma coluna por série em cada grupo.
 * series: [{ id, nome, serie }]; valor(categoria, idSerie) -> número
 */
export function colunasAgrupadas({ titulo, subtitulo = '', categorias, series, valor, unidade = '', log = false }) {
  const L = 560;
  const H = 250;
  const m = { e: 52, d: 10, t: 22, b: 46 };
  const pw = L - m.e - m.d;
  const ph = H - m.t - m.b;
  const todos = categorias.flatMap((c) => series.map((s) => valor(c, s.id)));
  const max = Math.max(...todos, 0);
  const { topo, passo } = escalaLinear(max);
  const ticks = [];
  let escY;
  if (log) {
    const tmax = 10 ** Math.ceil(Math.log10(Math.max(max, 10)));
    escY = (v) => m.t + ph - (Math.log10(Math.max(v, 1)) / Math.log10(tmax)) * ph;
    for (let t = 1; t <= tmax; t *= 10) ticks.push(t);
  } else {
    escY = (v) => m.t + ph - (v / topo) * ph;
    for (let t = 0; t <= topo + 1e-9; t += passo) ticks.push(t);
  }
  const grupo = pw / categorias.length;
  const esp = Math.min(24, (grupo * 0.8 - 2 * (series.length - 1)) / series.length);
  const larguraGrupo = series.length * esp + 2 * (series.length - 1);
  const rotular = categorias.length * series.length <= 15;
  const grade = ticks
    .map((t) => `<line class="graf-grade" x1="${m.e}" x2="${L - m.d}" y1="${escY(t)}" y2="${escY(t)}"/><text class="graf-eixo" x="${m.e - 6}" y="${escY(t) + 4}" text-anchor="end">${esc(curto(t))}</text>`)
    .join('');
  const grupos = categorias
    .map((c, ci) => {
      const x0 = m.e + ci * grupo + (grupo - larguraGrupo) / 2;
      const barras = series
        .map((s, si) => {
          const v = valor(c, s.id);
          const x = x0 + si * (esp + 2);
          const y = escY(v);
          const h = m.t + ph - y;
          const dica = `${c} · ${s.nome}: ${fmt(v)}${unidade ? ' ' + unidade : ''}`;
          return `<g class="marca" data-tip="${esc(dica)}" tabindex="0" aria-label="${esc(dica)}">
            <rect class="alvo" x="${x - 1}" y="${m.t}" width="${esp + 2}" height="${ph}"/>
            <path class="serie-${s.serie}" d="${barra(x, y, esp, Math.max(h, v > 0 ? 1.5 : 0), 'v')}"/>
            ${rotular ? `<text class="graf-val" x="${x + esp / 2}" y="${y - 4}" text-anchor="middle">${esc(curto(v))}</text>` : ''}
          </g>`;
        })
        .join('');
      const [l1, l2 = ''] = String(c).split(/ (?=\()/);
      const cx = m.e + ci * grupo + grupo / 2;
      const corta = (t) => (t.length > 24 ? t.slice(0, 23) + '…' : t);
      return `${barras}<text class="graf-eixo cat" x="${cx}" y="${H - m.b + 16}" text-anchor="middle">${esc(corta(l1))}${l2 ? `<tspan x="${cx}" dy="13">${esc(corta(l2))}</tspan>` : ''}</text>`;
    })
    .join('');
  return `<figure class="grafico">
    ${titulo ? `<figcaption><b>${esc(titulo)}</b>${subtitulo ? ` <small>${esc(subtitulo)}</small>` : ''}</figcaption>` : ''}
    ${legenda(series)}
    <svg viewBox="0 0 ${L} ${H}" width="${L}" role="img" aria-label="${esc(titulo)}">
      ${grade}
      <line class="graf-base" x1="${m.e}" x2="${L - m.d}" y1="${m.t + ph}" y2="${m.t + ph}"/>
      ${grupos}
    </svg></figure>`;
}

/**
 * Linhas: x numérico (ex.: n) × uma medida, uma linha por série.
 * series: [{ nome, serie, ys: [número por x] }]
 */
export function linhas({ titulo, subtitulo = '', xs, series, rotuloX = '', log = false, unidade = '' }) {
  const L = 560;
  const H = 260;
  const m = { e: 56, d: 92, t: 16, b: 40 };
  const pw = L - m.e - m.d;
  const ph = H - m.t - m.b;
  const xmin = Math.min(...xs);
  const xmax = Math.max(...xs);
  const escX = (x) => m.e + (xmax === xmin ? pw / 2 : ((x - xmin) / (xmax - xmin)) * pw);
  const max = Math.max(...series.flatMap((s) => s.ys), 0);
  const ticks = [];
  let escY;
  if (log) {
    const vals = series.flatMap((s) => s.ys).filter((v) => v > 0);
    const pmin = 10 ** Math.floor(Math.log10(Math.max(1, Math.min(...vals))));
    const pmax = 10 ** Math.ceil(Math.log10(Math.max(max, 10)));
    const a = Math.log10(pmin);
    const b = Math.log10(pmax);
    escY = (v) => m.t + ph - ((Math.log10(Math.max(v, pmin)) - a) / (b - a)) * ph;
    for (let t = pmin; t <= pmax; t *= 10) ticks.push(t);
  } else {
    const { topo, passo } = escalaLinear(max);
    escY = (v) => m.t + ph - (v / topo) * ph;
    for (let t = 0; t <= topo + 1e-9; t += passo) ticks.push(t);
  }
  const grade = ticks
    .map((t) => `<line class="graf-grade" x1="${m.e}" x2="${m.e + pw}" y1="${escY(t)}" y2="${escY(t)}"/><text class="graf-eixo" x="${m.e - 6}" y="${escY(t) + 4}" text-anchor="end">${esc(curto(t))}</text>`)
    .join('');
  const eixoX = xs.map((x, i) => `<text class="graf-eixo" x="${escX(x)}" y="${m.t + ph + 16}" text-anchor="${i === xs.length - 1 && xs.length > 1 ? 'end' : 'middle'}">${esc(fmt(x))}</text>`).join('');
  // rótulo direto no fim de cada linha, afastando rótulos que colidiriam
  const fins = series.map((s) => ({ s, y: escY(s.ys[s.ys.length - 1]) })).sort((a, b) => b.y - a.y);
  for (let i = 1; i < fins.length; i++) if (fins[i - 1].y - fins[i].y < 13) fins[i].y = fins[i - 1].y - 13;
  const tracos = series
    .map((s) => {
      const pts = xs.map((x, i) => `${escX(x)},${escY(s.ys[i])}`).join(' ');
      const marcadores = xs.map((x, i) => `<circle class="serie-${s.serie} ponto" cx="${escX(x)}" cy="${escY(s.ys[i])}" r="4"/>`).join('');
      return `<polyline class="traco serie-${s.serie}" points="${pts}"/>${marcadores}`;
    })
    .join('');
  const rotulos = fins.map((f) => `<text class="graf-rot" x="${m.e + pw + 8}" y="${f.y + 4}">${esc(f.s.nome)}</text>`).join('');
  // colunas de foco por x: mostram todas as séries naquele x (crosshair)
  const meia = xs.length > 1 ? Math.min(...xs.slice(1).map((x, i) => escX(x) - escX(xs[i]))) / 2 : pw / 2;
  const focos = xs
    .map((x, i) => {
      const dica = `${rotuloX} ${fmt(x)} — ` + series.map((s) => `${s.nome}: ${fmt(s.ys[i])}${unidade ? ' ' + unidade : ''}`).join(' · ');
      return `<g class="marca foco" data-tip="${esc(dica)}" tabindex="0" aria-label="${esc(dica)}">
        <rect class="alvo" x="${escX(x) - meia}" y="${m.t}" width="${meia * 2}" height="${ph}"/>
        <line class="graf-mira" x1="${escX(x)}" x2="${escX(x)}" y1="${m.t}" y2="${m.t + ph}"/></g>`;
    })
    .join('');
  return `<figure class="grafico">
    ${titulo ? `<figcaption><b>${esc(titulo)}</b>${subtitulo ? ` <small>${esc(subtitulo)}</small>` : ''}</figcaption>` : ''}
    ${legenda(series)}
    <svg viewBox="0 0 ${L} ${H}" width="${L}" role="img" aria-label="${esc(titulo)}">
      ${grade}
      <line class="graf-base" x1="${m.e}" x2="${m.e + pw}" y1="${m.t + ph}" y2="${m.t + ph}"/>
      ${eixoX}<text class="graf-eixo" x="${m.e + pw / 2}" y="${H - 6}" text-anchor="middle">${esc(rotuloX)}</text>
      ${focos}${tracos}${rotulos}
    </svg></figure>`;
}

/** Slot de cor fixo por entidade (nunca pela posição no gráfico). */
export const SERIE = { bubble: 1, merge: 2, quick: 3, bfs: 1, dfs: 2, 'dfs-rec': 3 };
