const KEY = "linha-certa:favoritos";
const keyOf = (f) => `${f.playerId}:${f.market}:${f.line}`;

export function createFavorites(storage = globalThis.localStorage) {
  const read = () => {
    try {
      const v = JSON.parse(storage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  const write = (list) => storage.setItem(KEY, JSON.stringify(list));
  return {
    list: read,
    has: (key) => read().some((f) => keyOf(f) === key),
    add(f) {
      const list = read();
      if (!list.some((x) => keyOf(x) === keyOf(f))) write([...list, { playerId: f.playerId, market: f.market, line: f.line }]);
    },
    remove: (key) => write(read().filter((f) => keyOf(f) !== key)),
    keyOf,
  };
}
