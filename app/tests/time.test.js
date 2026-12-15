import { test } from "node:test";
import assert from "node:assert/strict";
import { formatBrt } from "../js/time.js";

test("formatBrt converte UTC para horário de Brasília", () => {
  assert.equal(formatBrt("2026-12-16T00:30:00Z"), "15/12 às 21:30");
  assert.equal(formatBrt("2026-12-16T04:00:00Z"), "16/12 às 01:00");
});

test("formatBrt com data inválida devolve traço", () => {
  assert.equal(formatBrt("lixo"), "—");
});
