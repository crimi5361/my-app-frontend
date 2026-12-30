/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  App,
  Badge,
  Button,
  Col,
  ConfigProvider,
  Divider,
  Row,
  Segmented,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import {
  EyeOutlined,
  PrinterOutlined,
  ReloadOutlined,
  CheckSquareOutlined,
  BorderOutlined,
  WarningOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
  FileProtectOutlined,
  QuestionCircleOutlined,
  ExportOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import PageContainer from '../../Components/ui/PageContainer';
import Card from '../../Components/ui/Card';
import DataTable from '../../Components/ui/DataTable';
import StatCard from '../../Components/ui/StatCard';
import StatusTag from '../../Components/ui/StatusTag';
import type { StatusTone } from '../../Components/ui/StatusTag';
import {
  appelAttestations,
  decouperEnLots,
  disponibilitePourGeneration,
  type SessionJury,
} from '../../lib/attestations';
import SessionsJury from './SessionsJury';
import RegistreAttestations from './RegistreAttestations';
import DemandesRectification from './DemandesRectification';

const { Text } = Typography;
const API_URL = import.meta.env.VITE_API_URL_SERVER || '';

/* ───────────────────────────────── TYPES ───────────────────────────────── */
// Reprennent exactement le contrat de services/attestationData.service.js :
// cette page n'ajoute ni ne recalcule aucune donnée académique.

type StatutEligibilite = 'ELIGIBLE' | 'ELIGIBLE_SOUS_RESERVE' | 'NON_ELIGIBLE' | 'INDETERMINABLE';

interface AnneeAcademique {
  id: number;
  annee: string;
  etat: string;
}

interface Combinaison {
  annee_academique_id: number;
  filiere_id: number;
  filiere_nom: string;
  filiere_sigle: string | null;
  niveau_id: number;
  niveau_libelle: string;
  type_filiere: string | null;
  /** École de la filière : une session réservée à une autre école ne la couvre pas. */
  ecole_id: number | null;
  effectif: number;
}

interface TypeDocument {
  code: string;
  libelle: string;
}

// Périmètre de l'agent connecté, établi par le serveur à partir du jeton (site +
// école, cumulés). Purement informatif ici : années, filières et niveaux reçus
// sont déjà bornés à ce périmètre, et le serveur le revérifie à chaque appel.
interface Perimetre {
  site_id: number;
  site_nom: string | null;
  ecole_id: number | null;
  ecole_nom: string | null;
}

interface Referentiel {
  types_document: TypeDocument[];
  parcours_autorises: string[];
  lot_max: number;
  perimetre?: Perimetre;
  /** Écoles qu'une session de jury peut cibler (la sienne seule pour un agent restreint). */
  ecoles?: { id: number; code: string; nom: string }[];
  annees: AnneeAcademique[];
  combinaisons: Combinaison[];
}

interface Soutenance {
  nom: string;
  coefficient: number;
  notee: boolean;
}

interface Diagnostic {
  ues_total: number;
  ues_sans_note: number;
  matieres_total: number;
  matieres_sans_note: number;
  soutenances: Soutenance[];
  anomalies: string[];
}

interface LigneEligibilite {
  etudiant_id: number;
  matricule: string | null;
  nom: string;
  prenoms: string;
  groupe: string | null;
  decision: string | null;
  moyenne_generale?: number | null;
  credits_valides?: number | null;
  credits_total?: number | null;
  type_traitement?: string | null;
  statut_eligibilite: StatutEligibilite;
  motif: string | null;
  diagnostic: Diagnostic | null;
}

interface Contexte {
  annee_academique: string;
  annee_academique_id: number;
  filiere: string;
  filiere_sigle: string | null;
  type_filiere: string | null;
  niveau: string;
  filiere_id: number;
  niveau_id: number;
}

interface Recapitulatif {
  total: number;
  eligibles: number;
  sous_reserve: number;
  non_eligibles: number;
  indeterminables: number;
}

interface RefuseGeneration {
  etudiant_id: number;
  matricule: string | null;
  nom: string;
  // Un refus n'est pas toujours académique : le backend refuse aussi un étudiant
  // dont l'identifiant officiel (IP Ministère / code unique) est absent du dossier,
  // ou dont le site du dossier contredit celui du niveau de l'année en cours.
  statut: StatutEligibilite | 'IDENTIFIANT_MANQUANT' | 'SITE_INCOHERENT' | 'DEJA_DELIVRE' | 'REEMISSION_NON_AUTORISEE';
  decision: string | null;
  motif: string | null;
}

/* ──────────────────────────────── LIBELLÉS ─────────────────────────────── */
const STATUT_AFFICHAGE: Record<StatutEligibilite, { label: string; tone: StatusTone }> = {
  ELIGIBLE: { label: 'Éligible', tone: 'success' },
  ELIGIBLE_SOUS_RESERVE: { label: 'Sous réserve', tone: 'warning' },
  NON_ELIGIBLE: { label: 'Non éligible', tone: 'danger' },
  INDETERMINABLE: { label: 'Indéterminable', tone: 'neutral' },
};

// Libellés de la fenêtre de refus : les statuts d'éligibilité, plus les motifs de
// refus qui ne relèvent pas de l'académique (dossier incomplet côté identité).
const REFUS_AFFICHAGE: Record<string, { label: string; tone: StatusTone }> = {
  ...STATUT_AFFICHAGE,
  IDENTIFIANT_MANQUANT: { label: 'Identifiant manquant', tone: 'danger' },
  SITE_INCOHERENT: { label: 'Site à régulariser', tone: 'danger' },
  DEJA_DELIVRE: { label: 'Déjà délivrée', tone: 'warning' },
  REEMISSION_NON_AUTORISEE: { label: 'Réémission non autorisée', tone: 'danger' },
};

const tonDecision = (decision: string | null): StatusTone => {
  if (decision === 'ADMIS') return 'success';
  if (decision === 'DÉROGÉ') return 'warning';
  if (decision === 'AJOURNÉ') return 'danger';
  return 'neutral';
};

// Libellés des anomalies renvoyées par le diagnostic du backend. Une anomalie non
// traduite ici reste affichée sous son code brut : rien n'est masqué.
const LIBELLE_ANOMALIE: Record<string, string> = {
  SOUTENANCE_NON_NOTEE: 'Soutenance non notée',
  NOTES_PARTIELLES: 'Notes partielles',
  CREDITS_TOTAL_ZERO: 'Aucun crédit exploitable',
  MAQUETTE_HORS_60: 'Maquette hors 60 crédits',
};

/* ─────────────────────────── OUVERTURE / IMPRESSION ────────────────────── */
// Le backend renvoie du HTML prêt à imprimer : reproduction des deux modèles
// officiels de l'établissement, mise en page A4, un document par page, bouton
// d'impression intégré. On l'ouvre tel quel, sans le réécrire : le rendu imprimé
// reste celui du gabarit serveur.
//
// `<base>` est indispensable : le gabarit référence /public/IIPEA-Photoroom.png,
// relatif à l'origine de l'API, alors que l'onglet ouvert part de celle du front.
const injecterBase = (html: string): string => {
  const base = `<base href="${API_URL}/">`;
  return /<head(\s[^>]*)?>/i.test(html)
    ? html.replace(/<head(\s[^>]*)?>/i, (balise) => `${balise}\n${base}`)
    : `${base}\n${html}`;
};

// Page d'attente écrite dans l'onglet dès le clic, avant même que la requête
// parte : l'utilisateur voit immédiatement que quelque chose se passe, et l'onglet
// existe déjà quand le document arrive.
const HTML_PATIENCE = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>Génération en cours…</title><style>
body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;
font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:#f4f5f9;color:#101a33}
.b{text-align:center}.t{font-size:15px;font-weight:600}
.s{font-size:13px;color:#5b6478;margin-top:6px}
.r{width:28px;height:28px;margin:0 auto 18px;border:3px solid #e4e7f1;border-top-color:#101a33;
border-radius:50%;animation:t .9s linear infinite}
@keyframes t{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.r{animation:none}}
</style></head><body><div class="b"><div class="r"></div>
<div class="t">Génération des attestations…</div>
<div class="s">Cet onglet affichera les documents dès qu'ils seront prêts.</div>
</div></body></html>`;

const effacerSession = () => {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
  localStorage.removeItem('departement_id');
  localStorage.removeItem('user_id');
};

// Deux refus 403 possibles : le rôle (réponse de `authorizeRoles`, qui porte
// `roleRequis`) ou le périmètre (compte rattaché à aucun site, message explicite
// du serveur). Le second est affiché tel quel, le premier garde le libellé local.
const motifRefus = async (reponse: Response, defaut: string): Promise<string> => {
  try {
    const corps = await reponse.json();
    return corps && !corps.roleRequis && corps.message ? corps.message : defaut;
  } catch {
    return defaut;
  }
};

/* ────────────────────────────── STYLES LOCAUX ──────────────────────────── */
// Barre d'action collante : avec plusieurs centaines d'étudiants, le bouton de
// génération et le compteur de sélection doivent rester visibles pendant le
// défilement — c'est ce qui rendait l'état du bouton indéchiffrable auparavant.
const BARRE_ACTION: React.CSSProperties = {
  position: 'sticky',
  top: 0,
  zIndex: 5,
  background: 'var(--surface)',
  borderBottom: '1px solid var(--border)',
  margin: '-20px -20px 16px',
  padding: '14px 20px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 16,
  flexWrap: 'wrap',
};

const ETIQUETTE: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 600,
  letterSpacing: '.04em',
  textTransform: 'uppercase',
  color: 'var(--text-soft)',
  marginBottom: 6,
};

const CHIFFRE: React.CSSProperties = { fontVariantNumeric: 'tabular-nums' };

// Une seule ligne, tronquée proprement. `groupe` porte parfois le libellé complet
// de la filière — mesuré à plus de 90 caractères, ce qui faisait monter les lignes
// du tableau à 90 px de haut et rendait une liste de plusieurs centaines
// d'étudiants impossible à balayer.
const UNE_LIGNE: React.CSSProperties = {
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

// `groupe` porte le libellé complet du groupe pédagogique, qui répète la filière et
// le niveau déjà affichés en titre de carte — mesuré sur la base locale :
// « SCIENCES ECONOMIQUES ET DE GESTION OPTION GESTION SEG(GES) LICENCE 3 Groupe 1 ».
// On n'en garde que la partie discriminante ; à défaut, le libellé brut, tronqué.
const groupeCourt = (groupe: string | null): string | null => {
  if (!groupe) return null;
  const partie = groupe.match(/(groupe\s*\S+)\s*$/i);
  return partie ? partie[1] : groupe;
};

// Surcharge locale de la couleur de ligne sélectionnée. Par défaut, antd la dérive
// de `colorPrimary`, fixé à l'encre #101a33 dans App.tsx : le fond calculé tombait
// à rgb(108,111,115) sous un texte secondaire rgb(91,100,120), soit un contraste
// d'environ 1,1:1 — les lignes cochées devenaient illisibles (mesuré). On impose
// une teinte claire, lisible sur fond clair comme sur fond sombre.
const THEME_TABLEAU = {
  components: {
    Table: {
      rowSelectedBg: 'rgba(52, 84, 160, 0.10)',
      rowSelectedHoverBg: 'rgba(52, 84, 160, 0.17)',
    },
  },
};

/* ─────────────────────────────── COMPOSANT ─────────────────────────────── */
// ⚠️ Enveloppe <App> OBLIGATOIRE — cause racine du bouton inopérant (2026-11-05).
// `Modal.confirm` et `message` importés statiquement depuis 'antd' ne consomment
// pas le contexte : sous React 19 (19.1.0 ici) et antd v5 sans le correctif de
// compatibilité, ils n'affichent RIEN. Mesuré dans Chrome : le clic arrivait bien
// sur le bouton, mais la fenêtre de confirmation ne s'ouvrait jamais, donc `onOk`
// ne partait pas et aucune requête n'était émise — « rien ne se passe ».
// Console : « [antd: Modal] Static function can not consume context ».
// Même correctif et même portée que Pages/Etudiant/Reinscription.tsx (2026-09-09) :
// enveloppe limitée à cet écran, aucun <App> global ajouté au projet.
const AttestationsMasse = () => (
  <App>
    <AttestationsMasseContent />
  </App>
);

const AttestationsMasseContent = () => {
  const { message, modal } = App.useApp();

  const [referentiel, setReferentiel] = useState<Referentiel | null>(null);
  const [chargementRef, setChargementRef] = useState(true);

  const [anneeId, setAnneeId] = useState<number | null>(null);
  const [filiereId, setFiliereId] = useState<number | null>(null);
  const [niveauId, setNiveauId] = useState<number | null>(null);
  const [typeDocument, setTypeDocument] = useState<string>('reussite');

  const [population, setPopulation] = useState<LigneEligibilite[]>([]);
  const [contexte, setContexte] = useState<Contexte | null>(null);
  const [recapitulatif, setRecapitulatif] = useState<Recapitulatif | null>(null);
  const [chargementPopulation, setChargementPopulation] = useState(false);
  const [erreurPopulation, setErreurPopulation] = useState<string | null>(null);

  const [recherche, setRecherche] = useState('');
  const [filtreStatut, setFiltreStatut] = useState<'tous' | StatutEligibilite>('tous');
  const [selection, setSelection] = useState<number[]>([]);

  // Décision D-7 non tranchée par l'administration : les DÉROGÉ ne sont jamais
  // inclus par défaut. Ce commutateur rend le choix explicite et traçable à l'écran,
  // il ne le prend pas à la place de la Scolarité.
  const [inclureDeroges, setInclureDeroges] = useState(false);

  // Phase 2 — session de jury : obligatoire pour générer, contrôlée par le backend
  // (existence, périmètre, année, statut OUVERTE, école). La liste ne sert qu'à choisir.
  const [onglet, setOnglet] = useState<'generation' | 'sessions' | 'registre' | 'demandes'>('generation');
  // Demandes de rectification : notification (nombre en attente) pour les administrateurs.
  const [resumeDemandes, setResumeDemandes] = useState<{ en_attente: number; a_traiter_par_vous: number; administrateur: boolean } | null>(null);
  const [versionDemandes, setVersionDemandes] = useState(0);
  const chargerResumeDemandes = useCallback(async () => {
    const r = await appelAttestations<{ en_attente: number; a_traiter_par_vous: number; administrateur: boolean }>('/registre/demandes/resume');
    if (r.ok && r.body) setResumeDemandes(r.body);
  }, []);
  useEffect(() => { chargerResumeDemandes(); }, [chargerResumeDemandes]);
  const apresOperationRegistre = () => { chargerResumeDemandes(); setVersionDemandes((v) => v + 1); };
  const [sessions, setSessions] = useState<SessionJury[]>([]);
  const [chargementSessions, setChargementSessions] = useState(false);
  const [sessionId, setSessionId] = useState<number | null>(null);
  // Incrémenté après chaque génération réussie : le registre se recharge.
  const [versionRegistre, setVersionRegistre] = useState(0);

  // Verrou d'envoi : interdit deux générations concurrentes. Aucune relance
  // automatique n'est faite après une erreur réseau ou un délai d'attente.
  const [generationEnCours, setGenerationEnCours] = useState(false);
  const [apercuEnCours, setApercuEnCours] = useState<number | null>(null);
  const [nbGeneres, setNbGeneres] = useState(0);

  // Repli quand le navigateur refuse l'ouverture automatique : le document est
  // conservé et proposé derrière une action explicite de l'utilisateur.
  const [documentPret, setDocumentPret] = useState<{ url: string; nombre: number } | null>(null);

  /* ── Référentiel ── */
  const chargerReferentiel = useCallback(async () => {
    setChargementRef(true);
    try {
      const token = localStorage.getItem('token');
      const reponse = await fetch(`${API_URL}/api/attestations/referentiel`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });

      if (reponse.status === 401) {
        effacerSession();
        message.error('Session expirée, veuillez vous reconnecter');
        window.location.href = '/login';
        return;
      }
      if (reponse.status === 403) {
        message.error(await motifRefus(reponse, "Vous n'êtes pas autorisé à générer des attestations."));
        return;
      }
      if (!reponse.ok) throw new Error(`Erreur HTTP ${reponse.status}`);

      const donnees: Referentiel & { success: boolean } = await reponse.json();
      setReferentiel(donnees);

      const enCours = (donnees.annees || []).find((a) => a.etat === 'en cour');
      setAnneeId((enCours || donnees.annees?.[0])?.id ?? null);
    } catch (e: any) {
      message.error(`Chargement du référentiel impossible : ${e?.message || 'erreur inconnue'}`);
    } finally {
      setChargementRef(false);
    }
  }, []);

  useEffect(() => {
    chargerReferentiel();
  }, [chargerReferentiel]);

  const libellePerimetre = useMemo(() => {
    const p = referentiel?.perimetre;
    if (!p) return null;
    const site = p.site_nom || `site ${p.site_id}`;
    const ecole = p.ecole_id === null ? 'toutes les écoles' : (p.ecole_nom || `école ${p.ecole_id}`);
    return `${site} · ${ecole}`;
  }, [referentiel]);

  /* ── Options dérivées du référentiel ── */
  const combinaisonsAnnee = useMemo(
    () => (referentiel?.combinaisons || []).filter((c) => c.annee_academique_id === anneeId),
    [referentiel, anneeId]
  );

  const filieres = useMemo(() => {
    const vues = new Map<number, Combinaison>();
    combinaisonsAnnee.forEach((c) => { if (!vues.has(c.filiere_id)) vues.set(c.filiere_id, c); });
    return Array.from(vues.values()).sort((a, b) => a.filiere_nom.localeCompare(b.filiere_nom, 'fr'));
  }, [combinaisonsAnnee]);

  const niveaux = useMemo(
    () => combinaisonsAnnee
      .filter((c) => c.filiere_id === filiereId)
      .sort((a, b) => a.niveau_libelle.localeCompare(b.niveau_libelle, 'fr')),
    [combinaisonsAnnee, filiereId]
  );

  // Toute rupture dans la sélection remet à zéro ce qui en dépend : on ne garde
  // jamais une liste d'étudiants issue d'une combinaison qui n'est plus celle affichée.
  const reinitialiserPopulation = () => {
    setPopulation([]);
    setContexte(null);
    setRecapitulatif(null);
    setSelection([]);
    setErreurPopulation(null);
    setNbGeneres(0);
    setDocumentPret(null);
  };

  useEffect(() => { setFiliereId(null); setNiveauId(null); setSessionId(null); reinitialiserPopulation(); }, [anneeId]);

  /* ── Sessions de jury de l'année affichée ── */
  const chargerSessions = useCallback(async () => {
    if (!anneeId) { setSessions([]); return; }
    setChargementSessions(true);
    const r = await appelAttestations<{ sessions: SessionJury[] }>(`/sessions?anneeAcademiqueId=${anneeId}`);
    setChargementSessions(false);
    if (r.ok) setSessions(r.body?.sessions || []);
    else setSessions([]);
  }, [anneeId]);

  useEffect(() => { chargerSessions(); }, [chargerSessions]);

  // École de la combinaison affichée : une session réservée à une autre école est grisée.
  const ecoleCombinaison = useMemo(
    () => combinaisonsAnnee.find((c) => c.filiere_id === filiereId && c.niveau_id === niveauId)?.ecole_id,
    [combinaisonsAnnee, filiereId, niveauId]
  );
  const sessionChoisie = useMemo(() => sessions.find((x) => x.id === sessionId) || null, [sessions, sessionId]);

  // Une session qui ne couvre plus la sélection (clôturée entre-temps, autre école) est retirée.
  useEffect(() => {
    if (sessionChoisie && !disponibilitePourGeneration(sessionChoisie, ecoleCombinaison).disponible) setSessionId(null);
    if (sessionId !== null && !sessionChoisie && !chargementSessions) setSessionId(null);
  }, [sessionChoisie, ecoleCombinaison, sessionId, chargementSessions]);
  useEffect(() => { setNiveauId(null); reinitialiserPopulation(); }, [filiereId]);
  useEffect(() => { reinitialiserPopulation(); }, [niveauId]);

  /* ── Étudiants éligibles ── */
  const chargerEligibles = useCallback(async () => {
    if (!anneeId || !filiereId || !niveauId) return;

    setChargementPopulation(true);
    setErreurPopulation(null);
    setSelection([]);
    try {
      const token = localStorage.getItem('token');
      const parametres = new URLSearchParams({
        anneeAcademiqueId: String(anneeId),
        filiereId: String(filiereId),
        niveauId: String(niveauId),
      });
      const reponse = await fetch(`${API_URL}/api/attestations/eligibles?${parametres}`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });

      if (reponse.status === 401) {
        effacerSession();
        message.error('Session expirée, veuillez vous reconnecter');
        window.location.href = '/login';
        return;
      }
      if (reponse.status === 403) {
        setErreurPopulation(await motifRefus(reponse, "Vous n'êtes pas autorisé à consulter cette population."));
        return;
      }

      const donnees = await reponse.json();
      if (!reponse.ok || donnees.success === false) {
        setErreurPopulation(donnees?.message || `Erreur HTTP ${reponse.status}`);
        return;
      }

      setPopulation(donnees.population || []);
      setContexte(donnees.contexte || null);
      setRecapitulatif(donnees.recapitulatif || null);
    } catch (e: any) {
      setErreurPopulation(`Chargement impossible : ${e?.message || 'erreur réseau'}`);
    } finally {
      setChargementPopulation(false);
    }
  }, [anneeId, filiereId, niveauId]);

  useEffect(() => {
    if (!anneeId || !filiereId || !niveauId) return;

    // La combinaison doit encore figurer dans le référentiel de l'année affichée.
    // Sans ce contrôle, changer de filière alors qu'un niveau est déjà choisi
    // déclencherait un chargement avec l'ancien niveau, le temps que la remise à
    // zéro en cascade se propage — et la liste affichée ne correspondrait pas aux
    // sélecteurs.
    const combinaisonValide = combinaisonsAnnee.some(
      (c) => c.filiere_id === filiereId && c.niveau_id === niveauId
    );
    if (!combinaisonValide) return;

    chargerEligibles();
  }, [anneeId, filiereId, niveauId, combinaisonsAnnee]);

  /* ── Sélection ── */
  const estSelectionnable = useCallback(
    (ligne: LigneEligibilite) =>
      ligne.statut_eligibilite === 'ELIGIBLE' ||
      (inclureDeroges && ligne.statut_eligibilite === 'ELIGIBLE_SOUS_RESERVE'),
    [inclureDeroges]
  );

  // Retirer les DÉROGÉ de la sélection dès que le commutateur est refermé : un
  // étudiant ne peut jamais rester sélectionné s'il n'est plus sélectionnable.
  useEffect(() => {
    setSelection((precedente) => {
      const conservees = precedente.filter((id) => {
        const ligne = population.find((l) => l.etudiant_id === id);
        return ligne ? estSelectionnable(ligne) : false;
      });
      return conservees.length === precedente.length ? precedente : conservees;
    });
  }, [inclureDeroges, population, estSelectionnable]);

  const selectionnables = useMemo(
    () => population.filter(estSelectionnable),
    [population, estSelectionnable]
  );

  const lignesAffichees = useMemo(() => {
    let lignes = population;

    if (filtreStatut !== 'tous') {
      lignes = lignes.filter((l) => l.statut_eligibilite === filtreStatut);
    }
    if (recherche.trim()) {
      const q = recherche.trim().toLowerCase();
      lignes = lignes.filter(
        (l) =>
          `${l.nom} ${l.prenoms}`.toLowerCase().includes(q) ||
          (l.matricule || '').toLowerCase().includes(q)
      );
    }
    return lignes;
  }, [population, filtreStatut, recherche]);

  const lotMax = referentiel?.lot_max ?? 300;
  const lots = useMemo(() => decouperEnLots(selection, lotMax), [selection, lotMax]);
  const depasseLePlafond = selection.length > lotMax;

  // Raison exacte pour laquelle la génération est impossible — affichée AU POINT
  // D'ACTION. Un bouton antd désactivé n'émet aucun retour au clic : sans ce
  // message, l'utilisateur constate seulement que « rien ne se passe ».
  const blocage = useMemo<string | null>(() => {
    if (!contexte) return null;
    if (selection.length > 0 && !sessionChoisie) {
      return 'Choisissez une session de jury ouverte : aucune attestation ne se génère sans session.';
    }
    if (selection.length > 0) return null;
    if (selectionnables.length > 0) return 'Sélectionnez au moins un étudiant éligible.';
    if ((recapitulatif?.sous_reserve || 0) > 0) {
      return `Aucun étudiant ADMIS dans cette population, mais ${recapitulatif?.sous_reserve} `
        + 'sous réserve (DÉROGÉ). Activez « Inclure les DÉROGÉ » pour pouvoir les sélectionner.';
    }
    if ((recapitulatif?.indeterminables || 0) === recapitulatif?.total && recapitulatif?.total) {
      return 'Aucun résultat n\'est établi pour cette population : les notes ne sont pas '
        + 'encore chargées en base. Aucune attestation ne peut être produite.';
    }
    return 'Aucun étudiant de cette population n\'est éligible à une attestation.';
  }, [contexte, selection, selectionnables, recapitulatif, sessionChoisie]);

  /* ── Prévisualisation d'un document ── */
  const previsualiser = async (ligne: LigneEligibilite) => {
    if (!contexte || apercuEnCours !== null) return;

    // Même règle que la génération : l'onglet s'ouvre pendant le geste utilisateur.
    const onglet = window.open('', '_blank');
    if (onglet) { onglet.document.write(HTML_PATIENCE); onglet.document.close(); }

    setApercuEnCours(ligne.etudiant_id);
    try {
      const token = localStorage.getItem('token');
      const parametres = new URLSearchParams({
        type: typeDocument,
        anneeAcademiqueId: String(contexte.annee_academique_id),
        filiereId: String(contexte.filiere_id),
        niveauId: String(contexte.niveau_id),
        etudiantId: String(ligne.etudiant_id),
        inclure_deroges: String(inclureDeroges),
        // L'aperçu imprime la session choisie, mais n'est jamais enregistré au registre.
        ...(sessionId ? { sessionJuryId: String(sessionId) } : {}),
      });

      // Jeton porté par l'en-tête Authorization plutôt que par `?token=` : rien
      // n'oblige à le faire transiter par une URL, qui serait retenue dans les
      // journaux d'accès HTTP (acquis du Lot 1).
      const reponse = await fetch(`${API_URL}/api/attestations/apercu?${parametres}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!reponse.ok) {
        if (onglet && !onglet.closed) onglet.close();
        await traiterEchec(reponse, 'Prévisualisation refusée');
        return;
      }

      const html = injecterBase(await reponse.text());
      if (!ecrireDansOnglet(onglet, html, 1)) {
        message.error("Impossible d'ouvrir l'aperçu. Autorisez les fenêtres surgissantes.");
      }
    } catch (e: any) {
      if (onglet && !onglet.closed) onglet.close();
      message.error(`Prévisualisation impossible : ${e?.message || 'erreur réseau'}`);
    } finally {
      setApercuEnCours(null);
    }
  };

  /* ── Remise du document à l'utilisateur ── */
  // Renvoie true seulement si le document a RÉELLEMENT été rendu. Aucun message de
  // succès n'est affiché sur la seule foi d'une réponse HTTP 200.
  const ecrireDansOnglet = (onglet: Window | null, html: string, nombre: number): boolean => {
    if (onglet && !onglet.closed) {
      onglet.document.open();
      onglet.document.write(html);
      onglet.document.close();
      return true;
    }
    // Le navigateur a refusé l'onglet (ou l'utilisateur l'a fermé). On ne contourne
    // pas sa protection : le document est conservé et proposé derrière un bouton,
    // dont le clic constituera un nouveau geste utilisateur accepté.
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    setDocumentPret({ url, nombre });
    return false;
  };

  const ouvrirDocumentConserve = () => {
    if (!documentPret) return;
    const onglet = window.open(documentPret.url, '_blank');
    if (!onglet) {
      message.error(
        "Le navigateur bloque encore l'ouverture. Autorisez les fenêtres surgissantes "
        + 'pour ce site, puis réessayez.'
      );
      return;
    }
    // L'URL est révoquée avec un délai : l'onglet doit avoir fini de charger.
    const url = documentPret.url;
    setDocumentPret(null);
    window.setTimeout(() => URL.revokeObjectURL(url), 120000);
  };

  /* ── Traitement explicite des réponses 400 / 401 / 403 / 409 ── */
  const traiterEchec = async (reponse: Response, titre: string) => {
    let corps: any = null;
    try {
      corps = await reponse.json();
    } catch {
      // Réponse non JSON : on s'en tient au code HTTP.
    }
    const messageServeur: string = corps?.message || `Erreur HTTP ${reponse.status}`;

    if (reponse.status === 401) {
      effacerSession();
      message.error('Session expirée, veuillez vous reconnecter');
      window.location.href = '/login';
      return;
    }

    if (reponse.status === 403) {
      modal.error({
        title: 'Action non autorisée',
        content: corps && !corps.roleRequis && corps.message
          ? corps.message
          : "Votre compte n'a pas le droit de générer des attestations. Cette opération est "
            + "réservée à la Scolarité et à l'administration.",
      });
      return;
    }

    if (reponse.status === 409 && Array.isArray(corps?.details?.refuses)) {
      const refuses: RefuseGeneration[] = corps.details.refuses;
      modal.error({
        title: 'Génération refusée',
        width: 680,
        content: (
          <div>
            <p style={{ marginTop: 0 }}>
              {messageServeur} Aucun document n'a été produit : le lot entier est bloqué dès
              qu'un étudiant sélectionné ne peut pas recevoir de document définitif.
            </p>
            <div style={{ maxHeight: 320, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8 }}>
              {refuses.map((r) => (
                <div
                  key={r.etudiant_id}
                  style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)' }}
                >
                  <Space size={8} wrap>
                    <Text strong>{r.nom}</Text>
                    {r.matricule && (
                      <Text type="secondary" style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}>
                        {r.matricule}
                      </Text>
                    )}
                    <StatusTag
                      label={REFUS_AFFICHAGE[r.statut]?.label || r.statut}
                      tone={REFUS_AFFICHAGE[r.statut]?.tone || 'neutral'}
                    />
                    {r.decision && <StatusTag label={r.decision} tone={tonDecision(r.decision)} />}
                  </Space>
                  {r.motif && (
                    <div style={{ color: 'var(--text-soft)', fontSize: 12, marginTop: 4 }}>{r.motif}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ),
      });
      return;
    }

    if (reponse.status === 400 && Array.isArray(corps?.details)) {
      modal.error({
        title: 'Demande invalide',
        content: (
          <div>
            <p style={{ marginTop: 0 }}>{messageServeur}</p>
            <ul style={{ paddingLeft: 18, margin: 0 }}>
              {corps.details.map((d: string, i: number) => <li key={i}>{d}</li>)}
            </ul>
          </div>
        ),
      });
      return;
    }

    if (Array.isArray(corps?.details?.manques)) {
      modal.error({
        title: titre,
        content: (
          <div>
            <p style={{ marginTop: 0 }}>{messageServeur}</p>
            <ul style={{ paddingLeft: 18, margin: 0 }}>
              {corps.details.manques.map((d: string, i: number) => <li key={i}>{d}</li>)}
            </ul>
          </div>
        ),
      });
      return;
    }

    modal.error({ title: titre, content: messageServeur });
  };

  /* ── Génération ── */
  const lancerGeneration = async (ids: number[]) => {
    if (generationEnCours || !contexte || ids.length === 0 || !sessionChoisie) return;

    // ⚠️ L'ONGLET EST OUVERT ICI, pas après la requête.
    // `window.open` appelé après un `await fetch` sort de la fenêtre d'activation
    // utilisateur (5 s dans Chrome) et le navigateur le bloque comme une fenêtre
    // publicitaire. On ouvre donc l'onglet pendant que le clic est encore « frais »,
    // on y affiche une page d'attente, puis on y écrit le document reçu. Aucune
    // protection du navigateur n'est contournée.
    const onglet = window.open('', '_blank');
    if (onglet) { onglet.document.write(HTML_PATIENCE); onglet.document.close(); }

    setGenerationEnCours(true);
    setDocumentPret(null);
    try {
      const token = localStorage.getItem('token');

      // Transport du jeton par le corps de la requête : c'est le mécanisme
      // compatible avec les formulaires POST retenu au Lot 1 (le backend le
      // recopie dans un en-tête, `req.query` n'étant pas mutable en Express 5).
      const reponse = await fetch(`${API_URL}/api/attestations/masse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          type: typeDocument,
          anneeAcademiqueId: contexte.annee_academique_id,
          filiereId: contexte.filiere_id,
          niveauId: contexte.niveau_id,
          etudiant_ids: ids,
          effectif_attendu: ids.length,
          confirmation: true,
          inclure_deroges: inclureDeroges,
          // Obligatoire : le serveur revérifie la session (périmètre, année, statut, école).
          session_jury_id: sessionChoisie.id,
        }),
      });

      if (!reponse.ok) {
        if (onglet && !onglet.closed) onglet.close();
        await traiterEchec(reponse, 'Génération impossible');
        return;
      }

      const html = await reponse.text();
      if (!html || !/<html/i.test(html)) {
        if (onglet && !onglet.closed) onglet.close();
        modal.error({
          title: 'Document non exploitable',
          content: 'Le serveur a répondu sans document imprimable. Aucune attestation n\'a été produite.',
        });
        return;
      }

      const rendu = ecrireDansOnglet(onglet, injecterBase(html), ids.length);

      // La sélection est consommée : les documents produits sortent de la liste à
      // générer. Cela donne le décompte des lots restants et empêche de relancer
      // deux fois le même lot par inadvertance.
      setSelection((precedente) => precedente.filter((id) => !ids.includes(id)));
      setNbGeneres((n) => n + ids.length);
      // Les documents sont au registre dès la réponse reçue (écriture validée avant envoi).
      setVersionRegistre((v) => v + 1);
      chargerSessions();

      // Succès annoncé seulement si le document a réellement été rendu.
      if (rendu) {
        message.success(
          `${ids.length} attestation${ids.length > 1 ? 's' : ''} ouverte${ids.length > 1 ? 's' : ''} `
          + `dans un nouvel onglet et enregistrée${ids.length > 1 ? 's' : ''} au registre `
          + `(session « ${sessionChoisie.intitule} »).`
        );
      }
    } catch (e: any) {
      if (onglet && !onglet.closed) onglet.close();
      // Erreur réseau ou délai d'attente : AUCUNE relance automatique. Le serveur
      // a pu traiter la demande sans que la réponse revienne — relancer à l'aveugle
      // produirait un second lot de documents.
      modal.warning({
        title: 'Génération interrompue',
        content:
          `La demande n'a pas abouti (${e?.message || 'erreur réseau'}). Aucune relance automatique `
          + "n'est effectuée : vérifiez si un onglet de documents s'est ouvert avant de relancer "
          + 'manuellement la génération.',
      });
    } finally {
      setGenerationEnCours(false);
    }
  };

  const confirmerGeneration = () => {
    if (!contexte || selection.length === 0) return;

    // Lot courant : la sélection entière si elle tient sous le plafond du backend,
    // sinon son premier lot. Le plafond n'est jamais contourné.
    const lotCourant = lots[0] || [];
    const libelleType =
      referentiel?.types_document.find((t) => t.code === typeDocument)?.libelle || typeDocument;
    const nbSousReserve = lotCourant.filter((id) => {
      const ligne = population.find((l) => l.etudiant_id === id);
      return ligne?.statut_eligibilite === 'ELIGIBLE_SOUS_RESERVE';
    }).length;

    modal.confirm({
      title: 'Confirmer la génération',
      width: 580,
      okText: `Générer ${lotCourant.length} document${lotCourant.length > 1 ? 's' : ''}`,
      cancelText: 'Annuler',
      icon: <PrinterOutlined style={{ color: 'var(--ink)' }} />,
      content: (
        <div style={{ paddingTop: 4 }}>
          <div
            style={{
              background: 'var(--surface-2)', border: '1px solid var(--border)',
              borderRadius: 10, padding: '12px 14px', marginBottom: 14,
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 2 }}>{libelleType}</div>
            <div style={{ color: 'var(--text-soft)', fontSize: 13 }}>
              {contexte.niveau} — {contexte.filiere}
              {contexte.filiere_sigle ? ` (${contexte.filiere_sigle})` : ''} — {contexte.annee_academique}
            </div>
            <div style={{ fontSize: 13, marginTop: 6 }}>
              Session de jury : <Text strong>{sessionChoisie?.intitule}</Text>
            </div>
            <Divider style={{ margin: '10px 0' }} />
            <div style={CHIFFRE}>
              <Text strong style={{ fontSize: 18 }}>{lotCourant.length}</Text>{' '}
              <Text>document{lotCourant.length > 1 ? 's' : ''} à produire</Text>
              {nbSousReserve > 0 && (
                <Text type="secondary"> — dont {nbSousReserve} sous réserve (DÉROGÉ)</Text>
              )}
            </div>
            {lots.length > 1 && (
              <div style={{ marginTop: 6, fontSize: 13, color: 'var(--warning)' }}>
                Lot 1 sur {lots.length} : {selection.length - lotCourant.length} étudiant
                {selection.length - lotCourant.length > 1 ? 's' : ''} resteront à générer ensuite.
              </div>
            )}
          </div>
          <Alert
            type="warning"
            showIcon
            message="Émission définitive"
            description={
              "Chaque document sera enregistré au registre sous sa référence, rattaché à cette "
              + "session, et ne pourra plus être modifié. Il n'est délivré qu'une seule attestation "
              + "par étudiant : relancer la génération dans la même session réimprime le même "
              + 'document à l\'identique.'
            }
          />
        </div>
      ),
      onOk: () => lancerGeneration(lotCourant),
    });
  };

  /* ── Colonnes ── */
  const colonnes: ColumnsType<LigneEligibilite> = [
    {
      title: 'Étudiant',
      key: 'etudiant',
      width: 250,
      render: (_, l) => (
        <div style={{ lineHeight: 1.35, maxWidth: 240 }}>
          <Tooltip title={`${l.nom} ${l.prenoms}`}>
            <div style={{ ...UNE_LIGNE, fontWeight: 600 }}>{l.nom}</div>
          </Tooltip>
          <div style={{ ...UNE_LIGNE, color: 'var(--text-soft)', fontSize: 12.5 }}>
            {l.prenoms}
            {l.groupe && (
              <Tooltip title={l.groupe}>
                <span style={{ opacity: 0.8 }}> · {groupeCourt(l.groupe)}</span>
              </Tooltip>
            )}
          </div>
        </div>
      ),
    },
    {
      title: 'Matricule',
      dataIndex: 'matricule',
      key: 'matricule',
      width: 170,
      render: (v: string | null) =>
        v
          ? (
            <Tooltip title={v}>
              <span
                style={{
                  ...UNE_LIGNE,
                  display: 'block',
                  maxWidth: 160,
                  fontFamily: 'ui-monospace, SFMono-Regular, monospace',
                  fontSize: 12,
                }}
              >
                {v}
              </span>
            </Tooltip>
          )
          : <Text type="secondary">—</Text>,
    },
    {
      title: 'Décision',
      key: 'decision',
      width: 120,
      render: (_, l) =>
        l.decision
          ? <StatusTag label={l.decision} tone={tonDecision(l.decision)} />
          : <Text type="secondary" style={{ fontSize: 12.5 }}>Non établie</Text>,
    },
    {
      title: 'Moyenne',
      key: 'moyenne',
      align: 'right',
      width: 96,
      render: (_, l) =>
        typeof l.moyenne_generale === 'number'
          ? <span style={CHIFFRE}>{l.moyenne_generale.toFixed(2)}</span>
          : <Text type="secondary">—</Text>,
    },
    {
      title: 'Crédits',
      key: 'credits',
      align: 'right',
      width: 96,
      render: (_, l) => {
        if (typeof l.credits_valides !== 'number' || typeof l.credits_total !== 'number') {
          return <Text type="secondary">—</Text>;
        }
        const complet = l.credits_valides >= l.credits_total && l.credits_total > 0;
        return (
          <span style={{ ...CHIFFRE, color: complet ? 'var(--success)' : undefined }}>
            {l.credits_valides} / {l.credits_total}
          </span>
        );
      },
    },
    {
      title: 'Éligibilité',
      key: 'statut',
      width: 130,
      render: (_, l) => {
        const affichage = STATUT_AFFICHAGE[l.statut_eligibilite];
        return <StatusTag label={affichage?.label || l.statut_eligibilite} tone={affichage?.tone || 'neutral'} />;
      },
    },
    {
      title: 'Observations',
      key: 'observations',
      width: 300,
      render: (_, l) => {
        const anomalies = l.diagnostic?.anomalies || [];
        if (anomalies.length === 0 && !l.motif) return <Text type="secondary">—</Text>;
        return (
          <div style={{ lineHeight: 1.4 }}>
            {anomalies.length > 0 && (
              <Space size={4} wrap style={{ marginBottom: l.motif ? 5 : 0 }}>
                {anomalies.map((a) => (
                  <StatusTag
                    key={a}
                    label={LIBELLE_ANOMALIE[a] || a}
                    tone={a === 'SOUTENANCE_NON_NOTEE' ? 'warning' : 'neutral'}
                    icon={a === 'SOUTENANCE_NON_NOTEE' ? <WarningOutlined /> : undefined}
                  />
                ))}
              </Space>
            )}
            {l.motif && (
              <Tooltip title={l.motif}>
                <div style={{ ...UNE_LIGNE, maxWidth: 290, color: 'var(--text-soft)', fontSize: 12 }}>
                  {l.motif}
                </div>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: '',
      key: 'apercu',
      align: 'center',
      width: 56,
      fixed: 'right',
      render: (_, l) => {
        const possible = estSelectionnable(l);
        return (
          <Tooltip
            title={possible
              ? 'Prévisualiser le document'
              : "Document indisponible : cet étudiant n'est pas éligible"}
          >
            <Button
              size="small"
              type="text"
              icon={<EyeOutlined />}
              disabled={!possible}
              loading={apercuEnCours === l.etudiant_id}
              onClick={() => previsualiser(l)}
            />
          </Tooltip>
        );
      },
    },
  ];

  /* ── Rendu ── */
  const selectionComplete = Boolean(anneeId && filiereId && niveauId);
  const optionsStatut = recapitulatif
    ? [
        { label: `Tous (${recapitulatif.total})`, value: 'tous' },
        { label: `Éligibles (${recapitulatif.eligibles})`, value: 'ELIGIBLE' },
        { label: `Sous réserve (${recapitulatif.sous_reserve})`, value: 'ELIGIBLE_SOUS_RESERVE' },
        { label: `Non éligibles (${recapitulatif.non_eligibles})`, value: 'NON_ELIGIBLE' },
        { label: `Indéterminables (${recapitulatif.indeterminables})`, value: 'INDETERMINABLE' },
      ]
    : [];

  return (
    <PageContainer
      title="Attestations en masse"
      description="Attestation de réussite et attestation d'authenticité — Licence 3, Licence 3 Pro, Master 2, Master 2 Pro."
      actions={onglet === 'generation' ? (
        <Button
          icon={<ReloadOutlined />}
          onClick={chargerEligibles}
          disabled={!selectionComplete || chargementPopulation}
          loading={chargementPopulation}
        >
          Actualiser
        </Button>
      ) : undefined}
    >
      {resumeDemandes?.administrateur && resumeDemandes.a_traiter_par_vous > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12, borderRadius: 10 }}
          message={`${resumeDemandes.a_traiter_par_vous} demande${resumeDemandes.a_traiter_par_vous > 1 ? 's' : ''} de rectification en attente de traitement`}
          action={<Button size="small" onClick={() => setOnglet('demandes')}>Voir les demandes</Button>}
        />
      )}

      <Tabs
        activeKey={onglet}
        onChange={(k) => setOnglet(k as typeof onglet)}
        items={[
          {
            key: 'generation',
            label: 'Génération',
            children: (
      <>
      <Alert
        type="info"
        showIcon
        banner
        style={{ marginBottom: 16, borderRadius: 10, border: '1px solid var(--border)' }}
        message={
          <span>
            <Text strong>Chaque attestation est émise dans une session de jury et inscrite au registre.</Text>{' '}
            Choisissez une session ouverte avant de générer : son intitulé figure sur l'attestation
            d'authenticité, et chaque document reçoit une référence unique, retrouvable dans l'onglet
            Registre. L'aperçu n'est jamais enregistré et porte la mention « DOCUMENT NON VALIDÉ ».
            Chaque attestation délivrée porte un QR code vérifiable sur myiipea.ci/verification-document.
          </span>
        }
      />

      {/* ── Étape 1 — Sélection ────────────────────────────────────────── */}
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[16, 16]} align="bottom">
          <Col xs={24} sm={12} lg={5}>
            <span style={ETIQUETTE}>Année académique</span>
            <Select
              style={{ width: '100%' }}
              placeholder="Année"
              loading={chargementRef}
              value={anneeId ?? undefined}
              onChange={setAnneeId}
              options={(referentiel?.annees || []).map((a) => ({
                value: a.id,
                label: a.etat === 'en cour' ? `${a.annee} — en cours` : a.annee,
              }))}
            />
          </Col>
          <Col xs={24} sm={12} lg={8}>
            <span style={ETIQUETTE}>Filière</span>
            <Select
              style={{ width: '100%' }}
              placeholder={filieres.length ? 'Rechercher une filière…' : 'Aucune filière concernée'}
              disabled={!anneeId || filieres.length === 0}
              value={filiereId ?? undefined}
              onChange={setFiliereId}
              showSearch
              optionFilterProp="label"
              options={filieres.map((c) => ({
                value: c.filiere_id,
                label: c.filiere_sigle ? `${c.filiere_nom} (${c.filiere_sigle})` : c.filiere_nom,
              }))}
            />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <span style={ETIQUETTE}>Niveau</span>
            <Select
              style={{ width: '100%' }}
              placeholder="Niveau"
              disabled={!filiereId || niveaux.length === 0}
              value={niveauId ?? undefined}
              onChange={setNiveauId}
              options={niveaux.map((c) => ({
                value: c.niveau_id,
                label: `${c.niveau_libelle} — ${c.effectif} inscrit${c.effectif > 1 ? 's' : ''}`,
              }))}
            />
          </Col>
          <Col xs={24} sm={12} lg={5}>
            <span style={ETIQUETTE}>Type de document</span>
            <Select
              style={{ width: '100%' }}
              value={typeDocument}
              onChange={setTypeDocument}
              options={(referentiel?.types_document || []).map((t) => ({
                value: t.code,
                label: t.libelle,
              }))}
            />
          </Col>
        </Row>

        {/* Session de jury — obligatoire pour générer ; reste affichée dans la barre d'action */}
        <Row gutter={[16, 8]} align="bottom" style={{ marginTop: 16 }}>
          <Col xs={24} lg={13}>
            <span style={ETIQUETTE}>Session de jury</span>
            <Select
              style={{ width: '100%' }}
              placeholder={!anneeId ? "Choisissez d'abord l'année" : sessions.length ? 'Choisir une session ouverte' : 'Aucune session pour cette année'}
              disabled={!anneeId}
              loading={chargementSessions}
              allowClear
              value={sessionId ?? undefined}
              onChange={(v) => setSessionId(v ?? null)}
              options={sessions.map((x) => {
                const d = disponibilitePourGeneration(x, ecoleCombinaison);
                const portee = x.ecole_id === null ? 'toutes écoles' : (x.ecole_nom || `école ${x.ecole_id}`);
                return {
                  value: x.id,
                  disabled: !d.disponible,
                  label: `${x.intitule} — ${portee}${d.raison ? ` (${d.raison})` : ''}`,
                };
              })}
            />
          </Col>
          <Col xs={24} lg={11}>
            <Space size={8} wrap>
              <Button onClick={() => setOnglet('sessions')}>Gérer les sessions</Button>
              {anneeId && !chargementSessions && !sessions.some((x) => x.statut === 'OUVERTE') && (
                <Text type="secondary" style={{ fontSize: 12.5 }}>Aucune session ouverte pour cette année.</Text>
              )}
            </Space>
          </Col>
        </Row>

        {referentiel && !contexte && (
          <div style={{ marginTop: 14, fontSize: 12.5, color: 'var(--text-soft)' }}>
            Parcours ouverts aux attestations : {referentiel.parcours_autorises.join(' · ')}.
            Seules les combinaisons comptant des étudiants inscrits sont proposées.
            {libellePerimetre && <> Périmètre : {libellePerimetre}.</>}
          </div>
        )}

        {referentiel && !chargementRef && referentiel.annees.length === 0 && (
          <Alert
            type="info"
            showIcon
            style={{ marginTop: 14 }}
            message={
              `Aucun étudiant inscrit en ${referentiel.parcours_autorises.join(', ')} `
              + `dans votre périmètre${libellePerimetre ? ` (${libellePerimetre})` : ''}.`
            }
          />
        )}
      </Card>

      {erreurPopulation && (
        <Alert type="error" showIcon message={erreurPopulation} style={{ marginBottom: 16 }} />
      )}

      {/* ── Document conservé après blocage du navigateur ──────────────── */}
      {documentPret && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Document prêt — ouverture bloquée par le navigateur"
          description={
            `Les ${documentPret.nombre} attestation${documentPret.nombre > 1 ? 's ont' : ' a'} bien été `
            + 'produite' + (documentPret.nombre > 1 ? 's' : '') + ', mais le navigateur a empêché '
            + "l'ouverture automatique de l'onglet. Utilisez le bouton ci-contre pour l'ouvrir."
          }
          action={
            <Button type="primary" icon={<ExportOutlined />} onClick={ouvrirDocumentConserve}>
              Ouvrir le document
            </Button>
          }
        />
      )}

      {/* ── Étape 2 — Synthèse ─────────────────────────────────────────── */}
      {selectionComplete && recapitulatif && recapitulatif.total > 0 && (
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
          <Col xs={12} lg={6}>
            <StatCard label="Inscrits" value={recapitulatif.total} tone="ink" icon={<TeamOutlined />} />
          </Col>
          <Col xs={12} lg={6}>
            <StatCard
              label="Éligibles"
              value={recapitulatif.eligibles}
              tone="success"
              icon={<SafetyCertificateOutlined />}
              hint="Décision ADMIS"
            />
          </Col>
          <Col xs={12} lg={6}>
            <StatCard
              label="Sous réserve"
              value={recapitulatif.sous_reserve}
              tone="warning"
              icon={<FileProtectOutlined />}
              hint="Décision DÉROGÉ"
            />
          </Col>
          <Col xs={12} lg={6}>
            <StatCard
              label="Résultat non établi"
              value={recapitulatif.indeterminables}
              tone="danger"
              icon={<QuestionCircleOutlined />}
              hint="Notes absentes en base"
            />
          </Col>
        </Row>
      )}

      {/* ── Étape 3 — Étudiants et génération ──────────────────────────── */}
      {selectionComplete && (
        <Card
          title={
            contexte ? (
              <div style={{ lineHeight: 1.3 }}>
                <div style={{ fontWeight: 700 }}>
                  {contexte.niveau} · {contexte.filiere_sigle || contexte.filiere}
                </div>
                <div style={{ fontWeight: 400, fontSize: 12.5, color: 'var(--text-soft)' }}>
                  {contexte.filiere} — {contexte.annee_academique}
                </div>
              </div>
            ) : 'Étudiants'
          }
          extra={
            <Space size={8}>
              <Switch
                size="small"
                checked={inclureDeroges}
                onChange={setInclureDeroges}
                id="inclure-deroges"
              />
              <Tooltip title="Les étudiants DÉROGÉ ne sont pas automatiquement admissibles : leur inclusion relève d'une décision de l'administration.">
                <label htmlFor="inclure-deroges" style={{ fontSize: 13, cursor: 'pointer' }}>
                  Inclure les DÉROGÉ
                </label>
              </Tooltip>
            </Space>
          }
        >
          {/* Barre d'action collante — reste visible avec plusieurs centaines de lignes */}
          <div style={BARRE_ACTION}>
            <Space size={10} wrap>
              <Button
                size="small"
                icon={<CheckSquareOutlined />}
                disabled={selectionnables.length === 0}
                onClick={() => setSelection(selectionnables.map((l) => l.etudiant_id))}
              >
                Tous les éligibles ({selectionnables.length})
              </Button>
              <Button
                size="small"
                icon={<BorderOutlined />}
                disabled={selection.length === 0}
                onClick={() => setSelection([])}
              >
                Aucun
              </Button>
              {nbGeneres > 0 && (
                <Text type="secondary" style={{ fontSize: 12.5, ...CHIFFRE }}>
                  {nbGeneres} document{nbGeneres > 1 ? 's' : ''} déjà généré{nbGeneres > 1 ? 's' : ''}
                </Text>
              )}
              {sessionChoisie
                ? <Tag color="blue" style={{ marginInlineEnd: 0 }}>Session : {sessionChoisie.intitule}</Tag>
                : <Tag color="orange" style={{ marginInlineEnd: 0 }}>Aucune session de jury choisie</Tag>}
            </Space>

            <Space size={14} wrap align="center">
              <div style={{ textAlign: 'right', lineHeight: 1.2 }}>
                <div style={{ fontSize: 20, fontWeight: 700, ...CHIFFRE }}>{selection.length}</div>
                <div style={{ fontSize: 11, color: 'var(--text-soft)', textTransform: 'uppercase', letterSpacing: '.04em' }}>
                  sélectionné{selection.length > 1 ? 's' : ''}
                </div>
              </div>
              <Tooltip title={blocage || (lots.length > 1 ? `Le premier lot de ${lotMax} documents sera généré` : '')}>
                <Button
                  type="primary"
                  size="large"
                  icon={<PrinterOutlined />}
                  loading={generationEnCours}
                  disabled={selection.length === 0 || generationEnCours || !sessionChoisie}
                  onClick={confirmerGeneration}
                >
                  {lots.length > 1
                    ? `Générer le lot 1/${lots.length}`
                    : 'Générer et imprimer'}
                </Button>
              </Tooltip>
            </Space>
          </div>

          {/* Raison du blocage, AU POINT D'ACTION — un bouton désactivé seul ne dit rien */}
          {blocage && !chargementPopulation && population.length > 0 && (
            <Alert
              type={selectionnables.length > 0 ? 'info' : 'warning'}
              showIcon
              style={{ marginBottom: 14 }}
              message={blocage}
            />
          )}

          {/* Plafond du backend : jamais contourné, traité par lots successifs */}
          {depasseLePlafond && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 14 }}
              message={`Sélection de ${selection.length} documents — le plafond par lot est de ${lotMax}.`}
              description={
                `La génération se fera en ${lots.length} lots successifs de ${lotMax} documents au plus. `
                + 'Chaque lot demande sa propre confirmation ; les étudiants générés sortent de la '
                + 'sélection au fur et à mesure.'
              }
            />
          )}

          <ConfigProvider theme={THEME_TABLEAU}>
          <DataTable<LigneEligibilite>
            columns={colonnes}
            dataSource={lignesAffichees}
            rowKey="etudiant_id"
            loading={chargementPopulation}
            size="small"
            sticky
            searchValue={recherche}
            searchPlaceholder="Nom ou matricule…"
            onSearchChange={setRecherche}
            emptyTitle="Aucun étudiant"
            emptyDescription="Aucun étudiant inscrit ne correspond à cette combinaison ou à ce filtre."
            pagination={{ defaultPageSize: 25, size: 'default' }}
            scroll={{ x: 1100 }}
            filters={
              optionsStatut.length > 0 ? (
                <Segmented
                  size="small"
                  value={filtreStatut}
                  onChange={(v) => setFiltreStatut(v as 'tous' | StatutEligibilite)}
                  options={optionsStatut}
                />
              ) : undefined
            }
            rowSelection={{
              selectedRowKeys: selection,
              preserveSelectedRowKeys: true,
              onChange: (cles) => setSelection(cles as number[]),
              // Les non-éligibles restent consultables, mais ne peuvent pas être
              // sélectionnés : aucun document incomplet ne peut être demandé.
              getCheckboxProps: (l) => ({ disabled: !estSelectionnable(l) }),
            }}
          />
          </ConfigProvider>
        </Card>
      )}

      {!selectionComplete && !chargementRef && (
        <Card>
          <div style={{ padding: '28px 0', textAlign: 'center', color: 'var(--text-soft)' }}>
            Choisissez une année académique, une filière et un niveau pour afficher les étudiants.
          </div>
        </Card>
      )}
      </>
            ),
          },
          {
            key: 'sessions',
            label: 'Sessions de jury',
            children: (
              <SessionsJury
                annees={referentiel?.annees || []}
                ecoles={referentiel?.ecoles || []}
                ecoleAgent={referentiel?.perimetre?.ecole_id ?? null}
                onSessionsModifiees={chargerSessions}
              />
            ),
          },
          {
            key: 'registre',
            label: 'Registre des attestations',
            children: <RegistreAttestations annees={referentiel?.annees || []} version={versionRegistre} onModification={apresOperationRegistre} />,
          },
          {
            key: 'demandes',
            label: (
              <Badge count={resumeDemandes?.en_attente || 0} size="small" offset={[8, -2]}>
                <span>Demandes</span>
              </Badge>
            ),
            children: <DemandesRectification version={versionDemandes} onModification={chargerResumeDemandes} />,
          },
        ]}
      />
    </PageContainer>
  );
};

export default AttestationsMasse;
