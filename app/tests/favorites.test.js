import { test } from "node:test";
import assert from "node:assert/strict";
import { createFavorites } from "../js/favorites.js";

function memoryStorage(initial) {
  const m = new Map(initial ? Object.entries(initial) : []);
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test("add sem duplicar, has e remove", () => {
  const f = createFavorites(memoryStorage());
  f.add({ playerId: 1, market: "pts", line: 25.5 });
  f.add({ playerId: 1, market: "pts", line: 25.5 });
  assert.equal(f.list().length, 1);
  assert.ok(f.has("1:pts:25.5"));
  f.remove("1:pts:25.5");
  assert.equal(f.list().length, 0);
});

test("favoritos persistem no storage", () => {
  const s = memoryStorage();
  createFavorites(s).add({ playerId: 2, market: "reb", line: 9.5 });
  assert.deepEqual(createFavorites(s).list(), [{ playerId: 2, market: "reb", line: 9.5 }]);
});

test("storage corrompido vira lista vazia", () => {
  const f = createFavorites(memoryStorage({ "linha-certa:favoritos": "{lixo" }));
  assert.deepEqual(f.list(), []);
  f.add({ playerId: 3, market: "ast", line: 6.5 });
  assert.equal(f.list().length, 1);
});
