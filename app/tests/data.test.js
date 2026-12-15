import { test } from "node:test";
import assert from "node:assert/strict";
import { loadData } from "../js/data.js";

const files = {
  "data/players.json": [{ id: 1, name: "A", team: "DEN" }],
  "data/logs.json": { 1: [] },
  "data/today.json": [],
  "data/meta.json": { updated_at: "2026-12-15T12:00:00Z", season: "2026-27" },
};
const okFetch = async (url) => ({ ok: true, json: async () => files[url.split("?")[0]] });

test("loadData devolve os quatro arquivos", async () => {
  const d = await loadData(okFetch);
  assert.equal(d.players.length, 1);
  assert.equal(d.meta.season, "2026-27");
});

test("loadData com 404 devolve erro sem lançar exceção", async () => {
  const d = await loadData(async () => ({ ok: false, status: 404, json: async () => ({}) }));
  assert.ok(d.error);
});

test("loadData com JSON inválido devolve erro", async () => {
  const d = await loadData(async () => ({ ok: true, json: async () => { throw new SyntaxError("x"); } }));
  assert.ok(d.error);
});

test("loadData com formato errado devolve erro", async () => {
  const d = await loadData(async () => ({ ok: true, json: async () => "lixo" }));
  assert.ok(d.error);
});

test("loadData sem rede devolve erro", async () => {
  const d = await loadData(async () => { throw new TypeError("Failed to fetch"); });
  assert.ok(d.error);
});

test("h2h.json é opcional: ausente vira objeto vazio", async () => {
  const d = await loadData(async (url) => {
    const f = { ...files };
    return url.startsWith("data/h2h") ? { ok: false, status: 404, json: async () => ({}) } : { ok: true, json: async () => f[url] };
  });
  assert.equal(d.error, undefined);
  assert.deepEqual(d.h2h, {});
});

test("h2h.json presente é carregado", async () => {
  const d = await loadData(async (url) => ({ ok: true, json: async () => (url.startsWith("data/h2h") ? { 1: [] } : files[url]) }));
  assert.deepEqual(d.h2h, { 1: [] });
});
