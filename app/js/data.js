const NAMES = ["players", "logs", "today", "meta"];
const SHAPES = {
  players: Array.isArray,
  logs: (v) => v && typeof v === "object" && !Array.isArray(v),
  today: Array.isArray,
  meta: (v) => v && typeof v === "object" && typeof v.updated_at === "string",
};

// Nunca lança exceção: devolve os dados ou {error}.
export async function loadData(fetchFn = globalThis.fetch?.bind(globalThis)) {
  try {
    const entries = await Promise.all(
      NAMES.map(async (name) => {
        const res = await fetchFn(`data/${name}.json`);
        if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`);
        const body = await res.json();
        if (!SHAPES[name](body)) throw new Error(`${name}.json em formato inesperado`);
        return [name, body];
      }),
    );
    const data = Object.fromEntries(entries);
    data.h2h = await loadOptional(fetchFn, "h2h");
    return data;
  } catch (err) {
    return { error: String(err?.message || err) };
  }
}

// Arquivo opcional (histórico de confronto): se faltar ou vier quebrado, o app segue sem ele.
async function loadOptional(fetchFn, name) {
  try {
    const res = await fetchFn(`data/${name}.json`);
    if (!res.ok) return {};
    const body = await res.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : {};
  } catch {
    return {};
  }
}
