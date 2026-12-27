/**
 * Met à jour recteurs.json et history.json depuis l'API ouverte de l'annuaire
 * Service-Public (DILA). Aucune dépendance : Node 18+ suffit.
 */
const fs = require('fs');
const path = require('path');

const API_URL = 'https://api-lannuaire.service-public.gouv.fr/api/explore/v2.1/catalog/datasets/api-lannuaire-administration/records';
const FICHE_SPM = "Service de l'Éducation nationale - Saint-Pierre-et-Miquelon";
const OUTPUT_FILE = path.join(__dirname, 'recteurs.json');
const HISTORY_FILE = path.join(__dirname, 'history.json');

// En dessous de cette part d'académies confirmées, le run échoue sans rien écrire.
const SEUIL_CONFIRMEES = 0.9;
const DELAIS_RETRY_MS = [10_000, 60_000];
const TIMEOUT_MS = 30_000;

const FONCTION_RECTEUR = /^(vice-)?rect(eur|rice)\b/i;

const acad = (academie, article = 'de ') => ({ academie, fiches: [`Rectorat - Académie ${article}${academie}`] });
const vice = (academie, indicatif) => ({ academie, fiches: [`Vice-rectorat - ${academie}`], indicatif });

// `fiches` : noms des fiches de l'annuaire, par ordre de priorité. La première
// fournit les coordonnées, la première qui contient un recteur fournit le nom.
const ACADEMIES = [
  acad('Aix-Marseille', "d'"), acad('Amiens', "d'"), acad('Besançon'), acad('Bordeaux'),
  acad('Clermont-Ferrand'), acad('Corse'), acad('Créteil'), acad('Dijon'), acad('Grenoble'),
  acad('Guadeloupe'), acad('Guyane'), acad('La Réunion'), acad('Lille'), acad('Limoges'),
  acad('Lyon'), acad('Martinique'), acad('Mayotte'), acad('Montpellier'), acad('Nancy-Metz'),
  acad('Nantes'), acad('Nice'), acad('Normandie'),
  vice('Nouvelle-Calédonie', '+687'),
  acad('Orléans-Tours', "d'"),
  // La fiche « Académie de Paris » ne porte pas le titre de recteur :
  // il figure sur celle de la région académique.
  { academie: 'Paris', fiches: ['Rectorat - Académie de Paris', 'Rectorat de région académique - Île-de-France'] },
  acad('Poitiers'),
  vice('Polynésie française', '+689'),
  acad('Reims'), acad('Rennes'),
  { academie: 'Saint-Pierre-et-Miquelon', fiches: [FICHE_SPM], fonction: /^chef(fe)? d[ue] service/i, indicatif: '+508' },
  acad('Strasbourg'), acad('Toulouse'), acad('Versailles'),
  vice('Wallis-et-Futuna', '+681'),
];

// ---------- Outils ----------

// Les champs structurés de l'API sont des chaînes contenant du JSON.
function parseListe(valeur) {
  if (Array.isArray(valeur)) return valeur;
  try {
    const liste = JSON.parse(valeur || '[]');
    return Array.isArray(liste) ? liste : [];
  } catch {
    return [];
  }
}

const compact = s => String(s || '').replace(/\s+/g, ' ').trim();
const cle = s => compact(s).replace(/’/g, "'").toLowerCase();

// "DECOUT-PAOLINI" -> "Decout-Paolini"
function normalizeName(name) {
  return compact(name).toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, sep, c) => sep + c.toUpperCase());
}

// Comparaison insensible à la casse, aux accents et à la ponctuation.
// Pas de tolérance aux fautes : deux personnes peuvent avoir des noms proches.
function samePersonName(a, b) {
  const f = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  return f(a) === f(b);
}

// ---------- API ----------

async function fetchFiches() {
  const params = new URLSearchParams({
    where: `startswith(nom,"Rectorat") or startswith(nom,"Vice-rectorat") or nom="${FICHE_SPM}"`,
    select: 'nom,affectation_personne,adresse,telephone,adresse_courriel,site_internet,date_modification_datetime',
    limit: '100',
  });

  for (let essai = 0; ; essai++) {
    try {
      const resp = await fetch(`${API_URL}?${params}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (!Array.isArray(data.results) || data.results.length === 0) throw new Error('réponse sans résultat');
      return data.results;
    } catch (e) {
      const cause = e.cause ? ` (${e.cause.code || e.cause.message})` : '';
      if (essai >= DELAIS_RETRY_MS.length) throw new Error(`API injoignable après ${essai + 1} essais : ${e.message}${cause}`);
      console.warn(`⚠️ Essai ${essai + 1} : ${e.message}${cause}. Nouvel essai dans ${DELAIS_RETRY_MS[essai] / 1000} s.`);
      await new Promise(r => setTimeout(r, DELAIS_RETRY_MS[essai]));
    }
  }
}

function extraireTitulaire(fiche, fonction = FONCTION_RECTEUR) {
  for (const a of parseListe(fiche.affectation_personne)) {
    const p = a.personne;
    if (!p || !compact(p.nom) || !fonction.test(compact(a.fonction))) continue;
    const feminin = /^(vice-)?rectrice|^cheffe/i.test(compact(a.fonction));
    return {
      nom: `${normalizeName(p.prenom)} ${normalizeName(p.nom)}`.trim(),
      genre: compact(p.civilite) || (feminin ? 'Mme' : 'M.'),
    };
  }
  return null;
}

function extraireAdresse(fiche) {
  const adresses = parseListe(fiche.adresse);
  const a = adresses.find(x => x.type_adresse === 'Adresse') || adresses[0];
  if (!a) return null;
  const texte = compact([a.numero_voie || a.service_distribution, a.code_postal, a.nom_commune].join(' '));
  if (!texte) return null;
  const url = `https://www.openstreetmap.org/search?query=${encodeURIComponent(texte).replace(/%20/g, '+')}`;
  return `<a href="${url}" target="_blank">📍</a>`;
}

function extraireTelephone(fiche, indicatif) {
  const tel = compact(parseListe(fiche.telephone)[0]?.valeur);
  if (!/^[\d\s+().-]+$/.test(tel)) return null;
  // Outre-mer : l'annuaire donne parfois le numéro local, sans indicatif.
  return indicatif && !/^(\+|00)/.test(tel) ? `${indicatif} ${tel}` : tel;
}

function extraireUrl(fiche) {
  const url = compact(parseListe(fiche.site_internet)[0]?.valeur);
  return /^https?:\/\/[^\s"'<>]+$/.test(url) ? url : null;
}

// ---------- Fusion avec les données existantes ----------

/**
 * @returns {{results: object[], nonConfirmees: string[], changements: string[]}}
 */
function construire(fiches, existants, maintenant) {
  const parNom = new Map(fiches.map(f => [cle(f.nom), f]));
  const results = [], nonConfirmees = [], changements = [];

  for (const conf of ACADEMIES) {
    const ancien = existants.find(r => r.academie === conf.academie && !r.error);
    const candidates = conf.fiches.map(n => parNom.get(cle(n))).filter(Boolean);
    const source = candidates.find(f => extraireTitulaire(f, conf.fonction));

    // Une donnée non confirmée est conservée SANS toucher à updated_at,
    // et n'est jamais comptée comme un succès.
    const conserver = raison => {
      nonConfirmees.push(`${conf.academie} : ${raison}`);
      results.push(ancien || { academie: conf.academie, error: 'Non trouvé', url: '#', updated_at: maintenant });
    };

    if (!source) {
      conserver(candidates.length ? 'aucun titulaire sur la fiche' : "fiche absente de l'annuaire");
      continue;
    }

    const titulaire = extraireTitulaire(source, conf.fonction);
    const sourceDate = source.date_modification_datetime || null;
    const memePersonne = ancien && samePersonName(ancien.nom, titulaire.nom);

    if (ancien && !memePersonne) {
      // Une fiche plus ancienne que notre dernière information ne la remplace pas.
      const reference = ancien.source_date || ancien.updated_at;
      if (!sourceDate || new Date(sourceDate) <= new Date(reference)) {
        conserver(`l'annuaire indique ${titulaire.nom}, mais sa fiche (${(sourceDate || 'sans date').slice(0, 10)}) est plus ancienne que « ${ancien.nom} »`);
        continue;
      }
      changements.push(`${conf.academie} : ${ancien.genre} ${ancien.nom} → ${titulaire.genre} ${titulaire.nom}`);
    }

    const contact = candidates[0];
    results.push({
      academie: conf.academie,
      // Même personne : on garde la civilité et l'orthographe déjà publiées.
      genre: memePersonne ? ancien.genre : titulaire.genre,
      nom: memePersonne ? ancien.nom : titulaire.nom,
      adresse: extraireAdresse(contact) || ancien?.adresse || '-',
      telephone: extraireTelephone(contact, conf.indicatif) || ancien?.telephone || '-',
      email: compact(contact.adresse_courriel) || ancien?.email || '-',
      url: extraireUrl(contact) || ancien?.url || '#',
      updated_at: maintenant,
      source_date: sourceDate,
    });
  }

  results.sort((a, b) => a.academie.localeCompare(b.academie, 'fr'));
  return { results, nonConfirmees, changements };
}

function updateHistory(history, results, jour) {
  for (const r of results) {
    if (r.error || !r.nom) continue;
    const entrees = (history[r.academie] ||= []);
    const derniere = entrees[entrees.length - 1];
    if (!derniere || !samePersonName(derniere.nom, r.nom)) {
      entrees.push({ nom: r.nom, genre: r.genre, since: jour });
    }
  }
  return history;
}

// ---------- Programme principal ----------

// Un fichier absent est normal au premier lancement ; un fichier corrompu
// doit arrêter le run, sinon l'historique serait écrasé.
function lireJson(fichier, defaut) {
  return fs.existsSync(fichier) ? JSON.parse(fs.readFileSync(fichier, 'utf8')) : defaut;
}

async function main() {
  const maintenant = new Date().toISOString();
  const existants = lireJson(OUTPUT_FILE, []);
  const history = lireJson(HISTORY_FILE, {});

  const fiches = await fetchFiches();
  console.log(`📥 ${fiches.length} fiches reçues de l'annuaire Service-Public.`);

  const { results, nonConfirmees, changements } = construire(fiches, existants, maintenant);
  const confirmees = results.length - nonConfirmees.length;

  console.log(`📊 ${confirmees}/${results.length} académies confirmées.`);
  nonConfirmees.forEach(m => console.log(`::warning title=Donnée non confirmée::${m}`));
  changements.forEach(m => console.log(`::notice title=Changement de recteur::${m}`));

  if (confirmees < results.length * SEUIL_CONFIRMEES) {
    throw new Error(`seulement ${confirmees}/${results.length} académies confirmées, rien n'a été écrit`);
  }

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(updateHistory(history, results, maintenant.slice(0, 10)), null, 2));
  console.log('💾 recteurs.json et history.json mis à jour.');
}

if (require.main === module) {
  main().catch(e => {
    console.log(`::error title=Échec de la mise à jour::${e.message}`);
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `erreur=${e.message.replace(/\s+/g, ' ')}\n`);
    process.exitCode = 1;
  });
}

module.exports = { ACADEMIES, construire, updateHistory, normalizeName, samePersonName, extraireTitulaire };
