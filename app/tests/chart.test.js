import { test } from "node:test";
import assert from "node:assert/strict";
import { barChartSVG } from "../js/chart.js";

const count = (s, re) => (s.match(re) || []).length;

test("gráfico marca over, under e push e desenha a linha", () => {
  const svg = barChartSVG([30, 20, 25], 25, { width: 300, height: 120 });
  assert.ok(svg.startsWith("<svg"));
  assert.equal(count(svg, /class="bar over"/g), 1);
  assert.equal(count(svg, /class="bar under"/g), 1);
  assert.equal(count(svg, /class="bar push"/g), 1);
  assert.equal(count(svg, /<line /g), 1);
});

test("gráfico sem valores não quebra", () => {
  const svg = barChartSVG([], 10, { width: 300, height: 120 });
  assert.ok(svg.startsWith("<svg"));
  assert.equal(count(svg, /class="bar /g), 0);
});
