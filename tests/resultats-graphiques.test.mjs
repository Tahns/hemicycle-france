// Tests de extraireResultatsGraphiques() : notices dont les résultats sont un graphique (Ipsos). Les éléments { str, x, y } reproduisent
// la mise en page réelle de la page « Hypothèse : E. Philippe, D.Lisnard » (noms à gauche, chiffres à droite, même ligne). USAGE : node tests/resultats-graphiques.test.mjs
import assert from "assert";
import { extraireResultatsGraphiques } from "../scripts/resultats-notice.js";

const CANDIDATS = ["Marine Le Pen", "Jean-Luc Mélenchon", "David Lisnard", "Édouard Philippe", "Raphaël Glucksmann", "Éric Zemmour", "Marine Tondelier", "Fabien Roussel"];
const LIGNES = [["Marine Le Pen", "30"], ["Jean - Luc Mélenchon", "17,5"], ["David Lisnard", "15,5"], ["Raphaël Glucksmann", "12"], ["Édouard Philippe", "9,5"], ["Éric Zemmour", "5"], ["Marine Tondelier", "5"], ["Fabien Roussel", "5,5"]];

function page({ intitule = "E. Philippe, D.Lisnard", tour = "1er", lignes = LIGNES, extra = [] } = {}) {
  const it = [{ str: "Intentions de vote", x: 35, y: 491 }, { str: "-", x: 227, y: 491 }, { str: `${tour} tour de l’élection présidentielle 2027`, x: 242, y: 491 },
    { str: `Hypothèse : ${intitule}`, x: 35, y: 465 }, { str: "Question : Si le 1er tour avait lieu", x: 35, y: 430 }, { str: "0,9 point", x: 649, y: 349 }];
  lignes.forEach(([nom, v], k) => {
    const y = 349 - k * 27;
    const [a, ...b] = nom.split(" - ");
    if (b.length) { it.push({ str: a, x: 188, y }, { str: "-", x: 220, y }, { str: b.join(" - "), x: 226, y }); } else it.push({ str: nom, x: 230, y });
    it.push({ str: v, x: 350 + k * 10, y: y - 1 });
  });
  return [...it, ...extra];
}
const lire = (pages) => { const j = []; return { r: extraireResultatsGraphiques(pages, { candidats: CANDIDATS, journal: (m) => j.push(m) }), j }; };

// Lecture correcte : chaque chiffre est associé au nom de SA ligne
{
  const { r, j } = lire([page()]);
  assert.ok(r, j.join(" | "));
  assert.strictEqual(r.hypotheses1T.length, 1);
  assert.strictEqual(r.hypotheses1T[0].label, "Édouard Philippe et David Lisnard");
  assert.strictEqual(r.hypotheses1T[0].scores["Marine Le Pen"], 30);
  assert.strictEqual(r.hypotheses1T[0].scores["Jean-Luc Mélenchon"], 17.5);
  assert.strictEqual(r.hypotheses1T[0].scores["Fabien Roussel"], 5.5);
}
// Somme hors 98-102 : refus
{ const { r } = lire([page({ lignes: LIGNES.map(([n, v], k) => [n, k === 0 ? "40" : v]) })]); assert.strictEqual(r, null); }
// Candidat inconnu dans l'intitulé : refus
{ const { r } = lire([page({ intitule: "X. Inconnu, D.Lisnard" })]); assert.strictEqual(r, null); }
// Ligne sans chiffre : refus
{ const p = page(); const k = p.findIndex((x) => x.str === "17,5"); p.splice(k, 1); assert.strictEqual(lire([p]).r, null); }
// Deux chiffres sur une ligne (tableau croisé) : page ignorée, donc plus aucune hypothèse lue
{ const p = page({ extra: [{ str: "18", x: 500, y: 349 }] }); assert.strictEqual(lire([p]).r, null); }
// Hypothèse annoncée mais jamais lue (seule une page de tableau croisé existe pour elle) : refus de tout
{
  const croise = page({ intitule: "G.Attal , D.Lisnard", extra: [{ str: "18", x: 500, y: 349 }] });
  const { r, j } = lire([page(), croise]);
  assert.strictEqual(r, null); assert.ok(/non lue/.test(j.join(" ")), j.join(" | "));
}
// Hypothèse lue deux fois : refus
assert.strictEqual(lire([page(), page()]).r, null);
console.log("ok resultats-graphiques");
