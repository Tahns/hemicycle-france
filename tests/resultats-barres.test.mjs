// Tests de extraireResultatsBarres() : rapport PDF Odoxa, graphique en barres (noms à gauche, score sur la même ligne, colonne « rappels » à ignorer).
// USAGE : node tests/resultats-barres.test.mjs
import assert from "assert";
import { extraireResultatsBarres } from "../scripts/resultats-notice.js";

const CANDIDATS = ["Marine Le Pen", "Jean-Luc Mélenchon", "David Lisnard", "Édouard Philippe", "Raphaël Glucksmann", "Éric Zemmour", "Marine Tondelier", "Fabien Roussel"];
const LIGNES = [["Marine Le Pen", "30,5%"], ["Jean-Luc Mélenchon", "21%"], ["David Lisnard", "17,5%"], ["Raphaël Glucksmann", "12%"], ["Édouard Philippe", "9%"], ["Éric Zemmour", "4%"], ["Marine Tondelier", "3%"], ["Fabien Roussel", "3%"]];
function page({ numero = 1, lignes = LIGNES, extra = [] } = {}) {
  const it = [{ str: "Intentions de vote au premier tour", x: 355, y: 497 }, { str: `Hypothèse ${numero} avec Edouard Philippe et David Lisnard`, x: 360, y: 468 }];
  lignes.forEach(([nom, v], k) => {
    const y = 333 - k * 26;
    it.push({ str: nom, x: 340, y }, { str: v, x: 460 + k * 10, y: y - 2 }, { str: "37%", x: 833, y }); // colonne « rappels » (x >= 700) ignorée
  });
  return [...it, ...extra];
}
const lire = (pages) => { const j = []; return { r: extraireResultatsBarres(pages, { candidats: CANDIDATS, journal: (m) => j.push(m) }), j }; };

{ const { r, j } = lire([page()]); assert.ok(r, j.join(" | ")); assert.strictEqual(r.hypotheses1T[0].scores["Marine Le Pen"], 30.5); assert.strictEqual(r.hypotheses1T[0].scores["Édouard Philippe"], 9); assert.deepStrictEqual(r.hypotheses2T, []); }
// somme hors 98-102
assert.strictEqual(lire([page({ lignes: LIGNES.map(([n, v], k) => [n, k === 0 ? "45%" : v]) })]).r, null);
// ligne sans score
{ const p = page(); p.splice(p.findIndex((x) => x.str === "21%"), 1); assert.strictEqual(lire([p]).r, null); }
// score supplémentaire dans la zone des résultats
assert.strictEqual(lire([page({ extra: [{ str: "5%", x: 500, y: 100 }] })]).r, null);
// numérotation incomplète (hypothèse 2 seule) et hypothèse lue deux fois
assert.strictEqual(lire([page({ numero: 2 })]).r, null);
assert.strictEqual(lire([page(), page()]).r, null);
// page « soutiens » ignorée
{ const { r } = lire([page(), page({ numero: 1, extra: [{ str: "Soutiens", x: 10, y: 10 }] })]); assert.ok(r); }
console.log("ok resultats-barres");
