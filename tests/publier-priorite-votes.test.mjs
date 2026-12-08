// Les contenus sur un vote du Parlement sortent avant l'actualité de presse arrivée plus tôt. USAGE : node tests/publier-priorite-votes.test.mjs
import assert from "assert";
import { createRequire } from "module";
const { choisir } = createRequire(import.meta.url)("../scripts/publier-stories.cjs");

const MAINTENANT = new Date("2026-10-05T10:00:00Z"); // 12 h à Paris
const il_y_a = (h) => new Date(MAINTENANT.getTime() - h * 36e5).toISOString();
const presse = { id: "presse1", cree: il_y_a(2), type: "story", titre: "Budget : le gouvernement présente son texte", medias: ["A", "B", "C"], url_image: "http://x/p.jpg", sources: [] };
const vote = { id: "vote1", cree: il_y_a(1), type: "story", contenu: "vote-loi", pasAvant: il_y_a(0.5), expire: new Date(MAINTENANT.getTime() + 3 * 36e5).toISOString(), titre: "Le vote final par groupe : Proposition de loi", medias: [], url_image: "http://x/v.jpg", sources: [] };
const config = { maxParJour: 5, maxStoriesTotalJour: 8, espacementMin: 30 };

const r = choisir({ file: { entrees: [presse, vote] }, registre: { entrees: [] }, config, now: MAINTENANT });
assert.ok(r.entree, `une entrée devrait être choisie (${r.refus})`);
assert.strictEqual(r.entree.id, "vote1", "le vote passe avant la presse, même arrivée plus tôt");

const r2 = choisir({ file: { entrees: [presse] }, registre: { entrees: [] }, config, now: MAINTENANT });
assert.strictEqual(r2.entree?.id, "presse1", "sans vote, la presse sort normalement");
console.log("priorité des votes : OK");
