import { test } from "node:test";
import assert from "node:assert/strict";
import { normalize, searchPlayers } from "../js/search.js";

const players = [
  { id: 1, name: "Nikola Jokić", team: "DEN" },
  { id: 2, name: "Luka Dončić", team: "LAL" },
  { id: 3, name: "Kyle Lowry", team: "PHI" },
  { id: 4, name: "Lu Dort", team: "OKC" },
];

test("normalize tira acento e caixa", () => {
  assert.equal(normalize("Nikola Jokić"), "nikola jokic");
  assert.equal(normalize("  DONČIĆ "), "doncic");
});

test("busca sem acento encontra nomes com acento", () => {
  assert.deepEqual(searchPlayers(players, "jokic").map((p) => p.id), [1]);
  assert.deepEqual(searchPlayers(players, "doncic").map((p) => p.id), [2]);
});

test("quem começa com o termo vem antes de quem só contém", () => {
  const extra = [...players, { id: 5, name: "Paul Lucas", team: "X" }, { id: 6, name: "Abluz Zed", team: "Y" }];
  // começa o nome: Lu Dort, Luka; começa uma palavra: Paul Lucas; só contém: Abluz
  assert.deepEqual(searchPlayers(extra, "lu").map((p) => p.id), [4, 2, 5, 6]);
});

test("termo vazio devolve lista vazia e limit funciona", () => {
  assert.deepEqual(searchPlayers(players, "  "), []);
  assert.equal(searchPlayers(players, "o", 2).length, 2);
});
