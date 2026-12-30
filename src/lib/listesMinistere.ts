// Listes transmises au ministère : types et appels d'API.
//
// Backend : /api/listes-ministere (routes/listesMinistere.routes.js). Le tableau et
// l'export Excel reçoivent EXACTEMENT les mêmes filtres (`parametresFiltres`) : le
// fichier téléchargé contient ce que l'écran affiche, ni plus ni moins.
import { apiFetch, ApiError } from './api';

const API_URL = import.meta.env.VITE_API_URL_SERVER;

export const STATUT_AFFECTE = 'Affecté';
export const STATUT_NON_AFFECTE = 'Non affecté';
export const STATUT_TOUS = 'tous';
export type StatutFiltre = typeof STATUT_AFFECTE | typeof STATUT_NON_AFFECTE | typeof STATUT_TOUS;

export type CodeAnomalie =
  | 'identifiant_absent'
  | 'identifiant_remplissage'
  | 'identifiant_partage'
  | 'nom_absent'
  | 'prenoms_absents'
  | 'date_naissance_absente'
  | 'date_naissance_improbable'
  | 'lieu_naissance_absent'
  | 'site_dossier_incoherent'
  | 'niveau_autre_filiere'
  | 'code_ep_non_configure';

export interface EnteteFichier {
  etablissement: string;
  code_ep: string | null;
  code_ep_configure: boolean;
}

export interface ReferentielFiltres {
  success: boolean;
  perimetre: { site_id: number; site_nom: string | null; ecole_id: number | null; ecole_nom: string | null };
  annees: { id: number; annee: string; etat: string | null; en_cours: boolean }[];
  annee_par_defaut: number | null;
  annee_academique_id: number | null;
  ecoles: { id: number; code: string; nom: string; effectif: number; effectif_affectes: number }[];
  filieres: { id: number; nom: string; sigle: string | null; ecole_id: number | null; effectif: number; effectif_affectes: number }[];
  niveaux: { libelle: string; filiere_ids: number[]; effectif: number; effectif_affectes: number }[];
  statuts: { valeur: string; effectif: number }[];
  statut_par_defaut: string;
  entete: EnteteFichier;
  anomalies_libelles: Record<CodeAnomalie, string>;
}

export interface LigneListe {
  numero: number;
  id: number;
  identifiant_officiel: string | null;
  source_identifiant: 'ip_ministere' | 'code_unique' | null;
  nom: string;
  prenoms: string;
  date_naissance: string | null; // 'YYYY-MM-DD'
  lieu_naissance: string;
  matricule_iipea: string | null;
  statut_scolaire: string;
  ecole_id: number | null;
  ecole_nom: string | null;
  filiere_id: number;
  filiere_nom: string;
  filiere_sigle: string | null;
  niveau_libelle: string;
  anomalies: CodeAnomalie[];
}

export interface EffectifsListes {
  total: number;
  listes: { filiere_id: number; filiere_nom: string; filiere_sigle: string | null; niveau_libelle: string; ecole_nom: string | null; effectif: number }[];
  repli_code_unique: number;
  lignes_avec_anomalie: number;
  anomalies: Partial<Record<CodeAnomalie, number>>;
}

export interface PageListe {
  success: boolean;
  data: LigneListe[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  effectifs: EffectifsListes;
  entete: EnteteFichier;
}

export interface FiltresListes {
  annee_academique_id: number | null;
  ecole_id: number | null;
  filiere_id: number | null;
  niveau: string | null;
  statut: StatutFiltre;
  search: string;
}

export type ColonneTri = 'nom' | 'prenoms' | 'identifiant' | 'date_naissance' | 'lieu_naissance' | 'filiere' | 'niveau' | 'ecole';

/** Filtres → paramètres de requête (communs au tableau et à l'export). */
export function parametresFiltres(f: FiltresListes): URLSearchParams {
  const p = new URLSearchParams();
  if (f.annee_academique_id) p.set('annee_academique_id', String(f.annee_academique_id));
  if (f.ecole_id) p.set('ecole_id', String(f.ecole_id));
  if (f.filiere_id) p.set('filiere_id', String(f.filiere_id));
  if (f.niveau) p.set('niveau', f.niveau);
  p.set('statut', f.statut);
  if (f.search.trim()) p.set('search', f.search.trim());
  return p;
}

export function getReferentielFiltres(anneeId?: number | null): Promise<ReferentielFiltres> {
  const q = anneeId ? `?annee_academique_id=${anneeId}` : '';
  return apiFetch<ReferentielFiltres>(`/api/listes-ministere/filtres${q}`);
}

export function getListe(
  f: FiltresListes,
  page: number,
  limit: number,
  tri?: { colonne: ColonneTri; ordre: 'asc' | 'desc' } | null,
): Promise<PageListe> {
  const p = parametresFiltres(f);
  p.set('page', String(page));
  p.set('limit', String(limit));
  if (tri) { p.set('tri', tri.colonne); p.set('ordre', tri.ordre); }
  return apiFetch<PageListe>(`/api/listes-ministere?${p.toString()}`);
}

/**
 * Télécharge l'export .xlsx (mêmes filtres que le tableau). Le jeton passe par
 * l'en-tête Authorization, jamais par l'URL. Renvoie le nom du fichier enregistré.
 */
export async function telechargerExport(f: FiltresListes, inclureAnomalies: boolean): Promise<string> {
  const p = parametresFiltres(f);
  if (inclureAnomalies) p.set('inclure_anomalies', '1');
  const token = localStorage.getItem('token');
  const reponse = await fetch(`${API_URL}/api/listes-ministere/export?${p.toString()}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!reponse.ok) {
    let msg = `Erreur ${reponse.status}`;
    try { msg = (await reponse.json()).message || msg; } catch { /* réponse non JSON */ }
    throw new ApiError(reponse.status, msg);
  }
  const dispo = reponse.headers.get('Content-Disposition') || '';
  const nom = /filename="([^"]+)"/.exec(dispo)?.[1] || 'listes_ministere.xlsx';
  const blob = await reponse.blob();
  const url = URL.createObjectURL(blob);
  const lien = document.createElement('a');
  lien.href = url;
  lien.download = nom;
  document.body.appendChild(lien);
  lien.click();
  lien.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return nom;
}

/** 'YYYY-MM-DD' → 'jj/mm/aaaa' (sans passer par Date : aucun décalage de fuseau). */
export function formaterDate(iso: string | null): string {
  if (!iso) return '';
  const [a, m, j] = iso.split('-');
  return a && m && j ? `${j}/${m}/${a}` : iso;
}
