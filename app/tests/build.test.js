import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

test("elementos com o atributo hidden ficam escondidos mesmo com display próprio", () => {
  assert.match(read("../styles.css"), /\[hidden\]\s*\{\s*display:\s*none\s*!important;?\s*\}/);
});

test("o nome do cache do service worker é carimbado a cada publicação", () => {
  assert.match(read("../sw.js"), /const CACHE = "linha-certa-__BUILD__";/);
  assert.match(read("../../.github/workflows/update-data.yml"), /sed -i "s\/__BUILD__\/\$\{GITHUB_SHA::7\}\/" app\/sw\.js/);
});

test("o service worker baixa os arquivos do app sem o cache HTTP ao instalar", () => {
  assert.match(read("../sw.js"), /cache: "reload"/);
});
