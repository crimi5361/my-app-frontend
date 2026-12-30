// Utilitaires du module « Gestion des diplômes » (backend : /api/diplomes).
//
// Isolés ici — et non dans la page — parce que le dépôt range ses fonctions partagées dans
// src/lib/ et qu'une fonction exportée depuis un fichier de composant casse le
// rafraîchissement à chaud de Vite.

export type StatutDiplome = 'ELIGIBLE' | 'EN_ATTENTE_DECISION' | 'A_COMPLETER' | 'INDETERMINABLE' | 'NON_ELIGIBLE';
export type StatutCondition = 'OK' | 'KO' | 'NON_DECIDE' | 'NON_VERIFIABLE';
export type StatutDocumentDiplome = 'delivre' | 'annule' | 'remplace';

export interface ConditionDiplome { code: string; libelle: string; statut: StatutCondition; detail: string | null }

export interface LigneEligibilite {
  etudiant_id: number;
  matricule: string | null;
  identifiant: string | null;
  nom: string;
  prenoms: string;
  groupe: string | null;
  decision: string | null;
  moyenne_generale: number | null;
  credits_valides: number | null;
  credits_total: number | null;
  type_traitement: string | null;
  statut_diplome: StatutDiplome;
  motif: string | null;
  conditions: ConditionDiplome[];
  diplome_existant: { numero: string; annee_academique_id: number; session_jury_id: number; remis: boolean } | null;
}

export interface ReponseEligibles {
  success: boolean;
  type_code: string;
  grade: string;
  parametrage_source: 'PRODUCTION' | 'TEST';
  manques_parametrage: string[];
  contexte: {
    annee_academique: string; annee_academique_id: number; filiere: string; filiere_sigle: string | null;
    niveau: string; filiere_id: number; niveau_id: number; site_id: number; ecole_id: number | null;
  } | null;
  population: LigneEligibilite[];
  recapitulatif: {
    total: number; eligibles: number; en_attente_decision: number; a_completer: number;
    indeterminables: number; non_eligibles: number; deja_delivres: number;
  };
}

export interface RegleParametrage { cle: string; libelle: string; decision: string; valeur: unknown }
export interface TypeParametrage { code: string; niveau: string; grade: string; regles: RegleParametrage[]; manques: string[] }

export interface Combinaison {
  annee_academique_id: number; filiere_id: number; filiere_nom: string; filiere_sigle: string | null;
  niveau_id: number; niveau_libelle: string; type_filiere: string | null; ecole_id: number | null;
  effectif: number; type_code: string;
}

export interface ReferentielDiplomes {
  success: boolean;
  perimetre: { site_id: number; site_nom: string | null; ecole_id: number | null; ecole_nom: string | null };
  ecoles: { id: number; code: string; nom: string }[];
  annees: { id: number; annee: string; etat: string | null }[];
  combinaisons: Combinaison[];
  niveaux_diplomants: string[];
  lot_max: number;
  parametrage: { source: 'PRODUCTION' | 'TEST'; erreur_parametrage_test: string | null; types: TypeParametrage[] };
  droits: { generer: boolean; administrer: boolean };
  /** État du schéma 047-050 sur la base du serveur (absent sur un backend antérieur). */
  installation?: InstallationDiplomes;
}

export interface InstallationDiplomes {
  complete: boolean;
  migrations_manquantes: string[];
  manquants: { migration: string; objet: string }[];
}

export interface DiplomeRegistre {
  id: number;
  numero_document: string;
  type_code: string;
  type_libelle: string;
  statut: StatutDocumentDiplome;
  version: number;
  etudiant_id: number;
  etudiant_nom: string;
  etudiant_prenoms: string;
  matricule_iipea: string | null;
  annee_libelle: string;
  ecole_nom: string | null;
  filiere_nom: string | null;
  niveau_libelle: string | null;
  session_intitule: string;
  session_statut: string;
  emis_le: string;
  emis_par_nom: string | null;
  parametrage_source: string | null;
  remis: boolean;
  remis_le: string | null;
  reimpressions: number;
}

export interface FicheDiplome extends DiplomeRegistre {
  empreinte: string;
  integrite_verifiee: boolean;
  motif_annulation: string | null;
  annule_le: string | null;
  imprime: {
    titulaire: { nom: string; prenoms: string; identifiant: string | null; date_naissance: string | null; lieu_naissance: string | null } | null;
    cursus: { diplome: string; filiere: string; niveau: string; annee_academique: string } | null;
    resultat: { decision: string; moyenne_generale: number | null; mention: string | null } | null;
    date_delivrance: string | null;
    date_deliberation: string | null;
    signataires: { nom: string; qualite: string }[] | null;
    session_jury: string | null;
    annule_et_remplace: string | null;
  };
  versions: { id: number; numero_document: string; version: number; statut: StatutDocumentDiplome; emis_le: string; emis_par_nom: string | null; motif_annulation: string | null }[];
  historique: { id: number; numero_document: string; type_evenement: string; motif: string | null; cree_le: string; utilisateur_nom: string | null }[];
  remise: { remis_le: string; beneficiaire: 'TITULAIRE' | 'MANDATAIRE'; mandataire_nom: string | null; piece_presentee: string | null; observations: string | null; enregistre_par_nom: string | null } | null;
  reemission: { statut: 'NON_AUTORISEE' | 'AUTORISEE' | 'REEMISE'; nouvelle_version: string | null } | null;
  actions: {
    consulter: boolean; reimprimer: boolean; reimprimer_exceptionnellement: boolean; remettre: boolean;
    annuler: boolean; autoriser_reemission: boolean; corriger: false; corriger_raison: string;
  };
}

export const LIBELLE_STATUT_DIPLOME: Record<StatutDiplome, string> = {
  ELIGIBLE: 'Éligible',
  EN_ATTENTE_DECISION: 'En attente de décision',
  A_COMPLETER: 'Dossier à compléter',
  INDETERMINABLE: 'Indéterminable',
  NON_ELIGIBLE: 'Non éligible',
};
export const TON_STATUT_DIPLOME: Record<StatutDiplome, 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  ELIGIBLE: 'success', EN_ATTENTE_DECISION: 'info', A_COMPLETER: 'warning', INDETERMINABLE: 'neutral', NON_ELIGIBLE: 'danger',
};
export const LIBELLE_CONDITION: Record<StatutCondition, string> = {
  OK: 'Remplie', KO: 'Non remplie', NON_DECIDE: 'Règle non décidée', NON_VERIFIABLE: 'Non vérifiable',
};
export const TON_CONDITION: Record<StatutCondition, 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  OK: 'success', KO: 'danger', NON_DECIDE: 'info', NON_VERIFIABLE: 'neutral',
};
export const LIBELLE_STATUT_DOCUMENT: Record<StatutDocumentDiplome, string> = {
  delivre: 'En vigueur', annule: 'Annulé', remplace: 'Remplacé',
};

const API = () => `${import.meta.env.VITE_API_URL_SERVER || ''}/api/diplomes`;

/** Appel JSON authentifié ; ne lève pas sur un code d'erreur : l'appelant décide quoi afficher. */
export async function appelDiplomes<T = any>( // eslint-disable-line @typescript-eslint/no-explicit-any
  chemin: string,
  options: { methode?: 'GET' | 'POST'; corps?: unknown } = {},
): Promise<{ status: number; ok: boolean; body: T | null }> {
  let reponse: Response;
  try {
    reponse = await fetch(`${API()}${chemin}`, {
      method: options.methode || 'GET',
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' },
      body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
    });
  } catch {
    return { status: 0, ok: false, body: null }; // serveur injoignable : jamais d'exception non interceptée
  }
  let body: T | null = null;
  try { body = await reponse.json(); } catch { body = null; }
  return { status: reponse.status, ok: reponse.ok, body };
}

/**
 * Message d'erreur affichable d'une réponse en échec de `appelDiplomes` : message du serveur,
 * sinon libellé selon le statut (0 = serveur injoignable).
 */
export function messageErreurDiplomes(r: { status: number; body: unknown }): string {
  const m = (r.body as { message?: unknown } | null)?.message;
  if (typeof m === 'string' && m.trim()) return m;
  if (r.status === 0) return 'Serveur injoignable : vérifiez votre connexion puis réessayez.';
  if (r.status === 401) return 'Session expirée : reconnectez-vous.';
  if (r.status === 403) return 'Accès refusé.';
  return `Erreur du serveur (HTTP ${r.status}).`;
}

/**
 * Ouvre un document HTML du module (aperçu, génération, réimpression, consultation) dans un
 * nouvel onglet. L'onglet est ouvert AVANT la requête, pendant le geste de l'utilisateur
 * (sinon le navigateur le bloque) ; le jeton part dans l'en-tête Authorization, jamais dans
 * l'URL. `<base>` rattache le logo du gabarit à l'origine de l'API.
 */
export async function ouvrirDocumentDiplome(
  chemin: string,
  options: { methode?: 'GET' | 'POST'; corps?: unknown } = {},
): Promise<{ ok: boolean; status: number; body: any; entetes: Headers | null }> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const onglet = window.open('', '_blank');
  if (onglet) {
    onglet.document.write('<!doctype html><meta charset="utf-8"><title>Préparation…</title>'
      + '<p style="font-family:system-ui,sans-serif;padding:40px;color:#5b6478">Préparation du document…</p>');
    onglet.document.close();
  }
  try {
    const reponse = await fetch(`${API()}${chemin}`, {
      method: options.methode || 'GET',
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' },
      body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
    });
    if (!reponse.ok) {
      if (onglet && !onglet.closed) onglet.close();
      let body = null; try { body = await reponse.json(); } catch { body = null; }
      return { ok: false, status: reponse.status, body, entetes: reponse.headers };
    }
    const html = await reponse.text();
    const base = `<base href="${import.meta.env.VITE_API_URL_SERVER || ''}/">`;
    const prepare = /<head(\s[^>]*)?>/i.test(html) ? html.replace(/<head(\s[^>]*)?>/i, (b) => `${b}\n${base}`) : `${base}\n${html}`;
    if (onglet && !onglet.closed) { onglet.document.open(); onglet.document.write(prepare); onglet.document.close(); }
    return { ok: true, status: reponse.status, body: null, entetes: reponse.headers };
  } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (onglet && !onglet.closed) onglet.close();
    return { ok: false, status: 0, body: { message: e?.message || 'erreur réseau' }, entetes: null };
  }
}

/** Message lisible d'une réponse d'erreur du module (message + détails éventuels). */
export function detailsErreur(body: any): string[] { // eslint-disable-line @typescript-eslint/no-explicit-any
  const d = body?.details;
  if (!d) return [];
  if (Array.isArray(d)) return d.map(String);
  const lignes: string[] = [];
  if (Array.isArray(d.manques)) lignes.push(...d.manques.map(String));
  if (Array.isArray(d.refuses)) lignes.push(...d.refuses.map((r: any) => `${r.nom ?? r.etudiant_id} — ${r.statut}${r.motif ? ` : ${r.motif}` : ''}`)); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (Array.isArray(d.etudiant_ids)) lignes.push(`Étudiants hors population : ${d.etudiant_ids.join(', ')}`);
  if (Array.isArray(d.manquants)) lignes.push(...d.manquants.map((m: any) => `${m.objet} (migration ${m.migration})`)); // eslint-disable-line @typescript-eslint/no-explicit-any
  return lignes;
}

/** Valeur d'une règle de paramétrage, lisible. `null` = non décidée. */
export function libelleValeurRegle(valeur: unknown): string {
  if (valeur === null || valeur === undefined) return 'Non décidée';
  if (valeur === true) return 'Exigée';
  if (valeur === false) return 'Non exigée';
  if (Array.isArray(valeur)) return valeur.map((s: any) => `${s.nom} (${s.qualite})`).join(' ; ') || '—'; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (valeur === '') return 'Aucune';
  return String(valeur);
}
