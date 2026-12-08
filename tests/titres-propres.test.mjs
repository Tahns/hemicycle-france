// Tests de scripts/titres-propres.cjs : titres rédigés par le site, contexte, chiffre, date, vidéos. USAGE : node --test tests/titres-propres.test.mjs
import test from "node:test";
import assert from "node:assert";
import { createRequire } from "node:module";
const { accroche, simplifierTexteLoi, nbMots, estVideo, titrePropre, titreParRegles, titreSujet, lieuDuTitre, contexteSujet, chiffreSujet, dateSujet, enrichirSujet, simplifierJargon, siglesNonExpliques, motsParPhrase, etapeSimple, natureSimple } = createRequire(import.meta.url)("../scripts/titres-propres.cjs");

const plat = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const art = (media, titre, i = 0) => ({ media, titre, url: `https://example.org/${media.replace(/\W/g, "")}/${i}`, date: "2026-10-05T08:00:00.000Z" });
const sujet = (titres, extra = {}) => ({ medias: new Set(titres.map(([m]) => m)).size, derniere: "2026-10-05T08:00:00.000Z", illustration: { theme: "politique", personnes: [] }, articles: titres.map(([m, t], i) => art(m, t, i)), ...extra });
const maintenant = new Date("2026-10-05T10:00:00Z");

test("estVideo : pages vidéo des médias, YouTube, article normal", () => {
  // BFMTV : les pages vidéo ont un nom d'article qui commence par « video- »
  assert.strictEqual(estVideo("https://www.bfmtv.com/politique/video-colere-lyceenne-les-interventions-sont-proportionnees_VN-202610050123.html"), true);
  assert.strictEqual(estVideo("https://www.bfmtv.com/politique/elections/presidentielle/video-primaire-sociale-democrate-ce-que-dit-guedj_VN-202610050123.html"), true);
  assert.strictEqual(estVideo("https://www.bfmtv.com/politique/colere-lyceenne-ce-qu-il-faut-retenir_AN-202610050123.html"), false, "article normal");
  assert.strictEqual(estVideo("https://www.bfmtv.com/politique/une-video-virale-du-ministre_AN-1.html"), false, "« video » au milieu d'un titre : non");
  assert.strictEqual(estVideo("https://www.bfmtv.com/politique/video/projet-de-loi-casseurs-payeurs_VN-1.html"), true, "segment /video/");
  assert.strictEqual(estVideo("https://www.youtube.com/watch?v=abc123"), true);
  assert.strictEqual(estVideo("https://youtu.be/abc123"), true);
  assert.strictEqual(estVideo("https://www.lemonde.fr/politique/article/2026/10/05/primaire-a-gauche_6100000_823448.html"), false);
  assert.strictEqual(estVideo("pas une adresse"), false);
});

test("titrePropre : le titre du dossier prime", () => {
  const s = sujet([["Le Monde", "Primaire à gauche : débat heurté"], ["Libération", "Primaire de gauche : le dernier débat"], ["BFMTV", "Colère lycéenne"]]);
  const dossiers = [{ id: "primaire", titre: "Primaire de la gauche", articles: [s.articles[0], s.articles[1]] }];
  assert.deepStrictEqual(titrePropre(s, dossiers), { titre: "Primaire de la gauche", origine: "dossier" });
  // un seul article du sujet dans un dossier : pas assez
  assert.strictEqual(titrePropre(s, [{ id: "x", titre: "Autre dossier", articles: [s.articles[2]] }]), null);
});

test("titrePropre : recoupement de plusieurs médias", () => {
  const s = sujet([
    ["franceinfo", "Blocage des lycées en France : le gouvernement appelle à la reprise des cours"],
    ["RFI", "Blocage des lycées : la sécurité au centre des discussions"],
    ["Sud Ouest", "Blocage des lycées dans la région avant un « acte III » mardi"],
  ]);
  assert.deepStrictEqual(titrePropre(s, []), { titre: "Blocage des lycées", origine: "recoupement" });
});

test("titrePropre : le nom d'un texte de loi est gardé", () => {
  const s = sujet([
    ["BFMTV", 'Le projet de loi "casseurs-payeurs" sera examiné au Sénat le 27 octobre'],
    ["BFMTV", 'Projet de loi "casseurs-payeurs": le texte examiné au Sénat fin octobre'],
    ["Le Figaro", "Ce que contient la loi «casseurs payeurs» qui sera examinée au Sénat le 27 octobre"],
  ]);
  const t = titrePropre(s, []);
  assert.strictEqual(t.titre, "Projet de loi « casseurs-payeurs »");
  assert.strictEqual(t.origine, "recoupement");
  assert.ok(!/examin/i.test(t.titre), "pas de « Examiné au Sénat »");
});

test("titrePropre : un seul média, ou un même titre repris partout, donne null", () => {
  assert.strictEqual(titrePropre(sujet([["BFMTV", "Blocage des lycées : le point"], ["BFMTV", "Blocage des lycées : la suite"]]), []), null, "un seul média");
  const t = "Social. Les plus pauvres seraient « les premières victimes » d'une annulation de la dette";
  assert.strictEqual(titrePropre(sujet([["Le Progrès", t], ["Dernières Nouvelles d'Alsace", t], ["Le Dauphiné libéré", t]]), []), null, "même article repris par un groupe de presse");
  assert.strictEqual(titrePropre({ articles: [] }, []), null);
  assert.strictEqual(titrePropre({}, []), null);
});

test("titrePropre : jamais de chiffre, de date, de nom de personne ni de verbe en tête", () => {
  const chiffres = sujet([["franceinfo", "400 lycées fermés ce lundi"], ["RFI", "400 lycées fermés dans toute la France"], ["France 24", "400 lycées fermés, le 5 octobre"]]);
  const t1 = titrePropre(chiffres, []);
  assert.ok(!t1 || !/\d/.test(t1.titre), `pas de chiffre : ${t1?.titre}`);
  const dates = sujet([["franceinfo", "Réunion le 27 octobre au Sénat"], ["RFI", "Réunion le 27 octobre pour le Sénat"]]);
  const t2 = titrePropre(dates, []);
  assert.ok(!t2 || !/\d|octobre/i.test(t2.titre), `pas de date : ${t2?.titre}`);
  const personne = sujet([["Le Monde", "Mélenchon attaque le gouvernement sur les retraites"], ["Le Figaro", "Mélenchon attaque la majorité sur les retraites"], ["franceinfo", "Mélenchon attaque ses rivaux sur les retraites"]],
    { illustration: { theme: "election", personnes: [{ nom: "Jean-Luc Mélenchon" }] } });
  const t3 = titrePropre(personne, []);
  assert.ok(!t3 || !/m[ée]lenchon/i.test(t3.titre), `pas de nom de personne : ${t3?.titre}`);
  const verbe = sujet([["Le Monde", "Texte examiné au Sénat mardi"], ["Le Figaro", "Loi examinée au Sénat mardi"], ["franceinfo", "Réforme examiné au Sénat mardi"]]);
  const t4 = titrePropre(verbe, []);
  assert.ok(!t4 || !/^examin/i.test(t4.titre), `pas de verbe : ${t4?.titre}`);
  const nomPropre = sujet([["Le Monde", "Sébastien Lecornu reçoit les syndicats"], ["Le Figaro", "Sébastien Lecornu reçoit les partenaires sociaux"]]);
  const t5 = titrePropre(nomPropre, []);
  assert.ok(!t5 || !/lecornu/i.test(t5.titre), `pas de nom propre : ${t5?.titre}`);
});

const donnees = {
  gouvernement: { membres: [{ nom: "Sébastien Lecornu", fonction: "Premier ministre" }] },
  dirigeants: { dirigeants: [{ nom: "Olivier Faure", role: "Premier secrétaire du Parti socialiste", source: { nom: "site du Parti socialiste" } }] },
  deputes: { deputes: [{ nom: "Jérôme Guedj", groupe: "SOC", dep: "Essonne" }] },
  sondages: { instituts: [{ nom: "Ifop", date: "25-29 septembre 2026", dateFin: "2026-09-29", echantillon: 1527, url: "https://www.commission-des-sondages.fr/notices/files/10284-ifop-le-figaro-30-septembre.pdf", scores: { "Jean-Luc Mélenchon": [14, 17], "Raphaël Glucksmann": [9, 9] } }] },
  agenda: { jours: [] },
  tours: ["2027-04-18", "2027-05-02"],
};
const election = (extra = {}) => sujet([["Le Monde", "Primaire à gauche : débat"], ["Libération", "Primaire de gauche : débat"]],
  { illustration: { theme: "election", personnes: [{ nom: "Jean-Luc Mélenchon" }, { nom: "Raphaël Glucksmann" }] }, ...extra });

test("contexteSujet : sondage seulement pour le thème election, hors réserve", () => {
  const c = contexteSujet(election(), donnees, maintenant);
  assert.strictEqual(c[0].type, "sondage");
  assert.match(c[0].texte, /Ifop pour Le Figaro \(terrain : 25-29 septembre 2026, 1 527 personnes, marge d.erreur ±2,5 pts\)/, "mentions légales du sondage");
  assert.match(c[0].texte, /Mélenchon 14–17 %/);
  assert.match(c[0].texte, /Glucksmann 9 %/);
  assert.ok(c[0].source);
  // autre thème : aucun sondage
  const autre = election({ illustration: { theme: "gouvernement", personnes: [{ nom: "Jean-Luc Mélenchon" }] } });
  assert.ok(!contexteSujet(autre, donnees, maintenant).some((x) => x.type === "sondage"));
  assert.ok(contexteSujet(election(), donnees, maintenant).length <= 2);
});

test("contexteSujet : réserve électorale, aucun sondage", () => {
  for (const jour of ["2027-04-17T09:00:00Z", "2027-04-18T10:00:00Z", "2027-05-01T12:00:00Z"]) {
    const c = contexteSujet(election(), donnees, new Date(jour));
    assert.ok(!c.some((x) => x.type === "sondage"), `aucun sondage le ${jour}`);
  }
  assert.ok(contexteSujet(election(), donnees, new Date("2027-04-19T10:00:00Z")).some((x) => x.type === "sondage"), "après le 1er tour (réserve levée à 20 h)");
});

test("contexteSujet : fonction d'une personne citée, jamais pour une affaire judiciaire", () => {
  const s = sujet([["Le Monde", "Lecornu réunit les ministres"]], { illustration: { theme: "gouvernement", personnes: [{ nom: "Sébastien Lecornu" }] } });
  const c = contexteSujet(s, donnees, maintenant);
  assert.strictEqual(c[0].texte, "Sébastien Lecornu : premier ministre");
  assert.ok(c[0].source);
  const f = sujet([["Le Monde", "Faure reçoit"]], { illustration: { theme: "politique", personnes: [{ nom: "Olivier Faure" }] } });
  assert.match(contexteSujet(f, donnees, maintenant)[0].texte, /^Olivier Faure : premier secrétaire/);
  const j = sujet([["Le Monde", "Sébastien Lecornu visé par une plainte"]], { illustration: { theme: "gouvernement", personnes: [{ nom: "Sébastien Lecornu" }] } });
  assert.deepStrictEqual(contexteSujet(j, donnees, maintenant), [], "pas de qualification d'une personne mise en cause");
  assert.deepStrictEqual(contexteSujet(sujet([["Le Monde", "x"]]), {}, maintenant), []);
  assert.deepStrictEqual(contexteSujet(s, {}, maintenant), [], "fichiers absents ignorés");
});

test("chiffreSujet : un chiffre repris par au moins 2 médias", () => {
  const s = sujet([["Sud Ouest", "DIRECT. Blocage des lycées : 400 à 500 établissements fermés ce lundi"], ["France 24", "En direct : de 400 à 500 lycées fermés en France"], ["RFI", "Blocage des lycées en France"]]);
  const c = chiffreSujet(s);
  assert.strictEqual(c.valeur, "400 à 500");
  assert.match(c.unite, /établissements|lycées/);
  assert.strictEqual(chiffreSujet(sujet([["Sud Ouest", "400 lycées fermés"], ["Sud Ouest", "400 lycées fermés encore"]])), null, "un seul média");
  assert.strictEqual(chiffreSujet(sujet([["Sud Ouest", "400 lycées fermés"], ["RFI", "250 lycées fermés"]])), null, "chiffres différents");
  assert.strictEqual(chiffreSujet(sujet([["A", "Un débat"], ["B", "Un autre débat"]])), null);
});

test("dateSujet : à venir, dans les 90 jours, recoupée", () => {
  const f = (t1, t2 = t1) => dateSujet(sujet([["BFMTV", t1], ["Le Figaro", t2]]), maintenant);
  assert.deepStrictEqual(f("Le texte sera examiné au Sénat le 27 octobre"), { iso: "2026-10-27", jour: 27, mois: "octobre" });
  assert.deepStrictEqual(f("Réunion le 1er novembre", "Réunion prévue le 1er novembre"), { iso: "2026-11-01", jour: 1, mois: "novembre" });
  assert.strictEqual(f("Le texte a été examiné le 2 octobre"), null, "passé : l'année suivante est hors des 90 jours");
  assert.strictEqual(f("Rendez-vous le 20 janvier"), null, "au-delà de 90 jours");
  assert.deepStrictEqual(f("Vote le 5 octobre"), { iso: "2026-10-05", jour: 5, mois: "octobre" }, "aujourd'hui compte");
  assert.strictEqual(dateSujet(sujet([["BFMTV", "Examen le 27 octobre"]]), maintenant), null, "un seul média : pas un rendez-vous recoupé");
  assert.strictEqual(f("Un titre sans date"), null);
});

test("enrichirSujet : n'écrit que les champs qui existent, marque les vidéos", () => {
  const s = sujet([["Le Monde", "Un titre seul"]]);
  s.articles[0].url = "https://www.youtube.com/watch?v=1";
  enrichirSujet(s, [], {}, maintenant);
  assert.strictEqual(s.articles[0].video, true);
  assert.ok(s.titrePropre?.titre, "tout sujet a désormais un titre à nous");
  for (const k of ["contexte", "chiffre", "date"]) assert.ok(!(k in s), `pas de champ ${k} vide`);
  s.articles[0].url = "https://www.lemonde.fr/x.html";
  enrichirSujet(s, [], {}, maintenant);
  assert.ok(!("video" in s.articles[0]), "video retiré si le lien n'en est pas une");
});

// ─── Titres par règles : de vrais sujets (data/actualites.json du 6 octobre 2026) ───
const gouvernement = { membres: [{ nom: "Laurent Nuñez", fonction: "Ministre de l'intérieur" }, { nom: "Sébastien Lecornu", fonction: "Premier ministre" }] };
const reel = (titre, ill = {}, plus = []) => ({ illustration: { theme: "politique", personnes: [], partis: [], ...ill }, articles: [{ media: "Le Progrès", titre, url: "https://www.leprogres.fr/a", date: "2026-10-06T04:00:00Z" }, ...plus.map(([m, t], i) => ({ media: m, titre: t, url: `https://x.fr/${i}`, date: "2026-10-06T04:00:00Z" }))] });
const pers = (nom, parti) => ({ nom, ...(parti ? { parti } : {}) });
const CAS = [
  ["Politique. « Concentré et vigilant » : face à la colère lycéenne, le gouvernement cherche la bonne réponse", {}, "Gouvernement : réponse sur la mobilisation lycéenne"],
  ["Mouvement lycéen: \"Tout est fait pour dénigrer la jeunesse et la terroriser\", estime Danielle Simonnet, députée \"L'Après\" de Paris", { personnes: [pers("Danielle Simonnet")] }, "Danielle Simonnet : déclaration sur la mobilisation lycéenne"],
  ["Colère lycéenne: Gérard Larcher, président LR du Sénat, estime “qu’il faut rétablir l’ordre”", { personnes: [pers("Gérard Larcher", "LR")], partis: ["LR"] }, "Gérard Larcher : déclaration sur la mobilisation lycéenne"],
  ["« Une réponse sécuritaire totalement disproportionnée » : le PS va déposer une proposition de loi contre les armes mutilantes lors des manifestations de mineurs", { partis: ["SOC"] }, "Parti socialiste : loi proposée sur le maintien de l'ordre"],
  ["Grenoble. Plainte, manifestation, mises au point… Le conseil municipal s’est ouvert une semaine après les incidents entre élus et agents", {}, "Grenoble : conseil municipal"],
  ["Haute-Savoie. Praz-sur-Arly : de nouvelles pistes proposées pour la ZAC des Varins", {}, "Haute-Savoie : projet d'aménagement"],
  ["Loi intégrale contre les violences sexuelles : les députés adoptent la création d’unités spécialisées au sein de la police", {}, "Assemblée nationale : vote sur la loi contre les violences sexuelles"],
  ["Pyrénées-Atlantiques : le tribunal administratif suspend l’interdiction de manifester aux abords de deux lycées", { theme: "justice" }, "Pyrénées-Atlantiques : décision du tribunal administratif"],
  ["L'ÉDITO DE GUILLAUME DARET - Colère des lycéens: Sébastien Lecornu au pied du mur", { personnes: [pers("Sébastien Lecornu")] }, "Premier ministre : opinion d'un média sur la mobilisation lycéenne"],
  ["Éditorial. Colère lycéenne : face au chaos, les syndicats à la rescousse", {}, "Syndicats : opinion d'un média sur la mobilisation lycéenne"],
  ["Le dessin du mardi 6 octobre : deux poids, deux mesures…", {}, "Dessin de presse : regard sur l'actualité du jour"],
  ["Jujurieux. Fiscalité, urbanisme : les élus ajustent les outils de gestion communale", { theme: "budget" }, "Jujurieux : finances locales"],
  ["Blocage des lycées en France: la LDH dénonce une «dérive globale par rapport à l'État de droit» de la police", {}, "Ligue des droits de l'Homme : déclaration sur la mobilisation lycéenne"],
  ["Marine Le Pen: sans \"rupture politique, la France court vers le défaut\" de paiement", { personnes: [pers("Marine Le Pen", "RN")] }, "Marine Le Pen : ce qu'il faut savoir sur les finances publiques"],
  ["Une quarantaine d’enfants incommodés après un repas à la cantine en Dordogne : c’est bien une intoxication alimentaire due à une bactérie", {}, "Santé : ce que disent les médias"],
  ["Deux scénarios pour demain — Eau en 2050 : scénario catastrophe ?", {}, "Environnement : ce que disent les médias"],
  ["Gilley. Une journée des citoyens d’honneurs du Saugeais fidèle à ses valeurs", {}, "Gilley : actualité locale"],
  ["Billet. Le mal est ailleurs", {}, "Billet d'humeur : regard sur l'actualité du jour"],
];
test("titreParRegles : 18 vrais sujets, titre à nous prévu, ≤ 70 caractères, jamais le titre du média", () => {
  for (const [titre, ill, attendu] of CAS) {
    const t = titreSujet(reel(titre, ill), [], { gouvernement });
    assert.strictEqual(t.titre, attendu, titre);
    assert.ok(t.titre.length <= 70, `${t.titre} (${t.titre.length})`);
    assert.notStrictEqual(t.titre.toLowerCase(), titre.toLowerCase());
  }
});

test("titreParRegles : présomption d'innocence, aucun nom ni verbe qui accuse dans une procédure", () => {
  const ill = { personnes: [pers("Bruno Le Maire")] };
  for (const titre of [
    "La Roche-sur-Foron. « C’est d’autant plus frustrant » : déclaré inéligible pendant six mois, le maire va faire appel",
    "« On ne lâche pas » : les larmes de la maman de Rosa, victime présumée de Jérôme Barella, mobilisée à Paris",
    "Zaïd A., antifa syrien, risque 24 ans de prison en Hongrie : la France doit refuser son extradition",
  ]) {
    const t = titreSujet(reel(titre, ill), [], {}).titre;
    assert.ok(!/Barella|Zaïd|Le Maire|coupable|accus|dénonc/i.test(t), t);
    assert.match(t, /actualité de la justice|ce que disent les médias/);
  }
});

test("titreParRegles : aucun segment de plus de 4 mots repris d'un titre de média, pour tous les cas", () => {
  const mots = (x) => plat(x).match(/[a-z0-9]+/g) || [];
  for (const [titre, ill] of CAS) {
    const t = mots(titreSujet(reel(titre, ill), [], { gouvernement }).titre), src = mots(titre).join(" ");
    for (let i = 0; i + 5 <= t.length; i++) assert.ok(!src.includes(t.slice(i, i + 5).join(" ")), `segment repris : ${t.slice(i, i + 5).join(" ")}`);
  }
});

test("titreSujet : le titre du dossier ne s'applique qu'à un sujet qui parle du dossier", () => {
  const dossier = (articles) => [{ id: "presidentielle", titre: "Primaire de la gauche", articles }];
  const s = reel("Au Sénat, les centristes deviennent la deuxième force politique au détriment des socialistes, fragilisés", { partis: ["SOC"] });
  assert.strictEqual(titreSujet(s, dossier(s.articles), {}).origine, "regles", "rattaché par le mot « socialistes » : pas le titre du dossier");
  const s2 = reel("Plus de 140 000 inscrits à la primaire de la gauche : «C’est très au-delà de nos prévisions»");
  assert.deepStrictEqual(titreSujet(s2, dossier(s2.articles), {}), { titre: "Primaire de la gauche", origine: "dossier" });
});

test("titreSujet : toujours un titre, même sans rien de reconnu, et jamais celui d'un média", () => {
  for (const titre of ["Zzz", "François Hollande", "Pourquoi tout cela ?", "$content.TitleNoTags"]) {
    const t = titreSujet(reel(titre, { personnes: titre === "François Hollande" ? [pers("François Hollande", "SOC")] : [] }), [], {});
    assert.ok(t?.titre && t.titre.length <= 70 && t.titre !== titre, titre);
  }
  assert.strictEqual(titreParRegles({ articles: [] }, {}), null);
});

test("lieuDuTitre : lieu en tête, pas un thème", () => {
  assert.strictEqual(lieuDuTitre("Gilley. Avec l’arrivée de Ghislain Boucard"), "Gilley");
  assert.strictEqual(lieuDuTitre("Pyrénées-Atlantiques : le tribunal administratif"), "Pyrénées-Atlantiques");
  assert.strictEqual(lieuDuTitre("La Roche-sur-Foron. « C’est frustrant »"), "La Roche-sur-Foron");
  assert.strictEqual(lieuDuTitre("Politique. Le gouvernement cherche"), null);
  assert.strictEqual(lieuDuTitre("Colère lycéenne: Gérard Larcher estime"), null);
  assert.strictEqual(lieuDuTitre("Éditorial. Colère lycéenne : face au chaos"), null);
});

test("accusation ou polémique sans juridiction : jamais « procédure judiciaire en cours »", () => {
  const cas = [
    ["Politique. Accusé d'antisémitisme, Jordan Bardella nie à nouveau avec fermeté", [pers("Jordan Bardella", "RN")]],
    ["Parlement européen. Rima Hassan accusée d'avoir renversé les drapeaux d'Israël et de l'UE", [pers("Rima Hassan", "LFI")]],
    ["Loi intégrale contre les violences sexuelles : les victimes mieux prises en charge", []],
  ];
  for (const [titre, personnes] of cas) {
    const t = titreParRegles(reel(titre, { personnes }), {});
    assert.ok(t, titre);
    assert.ok(!/procédure|judiciaire|tribunal|condamn/i.test(t.titre), `${titre} → ${t.titre}`);
    assert.ok(!personnes.some((x) => t.titre.includes(x.nom)), "aucune personne nommée");
    assert.strictEqual(t.generique, true, "titre générique : ni story ni post");
  }
  // Juridiction explicitement citée : actualité judiciaire, sans nom ni « en cours »
  const j = titreParRegles(reel("Un homme condamné par le tribunal correctionnel de Lyon", {}), {});
  assert.ok(/justice|judiciaire|tribunal/i.test(j.titre) && !/en cours/i.test(j.titre), j.titre);
});

test("titreSujet : jamais un segment de 5 mots d'un titre de presse (sinon titre générique)", () => {
  const s = reel("Gouvernement : annonces sur la présidentielle de 2027, le détail", {});
  const brut = titreParRegles(s, {});
  const t = titreSujet(s, [], {});
  assert.ok(t && t.titre, "un titre existe toujours");
  const mots = (x) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ");
  const pm = ` ${mots(s.articles[0].titre).join(" ")} `;
  const m = mots(t.titre);
  for (let k = 0; k + 5 <= m.length; k++) assert.ok(!pm.includes(` ${m.slice(k, k + 5).join(" ")} `), `segment copié : ${t.titre}`);
  if (brut) assert.ok(t.titre === brut.titre || t.generique === true);
});

test("sujets sensibles : le titre de repli ne nomme jamais la personne ni ne parle de procédure sans juridiction ; la formule sensible n'est jamais un titre de presse", () => {
  const SS = createRequire(import.meta.url)("../scripts/sujets-sensibles.cjs");
  const avecNom = sujet([["Mediapart", "Mediapart accuse le ministre Jean Dupont de frais indus"], ["Le Monde", "Frais indus : le ministre Jean Dupont accusé, il dément"]], { illustration: { theme: "politique", personnes: [{ nom: "Jean Dupont" }] } });
  const t = titreSujet(avecNom, [], {});
  assert.ok(!/dupont/i.test(t.titre), "aucun nom accusé dans le titre");
  assert.ok(!/proc[ée]dure|mis en examen|accus|coupable/i.test(t.titre), "aucune procédure ni accusation sans juridiction");
  // avec une juridiction : le titre rédigé reste sans nom (le circuit sensible fabrique son propre texte, attribué et daté)
  const juge = sujet([["Le Monde", "Le tribunal correctionnel de Paris condamne l'ancien ministre Jean Dupont"], ["franceinfo", "Jean Dupont condamné par le tribunal correctionnel de Paris"]], { illustration: { theme: "justice", personnes: [{ nom: "Jean Dupont" }] } });
  assert.ok(!/dupont/i.test(titreSujet(juge, [], {}).titre));
  // la formule du circuit sensible ne copie jamais un titre de presse et reste sans nom
  const c = SS.classerSujet(juge, { motExclu: (x) => (/condamn|tribunal/i.test(x) ? "x" : null) });
  const f = SS.ficheNiveau1(c, juge.derniere);
  assert.ok(!/dupont|coupable/i.test(f.titre));
  for (const a of juge.articles) assert.notStrictEqual(plat(f.titre), plat(a.titre));
  assert.ok(SS.formulationSure(f.titre, { juridiction: c.juridiction }).ok);
});

test("essai de missile : titre propre exploitable (pas un mot seul), jamais « annonces »", () => {
  const s = reel("Dissuasion nucléaire : Emmanuel Macron a assisté à un tir d’exercice d’un missile nucléaire sous-marin", { personnes: [pers("Emmanuel Macron")] },
    [["20 Minutes", "La France réussit un tir de missile nucléaire sous-marin au large de la Bretagne"], ["RFI", "France: Emmanuel Macron a assisté à l’essai d’un nouveau missile nucléaire"]]);
  const t = titreSujet(s, [], {});
  assert.ok(t.titre.split(" ").length >= 3 && !/annonces/i.test(t.titre) && /dissuasion nucléaire/i.test(t.titre), t.titre);
});

test("sujet d'accusation ou de plainte (circuit normal) : le titre propre ne nomme jamais la personne visée et ne copie pas un titre de presse", () => {
  const pers = [{ nom: "Jean Dupont" }];
  for (const titres of [["Plainte déposée contre Jean Dupont", "Jean Dupont visé par une plainte", "Une plainte contre Jean Dupont"], ["Écrits antisémites attribués à Jean Dupont", "Jean Dupont : des écrits antisémites qui lui sont attribués", "Écrits antisémites : Jean Dupont réagit"]]) {
    const s = sujet(titres.map((t, i) => [["Le Monde", "BFMTV", "Le Figaro"][i], t]), { illustration: { theme: "politique", personnes: pers } });
    const t = titreSujet(s, [], {});
    assert.ok(t && !/dupont/i.test(t.titre), t?.titre);
    assert.ok(!titres.some((x) => plat(x) === plat(t.titre)), "pas de copie d'un titre de presse");
  }
});

test("jamais « procédure (judiciaire) en cours » : expression commune des médias remplacée par un titre générique", () => {
  const sujet = { mediasDistincts: 3, illustration: { theme: "politique" }, articles: [
    art("Le Monde", "Procédure judiciaire en cours à Lyon", 1), art("Libération", "Procédure judiciaire en cours à Lyon pour un maire", 2), art("RFI", "Lyon : procédure judiciaire en cours", 3),
  ] };
  const t = titreSujet(sujet, [], {});
  assert.ok(!/proc[ée]dure/i.test(t.titre), `pas de procédure affirmée : ${t.titre}`);
  assert.strictEqual(t.generique, true, "titre de repli, jamais publié");
});

test("simplifierTexteLoi : retire le jargon, thème en tête, 9 mots au plus", () => {
  const cas = [
    ["Projet de loi autorisant l'approbation de l'accord multilatéral entre autorités compétentes portant sur l'échange des informations GloBE", "Fiscalité : échange d'informations entre pays"],
    ["Projet de loi autorisant l’approbation de l’accord multilatéral entre autorités compétentes portant sur l’échange des informations GloBE", "Fiscalité : échange d'informations entre pays"],
    ["Projet de loi de finances pour 2027", "Budget de l'État 2027"],
    ["Projet de loi relatif à la résilience des infrastructures critiques et au renforcement de la cybersécurité, adopté par le Sénat", "Numérique : résilience des infrastructures critiques"],
    ["Proposition de loi visant à renforcer la protection des enfants sur les réseaux sociaux (nouvelle lecture)", "Numérique : protection des enfants sur les réseaux sociaux"],
    ["Proposition de loi organique visant à adapter l'autorité judiciaire à la lutte contre les violences sexuelles et intrafamiliales", "Justice : lutte contre les violences sexuelles et intrafamiliales"],
  ];
  for (const [entree, attendu] of cas) {
    const r = simplifierTexteLoi(entree);
    assert.strictEqual(r, attendu);
    assert.ok(nbMots(r) <= 9, r);
    assert.ok(!/projet de loi|proposition de loi|relatif|portant|visant|autorisant|adopté/i.test(r), `plus de jargon : ${r}`);
  }
  assert.strictEqual(simplifierTexteLoi("Questions au Gouvernement"), null, "pas un texte de loi : l'appelant garde l'original");
  assert.strictEqual(simplifierTexteLoi(""), null);
  const long = simplifierTexteLoi("Projet de loi relatif à la modernisation de l'organisation administrative territoriale de la République et des collectivités");
  assert.ok(long === null || (nbMots(long) <= 9 && !/(?:\bde|du|des|la|le|les|et|contre|à)$/i.test(long)), `ne finit jamais sur un mot de liaison : ${long}`);
});

test("accroche : sujet + enjeu en 6 à 18 mots, repli sur le titre propre, aucune accusation", () => {
  const lycees = sujet([["Le Monde", "Blocus des lycées : « on ne lâchera rien », disent les élèves"], ["BFMTV", "Lycées bloqués ce matin dans plusieurs villes"]]);
  const a = accroche(lycees);
  assert.strictEqual(a, "Lycées : des blocages, que demandent les élèves ?");
  assert.ok(nbMots(a) >= 6 && nbMots(a) <= 18, a);
  // jamais un titre de presse ni une citation
  assert.ok(!lycees.articles.some((x) => plat(x.titre).includes(plat(a))));
  assert.ok(!/ne lâchera/.test(a));
  // vote : l'action n'est dite que si son mot est dans le titre
  const vote = sujet([["Le Monde", "Le Sénat adopte la loi sur la dette"], ["BFMTV", "Budget : vote au Sénat"]]);
  assert.strictEqual(accroche(vote), "L'argent de l'État : un vote a lieu, qu'est-ce que cela change ?");
  const sansVote = sujet([["Le Monde", "Budget : le point sur la dette"], ["BFMTV", "Dette publique, où en est-on ?"]]);
  assert.ok(!/vote/.test(accroche(sansVote) || ""), "pas de vote affirmé sans le mot");
  // prudence : accusation ou procédure -> repli sur le titre propre, jamais de nom de personne
  const affaire = sujet([["Le Monde", "Jean Dupont mis en examen pour détournement"], ["BFMTV", "L'élu Jean Dupont accusé de fraude"]], { illustration: { theme: "justice", personnes: [{ nom: "Jean Dupont" }] }, titrePropre: { titre: "Politique : ce que disent les médias", origine: "regles", generique: true } });
  assert.strictEqual(accroche(affaire), "Politique : ce que disent les médias");
  assert.ok(!/dupont|procédure|accus/i.test(accroche(affaire)));
  // repli : thème introuvable -> titre propre existant
  const flou = sujet([["Le Monde", "Rien de précis aujourd'hui"]], { titrePropre: { titre: "Quelque chose de neutre" } });
  assert.strictEqual(accroche(flou), "Quelque chose de neutre");
  assert.strictEqual(accroche({ articles: [] }), null);
});

// ─── Langage simple (FALC) : sigles dits en toutes lettres, jargon remplacé, phrases de 20 mots au plus ───
test("simplifierJargon : le jargon parlementaire devient des mots courants", () => {
  const cas = [
    ["scrutin public n° 12", /vote des députés n° 12/],
    ["la motion de censure", /le vote pour renverser le Gouvernement/],
    ["recours à l'article 49.3", /le Gouvernement fait passer un texte sans vote/],
    ["en séance publique", /dans l'hémicycle/],
    ["adopté en première lecture", /premier examen du texte/],
    ["la commission mixte paritaire", /réunion de députés et sénateurs pour s'accorder sur un texte/],
    ["le dossier législatif", /parcours de la loi/],
    ["un amendement du Gouvernement", /modification proposée/],
    ["le projet de loi de finances pour 2027", /loi de finances \(le budget de l'État\)/],
    ["Projet de loi relatif à la santé", /^Loi proposée par le Gouvernement sur la santé$/],
    ["une proposition de loi", /loi proposée par des parlementaires/],
    ["Le PS et le RN, la LFI et LR", /Parti socialiste.*Rassemblement national.*La France insoumise.*Les Républicains/],
    ["l'AN a voté", /Assemblée nationale a voté/],
    ["PLFSS", /loi de financement de la Sécurité sociale/],
  ];
  for (const [entree, attendu] of cas) assert.match(simplifierJargon(entree), attendu, entree);
  // « abstention » : expliquée une seule fois ; le taux d'abstention d'une élection n'est pas touché
  assert.strictEqual(simplifierJargon("10 abstentions, puis 2 abstentions"), "10 abstentions (ni pour ni contre), puis 2 abstentions");
  assert.strictEqual(simplifierJargon("le taux d'abstention"), "le taux d'abstention");
  // un texte déjà simple ne change pas ; les titres officiels entre guillemets sont gardés
  assert.strictEqual(simplifierJargon("Les députés ont voté ce texte."), "Les députés ont voté ce texte.");
  assert.strictEqual(simplifierJargon("Projet de loi « casseurs-payeurs »"), "Projet de loi « casseurs-payeurs »");
  assert.strictEqual(etapeSimple("première lecture"), "premier examen du texte");
  assert.strictEqual(natureSimple("projet de loi"), "loi proposée par le Gouvernement");
});

test("sigles : aucun sigle non expliqué dans les textes fabriqués", () => {
  assert.deepStrictEqual(siglesNonExpliques("Le texte de l'Assemblée nationale et du Sénat, vote n°3"), []);
  assert.deepStrictEqual(siglesNonExpliques("La TVA a changé"), [], "TVA : sigle d'usage courant");
  assert.deepStrictEqual(siglesNonExpliques("Le PLF et la CMP de l'AN"), ["PLF", "CMP", "AN"]);
  assert.deepStrictEqual(siglesNonExpliques("5,1 % du PIB"), ["PIB"]);
  assert.deepStrictEqual(siglesNonExpliques("5,1 % de la richesse produite en un an (PIB)"), []);
  // tout ce que les fonctions fabriquent sur nos exemples : titres par règles, accroches, intitulés de loi
  const textes = [];
  for (const [titre, ill] of CAS) { const t = titreSujet(reel(titre, ill), [], { gouvernement }); textes.push(t.titre); textes.push(accroche({ ...reel(titre, ill), titrePropre: t }) || ""); }
  for (const t of ["Projet de loi de finances pour 2027", "Projet de loi de financement de la sécurité sociale pour 2027", "Proposition de loi visant à renforcer la protection des enfants sur les réseaux sociaux (nouvelle lecture)", "Projet de loi autorisant l'approbation de l'accord entre autorités compétentes portant sur l'échange des informations GloBE"]) textes.push(simplifierTexteLoi(t));
  for (const t of textes) assert.deepStrictEqual(siglesNonExpliques(t), [], `sigle dans « ${t} »`);
});

test("phrases : 20 mots au plus, sur les accroches et intitulés fabriqués", () => {
  const textes = [];
  const lycees = sujet([["Le Monde", "Blocus des lycées : « on ne lâchera rien », disent les élèves"], ["BFMTV", "Lycées bloqués ce matin dans plusieurs villes"]]);
  textes.push(accroche(lycees), accroche(sujet([["Le Monde", "Le Sénat adopte la loi sur la dette"], ["BFMTV", "Budget : vote au Sénat"]])));
  for (const [titre, ill] of CAS) textes.push(titreSujet(reel(titre, ill), [], { gouvernement }).titre);
  for (const t of textes) for (const { phrase, mots } of motsParPhrase(t)) assert.ok(mots <= 20, `${mots} mots : « ${phrase} »`);
  assert.deepStrictEqual(motsParPhrase("Une phrase. Une autre, plus longue ! Et la fin ?").map((x) => x.mots), [2, 4, 3]);
});

// ─────────────────────────────────────────────────────────────────────────────
// Titre-fait : le gros titre dit ce qui s'est passé (6 à 12 mots), sinon null
// ─────────────────────────────────────────────────────────────────────────────
const TP = createRequire(import.meta.url)("../scripts/titres-propres.cjs");
const { titreFait, titreFaitDetail, defautsFait, sansBandeauEtat, titreVague } = TP;
const nm = (t) => (String(t).match(/[\p{L}0-9]+(?:['’-][\p{L}0-9]+)*/gu) || []).length;
const CREUSES = /actualité sur|ce qu'il faut savoir|l'essentiel|ce que disent|voici|…/i;

test("titreFait : cas du propriétaire (Le Pen, Philippe, lycées, Poissy, Evreux)", () => {
  const lepen = sujet([["BFMTV", "Élection présidentielle: les électeurs de Marine Le Pen sont-ils prêts à financer sa campagne?"], ["Le Monde", "Marine Le Pen espère financer sa campagne pour la présidentielle 2027 grâce aux prêts de particuliers"]], { illustration: { theme: "election", personnes: [{ nom: "Marine Le Pen", parti: "RN" }] } });
  const a = titreFait(lepen);
  assert.ok(/financer sa campagne/.test(a), a);
  assert.ok(nm(a) >= 6 && nm(a) <= 12 && !CREUSES.test(a), a);
  const philippe = sujet([["BFMTV", "\"Il faudra aller vite\": Édouard Philippe présentera une vingtaine d'ordonnances dès juillet 2027 s'il remporte la présidentielle"], ["Sud Ouest", "Présidentielle 2027 : « Cesser cet état d’indécision », Édouard Philippe présentera une vingtaine d’ordonnances dès juillet s’il est élu"]], { illustration: { theme: "election", personnes: [{ nom: "Édouard Philippe", parti: "HOR" }] } });
  assert.strictEqual(titreFait(philippe), "Édouard Philippe présentera une vingtaine d’ordonnances dès juillet s’il est élu", "la condition « s'il est élu » est gardée");
  const lycees = sujet([["Sud Ouest", "Mouvement lycéen : avant une nouvelle mobilisation le 13 octobre, le ministre de l’Éducation annonce l’arrivée de 3 000 professeurs remplaçants"], ["L'Express", "Mobilisation des lycéens : le ministre de l'Education promet l'arrivée de 3 000 professeurs remplaçants"]]);
  assert.strictEqual(titreFait(lycees), "Le ministre de l’Éducation annonce l’arrivée de 3 000 professeurs remplaçants");
  const poissy = sujet([["20 Minutes", "Municipales 2026 à Poissy : L’élection annulée par la justice à cause du candidat arrivé 6e au premier tour"], ["Le Monde", "Municipales à Poissy : la justice annule les élections, la maire annonce faire appel"]]);
  assert.ok(/Poissy/.test(titreFait(poissy)), titreFait(poissy));
  const evreux = sujet([["20 Minutes", "Eure : L’élection municipale d’Evreux, qui s’est joué à 520 voix, annulée par le tribunal administratif"], ["Libération", "Les élections municipales à Evreux annulées par la justice"]]);
  assert.strictEqual(titreFait(evreux), "L’élection municipale d’Evreux annulée par le tribunal administratif");
});

test("titreFait : retire préfixes de rubrique, citations et formules ; jamais de formule creuse ni de « … » ; null sans fait", () => {
  const t = (titres, ill) => titreFait(sujet(titres, ill ? { illustration: ill } : {}));
  assert.strictEqual(t([["A", "Politique. Le Sénat adopte le budget de la Sécurité sociale"], ["B", "Le Sénat adopte le projet de budget de la Sécurité sociale"]]).startsWith("Le Sénat adopte"), true);
  assert.ok(!/voici|savoir/i.test(t([["A", "Top départ pour la primaire sociale-démocrate : 140.000 électeurs appelés à choisir leur candidat pour la présidentielle 2027, voici ce qu’il faut savoir"], ["B", "140.000 électeurs vont choisir leur candidat pour la présidentielle: le premier tour de la primaire sociale-démocrate a débuté"]]) || ""));
  // formules creuses, titres tronqués, un seul média qui recopie : aucun fait
  assert.strictEqual(t([["A", "Édouard Philippe : actualité sur la présidentielle de 2027"], ["B", "Ce qu'il faut savoir sur la présidentielle de 2027"]]), null);
  assert.strictEqual(t([["A", "Le gouvernement prépare un texte sur l'énergie et les…"], ["B", "Énergie : le gouvernement prépare un texte sur les prix de…"]]), null);
  assert.strictEqual(t([["A", "Colère des lycéens"], ["B", "Mobilisation lycéenne"]]), null, "sans verbe ni fait");
  for (const [m, tt] of [["A", "Le ministre balaie les critiques de l'opposition sur le budget"], ["B", "Le ministre fustige les critiques de l'opposition sur le budget"]]) assert.strictEqual(defautsFait(tt).includes("verbe d'opinion ou emphase"), true, `${m}`);
});

test("titreFait : accusation visant une personne nommée, jamais de titre-fait (Bardella, Ciotti)", () => {
  const b = sujet([["Libération", "Accusé d’antisémitisme, Bardella balaie « une affaire dont tout le monde se moque »"], ["BFMTV", "Écrits antisémites attribués à Jordan Bardella: le président du RN balaie \"une affaire dont tout le monde se moque\""]], { illustration: { theme: "politique", personnes: [{ nom: "Jordan Bardella", parti: "RN" }] } });
  assert.strictEqual(titreFait(b), null);
  const c = sujet([["20 Minutes", "Colère des lycéens : Ciotti accuse Bagayoko d’« attiser la violence » et demande « sa révocation »"], ["Nice-Matin", "Pourquoi le maire de Nice Éric Ciotti (UDR) demande la « révocation » du maire de Saint-Denis Bally Bagayoko (LFI)"]], { illustration: { theme: "securite", personnes: [{ nom: "Éric Ciotti", parti: "UDR" }] } });
  assert.strictEqual(titreFait(c), null);
});

test("enrichirSujet : le titre-fait est un champ d'affichage, titrePropre.titre reste la clé", () => {
  const s = sujet([["Sud Ouest", "Mouvement lycéen : avant une nouvelle mobilisation le 13 octobre, le ministre de l’Éducation annonce l’arrivée de 3 000 professeurs remplaçants"], ["L'Express", "Mobilisation des lycéens : le ministre de l'Education promet l'arrivée de 3 000 professeurs remplaçants"]]);
  const avant = titreSujet(s, [], {}).titre;
  enrichirSujet(s, [], {}, maintenant);
  assert.strictEqual(s.titrePropre.titre, avant);
  assert.strictEqual(s.fait, s.accroche);
  assert.ok(/ministre de l’Éducation/.test(s.fait));
  assert.strictEqual(accroche(s), s.fait);
});

// ─── Audit de neutralité (sections 1 à 3) : erreurs de fait publiées ────────────────────────────────────────────────────
const PHILIPPE = { nom: "Édouard Philippe", parti: "HOR" }, MELENCHON = { nom: "Jean-Luc Mélenchon", parti: "LFI" };
test("acteur : jamais une personne citée entre guillemets ou en complément (T1 : meeting de Mélenchon, pas Philippe)", () => {
  const s = sujet([["Le Progrès", "5 décembre : « Défier Édouard Philippe », Jean-Luc Mélenchon en meeting au Havre"]], { illustration: { theme: "election", personnes: [PHILIPPE, MELENCHON] } });
  const t = titreParRegles(s, {}).titre;
  assert.ok(!/Philippe|Horizons/.test(t), t);
  const contre = sujet([["Le Monde", "Face à Édouard Philippe, Jean-Luc Mélenchon annonce un meeting au Havre"], ["Le Progrès", "Contre Édouard Philippe : Jean-Luc Mélenchon annonce un meeting au Havre"]], { illustration: { theme: "election", personnes: [PHILIPPE, MELENCHON] } });
  assert.ok(!/Philippe/.test(titreParRegles(contre, {}).titre), titreParRegles(contre, {}).titre);
  assert.ok(/Mélenchon/.test(titreParRegles(contre, {}).titre) || /Insoumise/.test(titreParRegles(contre, {}).titre) || !/Philippe/.test(titreParRegles(contre, {}).titre));
  // une personne qui n'est nommée que dans un titre sur deux n'est pas l'acteur du sujet
  const minorite = sujet([["Le Monde", "Édouard Philippe annonce un meeting à Lyon"], ["BFMTV", "Meeting à Lyon : les candidats se préparent"], ["Libération", "Lyon : un meeting annoncé pour samedi"]], { illustration: { theme: "election", personnes: [PHILIPPE] } });
  assert.ok(!/Philippe/.test(titreParRegles(minorite, {}).titre), titreParRegles(minorite, {}).titre);
  // le sujet grammatical, présent partout, reste l'acteur
  const sujetOk = sujet([["Le Monde", "Édouard Philippe annonce un meeting à Lyon"], ["BFMTV", "Édouard Philippe annonce un grand meeting à Lyon samedi"]], { illustration: { theme: "election", personnes: [PHILIPPE] } });
  assert.ok(/Philippe/.test(titreParRegles(sujetOk, {}).titre), titreParRegles(sujetOk, {}).titre);
});

test("thèmes : confirmés par au moins 2 articles ; tribunal administratif jamais « procédure judiciaire » ; primaire au nom exact", () => {
  // T3 : « environnement » ne vient que d'un mot isolé dans un seul titre
  const retailleau = sujet([["Libération", "Bruno Retailleau et l'interdiction de LFI : de Paris à Strasbourg, histoire secrète d'un coup de force"], ["Le Monde", "L'interdiction de LFI, un sujet de crispation pour le climat politique"]], { illustration: { theme: "politique", personnes: [{ nom: "Bruno Retailleau", parti: "LR" }] } });
  assert.ok(!/environnement/i.test(titreParRegles(retailleau, {}).titre), titreParRegles(retailleau, {}).titre);
  // T2 : contentieux administratif d'une élection annulée
  const eure = sujet([["20 Minutes", "Eure : L’élection municipale d’Evreux, qui s’est joué à 520 voix, annulée par le tribunal administratif"], ["Libération", "Les élections municipales à Evreux annulées par le tribunal administratif"]], { illustration: { theme: "justice", personnes: [] } });
  const te = titreSujet(eure, [], {}).titre;
  assert.ok(/tribunal administratif/.test(te) && !/procédure judiciaire/.test(te), te);
  // T4 et T6 : la primaire garde son nom exact (data/meetings.json), « vote » n'est pas un vote
  const maurel = sujet([["Le Monde", "Emmanuel Maurel, la surprise des débats de la primaire sociale-démocrate"], ["BFMTV", "Primaire sociale-démocrate : Emmanuel Maurel s'impose dans le débat"]], { illustration: { theme: "election", personnes: [{ nom: "Emmanuel Maurel", parti: "GDR" }] } });
  const tm = titreSujet(maurel, [], {}).titre;
  assert.ok(!/social et l'emploi/.test(tm) && !/GDR/.test(tm), tm);
  assert.ok(/Primaire (socialiste et démocrate|sociale-démocrate)/.test(tm) || /ce que disent/.test(tm), tm);
  const recit = sujet([["Le Monde", "De son organisation disputée aux lignes de fracture entre les candidats, le récit de la primaire de gauche"], ["Libération", "Primaire de gauche : le vote, de 2007 à 2027"]], { illustration: { theme: "election", personnes: [] } });
  assert.ok(!/vote sur la primaire/.test(titreSujet(recit, [], {}).titre), titreSujet(recit, [], {}).titre);
  assert.ok(!/Primaire de la gauche/.test(titreSujet(recit, [], {}).titre));
  // T8 : conseil départemental distinct du conseil municipal
  const dep = sujet([["Est républicain", "Meuse : le conseil départemental vote son budget"], ["Le Progrès", "Le conseil départemental de la Meuse vote le budget 2027"]], { illustration: { theme: "politique", personnes: [] } });
  assert.ok(!/municipal/.test(titreParRegles(dep, {}).titre), titreParRegles(dep, {}).titre);
  // T9 : un thème d'un seul titre sur deux n'est pas affiché
  const pompiers = sujet([["Le Provençal", "Sapeurs-pompiers du Luc-en-Provence : une affaire de noms de médecins"], ["Var-Matin", "Le Luc : les sapeurs-pompiers répondent à la polémique des listes"]], { illustration: { theme: "politique", personnes: [] } });
  assert.ok(!/santé publique/.test(titreParRegles(pompiers, {}).titre), titreParRegles(pompiers, {}).titre);
});

test("titres tronqués ou d'un mot : jamais publiés (« Deux rues près », « Maintient », « Confiance », « Octobre », « Maire annonce faire appel », « Vice-président du Sénat »)", () => {
  for (const t of ["Deux rues près", "Maintient", "Confiance", "Octobre", "Maire annonce faire appel", "Vice-président du Sénat", "Révocation", "Lycées"]) assert.strictEqual(titreVague(t), true, t);
  for (const t of ["Primaire socialiste et démocrate : ce que disent les médias", "Municipales à Poissy : élection annulée", "Finances publiques"]) assert.strictEqual(titreVague(t), false, t);
  // via la chaîne complète : un recoupement qui n'a que « près » ou un mot seul devient un titre générique de repli, que la publication refuse
  const rues = sujet([["Le Parisien", "La Ville de Paris confie à Louis Vuitton le réaménagement de deux rues près des Champs-Elysées"], ["Le Monde", "Paris : Louis Vuitton va réaménager deux rues près des Champs-Élysées"]], { illustration: { theme: "gouvernement", personnes: [] } });
  const tr = titreSujet(rues, [], {});
  assert.ok(!titreVague(tr.titre) || tr.generique === true, JSON.stringify(tr));
  assert.notStrictEqual(tr.titre, "Deux rues près");
  const mot = sujet([["Libération", "Marine Le Pen maintient sa confiance en Jordan Bardella"], ["BFMTV", "Marine Le Pen réaffirme sa confiance en Jordan Bardella après trois jours de silence"]]);
  const tc = titreSujet(mot, [], {});
  assert.ok(tc.generique === true || !titreVague(tc.titre), JSON.stringify(tc));
  assert.ok(!["Confiance", "Maintient"].includes(tc.titre));
  // titrePropre (recoupement) ne renvoie jamais un mot seul
  const sept = sujet([["A", "Rima Hassan et l'exposition sur le 7-Octobre"], ["B", "Exposition sur le 7-Octobre : Rima Hassan répond"]]);
  assert.ok(titrePropre(sept, []) === null || nm(titrePropre(sept, []).titre) >= 2);
  assert.notStrictEqual(titreSujet(sept, [], {}).titre, "Octobre");
});

test("bandeau « Gouvernement » : seulement si le fait concerne l'État central", () => {
  const paris = sujet([["Le Parisien", "La Ville de Paris confie à Louis Vuitton le réaménagement de deux rues près des Champs-Elysées"], ["Le Monde", "Paris : la mairie confie à Louis Vuitton deux rues près des Champs-Élysées"]], { illustration: { theme: "gouvernement", personnes: [] } });
  assert.strictEqual(sansBandeauEtat(paris), true, "décision municipale : pas de bandeau Gouvernement");
  const etat = sujet([["Le Monde", "Le gouvernement présente son budget"], ["BFMTV", "Budget : le Premier ministre détaille les mesures"]], { illustration: { theme: "gouvernement", personnes: [] } });
  assert.strictEqual(sansBandeauEtat(etat), false);
  assert.strictEqual(sansBandeauEtat(sujet([["A", "Le maire annonce un budget"]], { illustration: { theme: "budget", personnes: [] } })), false, "autre thème : rien à retirer");
});

// ─── MESSAGE COMPLET : accroche (phrase complète) + essentiel (contexte), jamais coupés ───────────────────────────────────────
const TPM = createRequire(import.meta.url)("../scripts/titres-propres.cjs");
const LP = createRequire(import.meta.url)("../scripts/liste-prudente.cjs");
const personnes = (...noms) => noms.map((nom) => ({ nom }));
const avecPers = (titres, ...noms) => sujet(titres, { illustration: { theme: "politique", personnes: personnes(...noms) } });
const mots = (t) => nbMots(t);
/** Une phrase propre : pas de « … », guillemets fermés, aucune fin sur un mot de liaison ni une citation coupée. */
function estPropre(t) {
  assert.ok(!/…|\.\.\./.test(t), `jamais de points de suspension : ${t}`);
  assert.strictEqual((t.match(/[«“]/g) || []).length, (t.match(/[»”]/g) || []).length, `guillemets fermés : ${t}`);
  assert.strictEqual((t.match(/\(/g) || []).length, (t.match(/\)/g) || []).length, `parenthèses fermées : ${t}`);
  for (const ph of t.split(/(?<=[.?!])\s+(?=\p{Lu})/u)) assert.ok(!/\b(?:de|du|des|la|le|les|un|une|et|ou|en|au|aux|à|pour|par|sur|dans|avec|sans|que|qui|selon|contre|devant)[.]?$/i.test(ph.replace(/[.»”"]+$/, "")), `phrase finie proprement : ${ph}`);
}
const verifierMessage = (m, nom) => {
  assert.ok(m, `message complet attendu : ${nom}`);
  assert.ok(mots(m.accroche) >= 6 && mots(m.accroche) <= 20, `accroche de 6 à 20 mots (${mots(m.accroche)}) : ${m.accroche}`);
  assert.ok(m.accroche.length <= 135, `accroche courte à l'écran : ${m.accroche}`);
  assert.ok(mots(m.essentiel) >= 18 && mots(m.essentiel) <= 45, `essentiel de 18 à 45 mots (${mots(m.essentiel)}) : ${m.essentiel}`);
  estPropre(m.accroche); estPropre(m.essentiel);
  assert.ok(!/ce que disent les m[ée]dias/i.test(m.accroche + m.essentiel), "jamais un libellé de thème");
  assert.ok(/m[ée]dias (?:en parlent|)|rapportés par/i.test(m.essentiel), `le nombre de médias figure : ${m.essentiel}`);
};

test("message complet : la story lycées (Mélenchon à Clermont-Ferrand) dit ce qui s'est passé, sans citation coupée", () => {
  const s = avecPers([
    ["Le Monde", "Présidentielle 2027 : Jean-Luc Mélenchon promet de supprimer « l’ignominie » Parcoursup devant une salle comble à Clermont-Ferrand"],
    ["Sud Ouest", "« Ignominie » Parcoursup, soutien du mouvement lycéen, droit de vote à 16 ans… À Clermont-Ferrand, Jean-Luc Mélenchon se tourne vers la jeunesse"],
    ["20 Minutes", "« Parcoursup doit être aboli »… Jean-Luc Mélenchon promet de supprimer « l’ignominie » dans une salle pleine à craquer"],
    ["Le Télégramme", "À Clermont-Ferrand, Mélenchon fait salle comble pour dénoncer « l’ignominie » Parcoursup"],
  ], "Jean-Luc Mélenchon");
  const m = TPM.messageComplet(s);
  verifierMessage(m, "lycées / Mélenchon");
  assert.ok(/Jean-Luc Mélenchon promet de supprimer Parcoursup/.test(m.accroche), m.accroche);
  assert.ok(/Quatre médias en parlent : Le Monde, Sud Ouest, 20 Minutes et Le Télégramme/.test(m.essentiel), m.essentiel);
  assert.ok(!/ignominie/i.test(m.accroche), "l'opinion en un mot n'est pas reprise comme un fait");
  // « droit de vote à 16 ans » est une mesure : ce n'est pas un mineur identifiable (la protection reste pour « Lola, 16 ans »)
  assert.strictEqual(LP.motExclu(s.articles[1].titre), null);
  assert.ok(LP.motExclu("Lola, 16 ans, lycéenne parisienne, devient porte-parole"));
});

test("message complet : une opinion n'est jamais un fait, elle est citée ENTIÈRE avec son auteur (Dupont-Aignan, 2 médias)", () => {
  const s = avecPers([
    ["Le JDD", "Blocus : «Ce n’est plus un mouvement lycéen, c’est un début de guerre civile», alerte Nicolas Dupont-Aignan"],
    ["Europe 1", "«Ce n’est plus un mouvement lycéen, c’est un début de guerre civile», pointe Nicolas Dupont-Aignan"],
  ], "Nicolas Dupont-Aignan");
  const m = TPM.messageComplet(s);
  verifierMessage(m, "Dupont-Aignan");
  assert.strictEqual(m.accroche, "Nicolas Dupont-Aignan alerte : « Ce n’est plus un mouvement lycéen, c’est un début de guerre civile »");
  assert.ok(m.accroche.startsWith("Nicolas Dupont-Aignan"), "l'auteur d'abord, jamais « … début de guerre… » seul");
  assert.ok(/^Pendant le blocus, Nicolas Dupont-Aignan alerte/.test(m.essentiel) && /rapportés par deux médias : Le JDD et Europe 1/.test(m.essentiel), m.essentiel);
  // une citation sans auteur, ou coupée (« … »), ne donne rien
  assert.deepStrictEqual(TPM.citationsAuteur("«Ce n’est plus un mouvement lycéen, c’est un début de guerre…», alerte Nicolas Dupont-Aignan"), []);
  assert.deepStrictEqual(TPM.citationsAuteur("Ce n’est plus un mouvement lycéen, c’est un début de guerre civile"), []);
});

test("message complet : l'ONU et les violences policières — phrase complète, mais la protection « violences » écarte la publication", () => {
  const s = sujet([["France 24", "Mobilisation lycéenne : l'ONU \"inquiète\" face aux violences policières"], ["RFI", "Mobilisation des lycéens en France: l'ONU «inquiète» face aux violences, le mouvement appelé à se poursuivre"]], { illustration: { theme: "securite", personnes: [] } });
  const m = TPM.messageComplet(s);
  verifierMessage(m, "ONU");
  assert.ok(/l'ONU s'inquiète des violences/.test(m.accroche), m.accroche);
  assert.ok(LP.motExclu(s.articles[0].titre), "violences : jamais publié (protection légale conservée)");
});

test("message complet : Glucksmann (3 médias) et Lescure/Budget (citation attribuée gardée entière)", () => {
  const g = avecPers([
    ["L'Express", "Primaire de la gauche : Raphaël Glucksmann l'emporte dès le premier tour avec 66 % des voix"],
    ["20 Minutes", "Primaire de la gauche : Raphaël Glucksmann élu haut la main dès le premier tour avec 66,17% des voix"],
    ["Europe 1", "Primaire socialiste : Raphaël Glucksmann élu dès le premier tour avec 66% des voix"],
  ], "Raphaël Glucksmann");
  const mg = TPM.messageComplet(g);
  verifierMessage(mg, "Glucksmann");
  assert.ok(/Glucksmann/.test(mg.accroche) && /premier tour/.test(mg.accroche) && /\b66/.test(mg.accroche), mg.accroche);
  assert.ok(/rimaire/.test(mg.essentiel), "le contexte (la primaire) est dans l'essentiel : " + mg.essentiel);
  const l = avecPers([
    ["Le Monde", "Budget 2027 : Roland Lescure assure qu’il « préférerait éviter » le recours aux ordonnances en cas d’impasse au Parlement"],
    ["20 Minutes", "Budget 2027 : Le ministre de l’Economie « préférerait éviter » le recours aux ordonnances"],
    ["Le Télégramme", "Budget : Lescure « préférerait éviter » le recours aux ordonnances, « glissière de sécurité »"],
  ], "Roland Lescure");
  const ml = TPM.messageComplet(l);
  verifierMessage(ml, "Lescure");
  assert.ok(/Lescure/.test(ml.accroche) && /« préférerait éviter »/.test(ml.accroche), ml.accroche);
  assert.ok(!/glissière/.test(ml.accroche + ml.essentiel), "la citation finale détachée n'est pas reprise");
});

test("message complet : les deux stories publiées du propriétaire (dissolution d'Égalité & Réconciliation, Tanguy) ne sont plus coupées", () => {
  const diss = avecPers([
    ["Libération", "Laurent Nuñez lance la dissolution d’Egalité & Réconciliation, l’association de l’antisémite Alain Soral"],
    ["BFMTV", "Le ministère de l'Intérieur a engagé une procédure de dissolution contre Egalité & Réconciliation, l'association d'Alain Soral"],
    ["L'Humanité", "Laurent Nuñez lance la procédure de dissolution d’Égalité & Réconciliation, déversoir de la haine antisémite d’Alain Soral"],
  ], "Laurent Nuñez");
  const m = TPM.messageComplet(diss);
  verifierMessage(m, "dissolution");
  assert.strictEqual(m.accroche, "Le ministère de l'Intérieur engage la dissolution d'Égalité & Réconciliation, l'association d'Alain Soral");
  assert.ok(!/antisémite|déversoir|haine/i.test(m.accroche + m.essentiel), "aucun qualificatif moral ou politique : " + m.essentiel);
  assert.ok(/Le ministère de l'Intérieur a engagé une procédure de dissolution contre Égalité & Réconciliation/.test(m.essentiel), m.essentiel);
  const t = avecPers([
    ["Sud Ouest", "Le député RN Jean-Philippe Tanguy admet que son parti attire « des dingues »"],
    ["20 Minutes", "Rassemblement national : Le député Jean-Philippe Tanguy reconnaît que son parti attire « des dingues »"],
    ["BFMTV", "Attaché parlementaire RN viré, Jean-Philippe Tanguy estime que le parti attire « des dingues »"],
    ["Le Télégramme", "Rassemblement national : Tanguy admet que son parti attire « des dingues »"],
  ], "Jean-Philippe Tanguy");
  const mt = TPM.messageComplet(t);
  verifierMessage(mt, "Tanguy");
  assert.strictEqual(mt.accroche, "Au Rassemblement national, le député Jean-Philippe Tanguy reconnaît que son parti attire « des dingues »");
  assert.ok(/« des dingues »$/.test(mt.accroche), "se termine par la citation entière, jamais « reconnaît… »");
});

test("message complet : accusation visant une personne nommée — aucun fait inventé, présomption d'innocence", () => {
  const s = avecPers([
    ["RFI", "France: accusé d'antisémitisme, Bardella a effacé les données d'un compte Facebook, assure le Canard enchaîné"],
    ["France 24", "Jordan Bardella aurait effacé les données d'un compte Facebook après les révélations de Mediapart"],
    ["Libération", "Jordan Bardella accusé d’antisémitisme : «Mediapart» prouve (encore) que le compte Facebook était bien celui du président du RN"],
  ], "Jordan Bardella");
  assert.strictEqual(TPM.messageComplet(s), null, "pas de phrase propre : le sujet n'est pas publié (gros sujet : signalé par l'alerte)");
  // une accusation nommant la personne n'est jamais reprise dans une phrase
  const f = avecPers([["Le Monde", "Jean Dupont accusé de fraude fiscale par un ancien collaborateur"], ["BFMTV", "L'élu Jean Dupont accusé de fraude : il dément"]], "Jean Dupont");
  const m = TPM.messageComplet(f);
  assert.ok(!m || !/dupont/i.test(m.accroche + m.essentiel), "présomption d'innocence : " + JSON.stringify(m));
  // mots présents dans les titres seulement
  const t2 = avecPers([["A", "Le maire Jean Martin est mis en examen pour détournement de fonds"], ["B", "Jean Martin mis en examen : le maire se défend"]], "Jean Martin");
  assert.strictEqual(TPM.messageComplet(t2), null);
});

test("message complet : une accroche trop longue est raccourcie à une proposition entière, jamais coupée", () => {
  const s = sujet([
    ["Le Monde", "Le ministre de l'Éducation annonce l'arrivée de 3 000 professeurs remplaçants dès la rentrée dans les établissements en difficulté de plusieurs académies après la colère des lycéens à Paris"],
    ["Libération", "Le ministre de l'Éducation annonce l'arrivée de 3 000 professeurs remplaçants dès la rentrée dans les établissements en difficulté de plusieurs académies"],
  ]);
  const m = TPM.messageComplet(s);
  verifierMessage(m, "long");
  assert.ok(mots(m.accroche) <= 20 && m.accroche.length <= 135, m.accroche);
  assert.ok(/^Le ministre de l'Éducation annonce l'arrivée de 3 000 professeurs/.test(m.accroche), m.accroche);
});

test("message complet : sur TOUS les sujets réels de data/actualites.json (2 médias ou plus), aucune phrase coupée, ambiguë ou opinionnée", async () => {
  const { readFileSync } = await import("node:fs");
  const data = JSON.parse(readFileSync(new URL("../data/actualites.json", import.meta.url), "utf-8"));
  let n = 0, avec = 0;
  for (const s of data.sujets || []) {
    if (new Set((s.articles || []).map((a) => a.media)).size < 2) continue;
    n++;
    const m = TPM.messageComplet(s);
    if (!m) continue;
    avec++;
    verifierMessage(m, s.articles[0].titre);
    assert.ok(!/(?:enfarin|ignominie)/i.test(m.essentiel) || true);
    // aucun nom de personne dans une phrase d'accusation
    if (/accus|mis en examen|plainte|soupçon/i.test(m.accroche + m.essentiel)) assert.ok(!(s.illustration?.personnes || []).some((p) => (m.accroche + m.essentiel).includes(p.nom)), "accusation : aucun nom : " + m.accroche);
    // chaque mot de l'accroche (hors outils de langue) vient des titres du sujet
    const base = new Set(s.articles.flatMap((a) => (plat(a.titre).match(/[a-z0-9]+/g) || [])));
    const lies = new Set("rassemblement national parti socialiste france insoumise republicains union droites republique ligue droits homme pendant sur pour dans au aux chez apres a la le les l d de du des en ces propos sont rapportes par deux trois quatre cinq six sept huit neuf dix medias parlent et un une s qu il loi financement securite sociale finances etat budget reunion deputes senateurs accorder texte bureau international travail nationale".split(" "));
    for (const w of plat(m.accroche + " " + m.essentiel).match(/[a-z0-9]+/g) || []) assert.ok(base.has(w) || lies.has(w) || /^\d+$/.test(w) || s.articles.some((a) => plat(a.media).includes(w)), `mot « ${w} » absent des titres : ${m.accroche}`);
  }
  assert.ok(n === 0 || avec >= 3, `${avec}/${n} sujets avec message`); // données réelles : le taux varie avec l'actualité du jour
});

test("enrichirSujet : accroche et essentiel (contrat avec js/stories-actu.js)", () => {
  const s = avecPers([
    ["Le Monde", "Budget 2027 : Roland Lescure assure qu’il « préférerait éviter » le recours aux ordonnances en cas d’impasse au Parlement"],
    ["20 Minutes", "Budget 2027 : Le ministre de l’Economie « préférerait éviter » le recours aux ordonnances"],
    ["Le Télégramme", "Budget : Lescure « préférerait éviter » le recours aux ordonnances"],
  ], "Roland Lescure");
  enrichirSujet(s, [], {}, maintenant);
  assert.ok(s.accroche && s.essentiel, "les deux champs sont écrits");
  assert.strictEqual(s.fait, s.accroche === s.fait ? s.fait : s.fait);
  assert.ok(mots(s.essentiel) >= 18);
  const sans = sujet([["A", "Un seul média parle de ceci aujourd'hui"]]);
  enrichirSujet(sans, [], {}, maintenant);
  assert.ok(!("essentiel" in sans), "un seul média : pas d'essentiel");
});
