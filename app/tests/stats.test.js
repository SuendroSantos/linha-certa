import { test } from "node:test";
import assert from "node:assert/strict";
import { MARKETS, parseLine, marketValue, hitRate, summarize, vsOpponent } from "../js/stats.js";

// [date, opp, home, min, pts, reb, ast, fg3m, stl, blk, tov]
const g = (pts, { min = 30, opp = "LAL", home = true, reb = 5, ast = 5, fg3m = 2 } = {}) =>
  ["2026-12-01", opp, home, min, pts, reb, ast, fg3m, 1, 1, 2];

test("parseLine aceita vírgula e ponto", () => {
  assert.equal(parseLine("25,5"), 25.5);
  assert.equal(parseLine(" 25.5 "), 25.5);
  assert.equal(parseLine("7"), 7);
});

test("parseLine rejeita entrada inválida", () => {
  assert.equal(parseLine("abc"), null);
  assert.equal(parseLine(""), null);
  assert.equal(parseLine("-3"), null);
  assert.equal(parseLine("25,5,1"), null);
});

test("MARKETS tem os 8 mercados com rótulos em português", () => {
  assert.deepEqual(Object.keys(MARKETS), ["pts", "reb", "ast", "fg3m", "pra", "pr", "pa", "ra"]);
  assert.equal(MARKETS.pra.label, "PTS+REB+AST");
  assert.equal(MARKETS.fg3m.label, "Bolas de 3");
});

test("marketValue soma combinações", () => {
  const game = g(20, { reb: 7, ast: 4, fg3m: 3 });
  assert.equal(marketValue(game, "pts"), 20);
  assert.equal(marketValue(game, "fg3m"), 3);
  assert.equal(marketValue(game, "pra"), 31);
  assert.equal(marketValue(game, "ra"), 11);
});

test("hitRate conta over, under e push; push fica fora do pct", () => {
  const r = hitRate([g(30), g(20), g(25), g(26)], "pts", 25, null);
  assert.deepEqual({ ...r, pct: undefined }, { over: 2, under: 1, push: 1, total: 4, pct: undefined });
  assert.ok(Math.abs(r.pct - 2 / 3) < 1e-9);
});

test("hitRate ignora jogos com 0 minutos antes de cortar a janela", () => {
  const games = [g(0, { min: 0 }), g(30), g(10)];
  const r = hitRate(games, "pts", 20.5, 2);
  assert.equal(r.total, 2);
  assert.equal(r.over, 1);
  assert.equal(r.under, 1);
});

test("hitRate com menos jogos que a janela usa o número real", () => {
  const games = Array.from({ length: 14 }, (_, i) => g(i < 9 ? 30 : 10));
  const r = hitRate(games, "pts", 20.5, 20);
  assert.equal(r.total, 14);
  assert.equal(r.over, 9);
});

test("hitRate sem jogos devolve pct null", () => {
  const r = hitRate([], "pts", 20.5, 10);
  assert.equal(r.total, 0);
  assert.equal(r.pct, null);
});

test("summarize traz janelas, média, mediana e casa/fora", () => {
  const games = [g(30, { home: true }), g(10, { home: false }), g(20, { home: true }), g(0, { min: 0 })];
  const s = summarize(games, "pts", 15.5);
  assert.equal(s.windows.l5.total, 3);
  assert.equal(s.windows.season.over, 2);
  assert.equal(s.avg, 20);
  assert.equal(s.median, 20);
  assert.equal(s.home.over, 2);
  assert.equal(s.away.under, 1);
});

test("summarize sem jogos tem média e mediana null", () => {
  const s = summarize([], "pts", 15.5);
  assert.equal(s.avg, null);
  assert.equal(s.median, null);
});

test("vsOpponent filtra pelo adversário de cada jogo", () => {
  const games = [g(30, { opp: "BOS" }), g(10, { opp: "LAL" }), g(28, { opp: "BOS" })];
  const r = vsOpponent(games, "pts", 25.5, "BOS");
  assert.equal(r.total, 2);
  assert.equal(r.over, 2);
});

test("headToHead junta temporadas, filtra o adversário e pega os 10 mais recentes", async () => {
  const { headToHead } = await import("../js/stats.js");
  const cur = [["2026-12-01", "POR", true, 30, 30, 5, 5, 2], ["2026-11-01", "LAL", true, 30, 10, 5, 5, 2]];
  const past = Array.from({ length: 12 }, (_, i) => [`2025-0${(i % 9) + 1}-1${i % 10}`, "POR", false, 30, i < 6 ? 30 : 10, 5, 5, 2]);
  past.push(["2025-01-01", "POR", false, 0, 0, 0, 0, 0]); // não jogou
  const h = headToHead(cur, past, "pts", 25.5, "POR", 10);
  assert.equal(h.total, 10);
  assert.equal(h.games.length, 10);
  assert.equal(h.games[0].date, "2026-12-01");
  assert.deepEqual(h.games[0], { date: "2026-12-01", value: 30, home: true, cls: "over" });
  assert.ok(h.games.every((g, i) => i === 0 || g.date <= h.games[i - 1].date));
});

test("headToHead sem histórico passado usa só a temporada atual", async () => {
  const { headToHead } = await import("../js/stats.js");
  const h = headToHead([["2026-12-01", "POR", true, 30, 30, 5, 5, 2]], undefined, "pts", 25.5, "POR");
  assert.equal(h.total, 1);
});
