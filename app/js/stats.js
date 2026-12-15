// Lógica pura de taxa de acerto.
// Jogo: [date, opp, home, min, pts, reb, ast, fg3m, stl, blk, tov]
const MIN = 3;

export const MARKETS = {
  pts: { label: "Pontos", cols: [4] },
  reb: { label: "Rebotes", cols: [5] },
  ast: { label: "Assistências", cols: [6] },
  fg3m: { label: "Bolas de 3", cols: [7] },
  pra: { label: "PTS+REB+AST", cols: [4, 5, 6] },
  pr: { label: "PTS+REB", cols: [4, 5] },
  pa: { label: "PTS+AST", cols: [4, 6] },
  ra: { label: "REB+AST", cols: [5, 6] },
};

export function parseLine(text) {
  const s = String(text ?? "").trim().replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}

export function marketValue(game, market) {
  return MARKETS[market].cols.reduce((sum, c) => sum + (Number(game[c]) || 0), 0);
}

const played = (games) => games.filter((g) => Number(g[MIN]) > 0);

export function hitRate(games, market, line, n) {
  const list = played(games);
  const slice = n == null ? list : list.slice(0, n);
  let over = 0, under = 0, push = 0;
  for (const g of slice) {
    const v = marketValue(g, market);
    if (v > line) over++;
    else if (v < line) under++;
    else push++;
  }
  const decided = over + under;
  return { over, under, push, total: slice.length, pct: decided ? over / decided : null };
}

export function summarize(games, market, line) {
  const list = played(games);
  const values = list.map((g) => marketValue(g, market));
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = !sorted.length ? null : sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return {
    windows: {
      l5: hitRate(list, market, line, 5),
      l10: hitRate(list, market, line, 10),
      l20: hitRate(list, market, line, 20),
      season: hitRate(list, market, line, null),
    },
    avg: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null,
    median,
    home: hitRate(list.filter((g) => g[2] === true), market, line, null),
    away: hitRate(list.filter((g) => g[2] === false), market, line, null),
  };
}

export function vsOpponent(games, market, line, opp) {
  return hitRate(games.filter((g) => g[1] === opp), market, line, null);
}

// Confronto direto: temporada atual + anteriores, só contra `opp`, os n mais recentes.
export function headToHead(current, past, market, line, opp, n = 10) {
  const games = played([...(current || []), ...(past || [])])
    .filter((g) => g[1] === opp)
    .sort((a, b) => (a[0] < b[0] ? 1 : a[0] > b[0] ? -1 : 0))
    .slice(0, n);
  const r = hitRate(games, market, line, null);
  r.games = games.map((g) => {
    const value = marketValue(g, market);
    return { date: g[0], value, home: g[2], cls: value > line ? "over" : value < line ? "under" : "push" };
  });
  return r;
}
