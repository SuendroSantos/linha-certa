// Gráfico de barras em SVG. values em ordem cronológica (mais antigo à esquerda).
export function barChartSVG(values, line, { width = 340, height = 140 } = {}) {
  const pad = 18;
  const max = Math.max(line, ...values, 1) * 1.15;
  const y = (v) => height - pad - (v / max) * (height - pad * 2);
  const n = values.length;
  const slot = n ? (width - pad * 2) / n : 0;
  const bw = Math.max(4, slot * 0.7);
  const bars = values
    .map((v, i) => {
      const cls = v > line ? "over" : v < line ? "under" : "push";
      const x = pad + i * slot + (slot - bw) / 2;
      const top = y(v);
      const h = Math.max(1, height - pad - top);
      return `<rect class="bar ${cls}" x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="2"><title>${v}</title></rect>` +
        (n <= 20 ? `<text class="val" x="${(x + bw / 2).toFixed(1)}" y="${(top - 3).toFixed(1)}">${v}</text>` : "");
    })
    .join("");
  const ly = y(line).toFixed(1);
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Gráfico jogo a jogo">` +
    bars +
    `<line x1="${pad}" x2="${width - pad}" y1="${ly}" y2="${ly}" class="linemark"/>` +
    `</svg>`;
}
