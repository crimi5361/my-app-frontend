// Utilitaires de la génération en masse des attestations.
//
// Isolés ici — et non dans la page — pour deux raisons : le dépôt range ses
// fonctions partagées dans src/lib/, et une fonction exportée depuis un fichier de
// composant casse le rafraîchissement à chaud de Vite.

/**
 * Découpe une sélection d'étudiants en lots respectant le plafond du backend
 * (`lot_max`, renvoyé par GET /api/attestations/referentiel — 300 aujourd'hui).
 *
 * Le plafond n'est jamais contourné : la page génère lot après lot, chacun avec sa
 * propre confirmation, plutôt que d'envoyer une requête au-delà de la limite.
 *
 * Une taille invalide (zéro, négative, non entière) renvoie un lot unique contenant
 * tout : mieux vaut laisser le backend refuser la demande que découper au hasard.
 */
export function decouperEnLots<T>(elements: T[], taille: number): T[][] {
  if (!Number.isInteger(taille) || taille < 1) return [elements];
  const lots: T[][] = [];
  for (let i = 0; i < elements.length; i += taille) {
    lots.push(elements.slice(i, i + taille));
  }
  return lots;
}

/* ─────────────────────── Sessions de jury et registre (phase 2) ─────────────────────── */

export type StatutSession = 'BROUILLON' | 'OUVERTE' | 'CLOTUREE';

export interface SessionJury {
  id: number;
  intitule: string;
  annee_academique_id: number;
  annee_libelle: string;
  site_id: number;
  site_nom: string;
  ecole_id: number | null;
  ecole_nom: string | null;
  ecole_code: string | null;
  date_session: string | null;
  observations: string | null;
  statut: StatutSession;
  cree_par_nom: string | null;
  cree_le: string;
  cloturee_par_nom: string | null;
  cloturee_le: string | null;
  nombre_documents: number;
  /** Faux pour un agent restreint à une école face à une session de tout le site. */
  gerable: boolean;
}

export interface EvenementSession {
  id: number;
  type_evenement: 'CREATION' | 'MODIFICATION' | 'OUVERTURE' | 'CLOTURE' | 'RECTIFICATION';
  anciennes_valeurs: Record<string, unknown> | null;
  nouvelles_valeurs: Record<string, unknown> | null;
  motif: string | null;
  cree_le: string;
  utilisateur_nom: string | null;
}

export interface DocumentRegistre {
  id: number;
  numero_document: string;
  type_code: string;
  type_libelle: string;
  statut: 'delivre' | 'annule' | 'remplace';
  version: number;
  etudiant_id: number;
  etudiant_nom: string;
  etudiant_prenoms: string;
  matricule_iipea: string | null;
  annee_libelle: string;
  site_nom: string;
  ecole_nom: string | null;
  filiere_nom: string | null;
  filiere_sigle: string | null;
  niveau_libelle: string | null;
  session_jury_id: number | null;
  session_intitule: string | null;
  session_statut: StatutSession | null;
  lot_id: number | null;
  signataire: string | null;
  emis_le: string;
  emis_par_nom: string | null;
  reimpressions: number;
}

/* ─────────────── Registre : contrat de GET /registre et GET /registre/options ─────────────── */

export type StatutDocument = 'delivre' | 'annule' | 'remplace';
export type TriRegistre = 'emis_le' | 'reference' | 'etudiant' | 'statut';

/** Critères de recherche du registre (tous facultatifs ; une valeur vide n'est pas envoyée). */
export interface FiltresRegistre {
  reference?: string;
  etudiant?: string;
  type?: string;
  statut?: StatutDocument;
  anneeAcademiqueId?: number;
  sessionId?: number;
  filiereId?: number;
  niveauId?: number;
  ecoleId?: number;
  emisDu?: string;
  emisAu?: string;
}

export interface ReponseRegistre {
  total: number;
  page: number;
  taille: number;
  pages: number;
  documents: DocumentRegistre[];
}

export interface OptionsRegistre {
  /** Vrai pour un agent restreint à une école : le filtre École est alors sans objet. */
  ecole_restreinte: boolean;
  annees: { id: number; annee: string; nombre: number }[];
  sessions: { id: number; intitule: string; statut: StatutSession; annee_academique_id: number; annee_libelle: string; nombre: number }[];
  ecoles: { id: number; nom: string; nombre: number }[];
  filieres: { id: number; nom: string; sigle: string | null; nombre: number }[];
  niveaux: { id: number; libelle: string; nombre: number }[];
  types: { valeur: string; code: string; libelle: string; nombre: number }[];
  statuts: { valeur: StatutDocument; nombre: number }[];
}

/** Chaîne de requête de GET /registre : seules les valeurs renseignées sont transmises. */
export function requeteRegistre(
  filtres: FiltresRegistre,
  { page, taille, tri, ordre }: { page: number; taille: number; tri?: TriRegistre; ordre?: 'asc' | 'desc' },
): string {
  const q = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(filtres)) {
    if (valeur === undefined || valeur === null) continue;
    const texte = String(valeur).trim();
    if (texte) q.set(cle, texte);
  }
  q.set('page', String(page));
  q.set('taille', String(taille));
  if (tri) q.set('tri', tri);
  if (ordre) q.set('ordre', ordre);
  return q.toString();
}

export const LIBELLE_STATUT_SESSION: Record<StatutSession, string> = {
  BROUILLON: 'Brouillon',
  OUVERTE: 'Ouverte',
  CLOTUREE: 'Clôturée',
};

/** Une session est-elle utilisable pour générer, compte tenu de l'école de la filière choisie ? */
export function disponibilitePourGeneration(
  s: Pick<SessionJury, 'statut' | 'ecole_id' | 'ecole_nom'>,
  ecoleCombinaison: number | null | undefined,
): { disponible: boolean; raison: string | null } {
  if (s.statut === 'CLOTUREE') return { disponible: false, raison: 'clôturée — indisponible' };
  if (s.statut === 'BROUILLON') return { disponible: false, raison: 'brouillon — à ouvrir' };
  if (s.ecole_id !== null && ecoleCombinaison !== undefined && ecoleCombinaison !== null
      && s.ecole_id !== ecoleCombinaison) {
    return { disponible: false, raison: `réservée à ${s.ecole_nom || `l'école ${s.ecole_id}`}` };
  }
  return { disponible: true, raison: null };
}

/**
 * Ouvre un document HTML du module dans un nouvel onglet (réimpression, copie de consultation,
 * aperçu ou version corrigée). L'onglet est ouvert AVANT la requête, pendant le geste de
 * l'utilisateur (sinon le navigateur le bloque) ; le jeton part dans l'en-tête Authorization,
 * jamais dans l'URL. En cas de refus, l'onglet est refermé et le corps JSON est renvoyé.
 */
export async function ouvrirDocumentAttestation(
  chemin: string,
  options: { methode?: 'GET' | 'POST'; corps?: unknown } = {},
): Promise<{ ok: boolean; status: number; body: any; ouvert: boolean }> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const API_URL = import.meta.env.VITE_API_URL_SERVER || '';
  const onglet = window.open('', '_blank');
  if (onglet) {
    onglet.document.write('<!doctype html><meta charset="utf-8"><title>Préparation…</title>'
      + '<p style="font-family:system-ui,sans-serif;padding:40px;color:#5b6478">Préparation du document…</p>');
    onglet.document.close();
  }
  try {
    const reponse = await fetch(`${API_URL}/api/attestations${chemin}`, {
      method: options.methode || 'GET',
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' },
      body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
    });
    if (!reponse.ok) {
      if (onglet && !onglet.closed) onglet.close();
      let body = null; try { body = await reponse.json(); } catch { body = null; }
      return { ok: false, status: reponse.status, body, ouvert: false };
    }
    const html = await reponse.text();
    const base = `<base href="${API_URL}/">`;
    const prepare = /<head(\s[^>]*)?>/i.test(html) ? html.replace(/<head(\s[^>]*)?>/i, (b) => `${b}\n${base}`) : `${base}\n${html}`;
    if (onglet && !onglet.closed) {
      onglet.document.open(); onglet.document.write(prepare); onglet.document.close();
      return { ok: true, status: reponse.status, body: null, ouvert: true };
    }
    return { ok: true, status: reponse.status, body: null, ouvert: false };
  } catch (e: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (onglet && !onglet.closed) onglet.close();
    return { ok: false, status: 0, body: { message: e?.message || 'erreur réseau' }, ouvert: false };
  }
}

/**
 * Appel JSON authentifié vers /api/attestations. Renvoie toujours le statut et le corps
 * (ou null), sans lever d'exception sur un code d'erreur : l'appelant décide quoi afficher.
 */
export async function appelAttestations<T = any>( // eslint-disable-line @typescript-eslint/no-explicit-any
  chemin: string,
  options: { methode?: 'GET' | 'POST' | 'PUT'; corps?: unknown } = {},
): Promise<{ status: number; ok: boolean; body: T | null }> {
  const API_URL = import.meta.env.VITE_API_URL_SERVER || '';
  const token = localStorage.getItem('token');
  const reponse = await fetch(`${API_URL}/api/attestations${chemin}`, {
    method: options.methode || 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
  });
  let body: T | null = null;
  try { body = await reponse.json(); } catch { body = null; }
  return { status: reponse.status, ok: reponse.ok, body };
}
