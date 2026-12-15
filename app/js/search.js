export function normalize(s) {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

// 0 = nome começa com o termo; 1 = alguma palavra começa; 2 = só contém
function rank(name, q) {
  if (name.startsWith(q)) return 0;
  if (name.split(/\s+/).some((w) => w.startsWith(q))) return 1;
  return name.includes(q) ? 2 : -1;
}

export function searchPlayers(players, query, limit = 8) {
  const q = normalize(query);
  if (!q) return [];
  return players
    .map((p) => ({ p, n: normalize(p.name) }))
    .map((x) => ({ ...x, r: rank(x.n, q) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || a.n.localeCompare(b.n))
    .slice(0, limit)
    .map((x) => x.p);
}
