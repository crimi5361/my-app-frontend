import { Navigate, Route, Routes } from "react-router-dom";
import { getDashboardRouteForRole } from "../../lib/access";

// Dashboard
import DashboardScolarite from "../../Pages/Dashboard/DashboardScolarite";
import DashboardComptabilite from "../../Pages/Dashboard/DashboardComptabilite";
import DashboardAdministrateur from "../../Pages/Dashboard/DashboardAdministrateur";
import DashboardFondateur from "../../Pages/Dashboard/DashboardFondateur";
import DashboardMoyensGeneraux from "../../Pages/Dashboard/DashboardMoyensGeneraux";
import Accessoires from "../../Pages/MoyensGeneraux/Accessoires";
import ReglesDistribution from "../../Pages/MoyensGeneraux/ReglesDistribution";
import DemandesSurplus from "../../Pages/MoyensGeneraux/DemandesSurplus";
import RecuRemiseConsolide from "../../Pages/MoyensGeneraux/RecuRemiseConsolide";
import Fournisseurs from "../../Pages/MoyensGeneraux/Fournisseurs";
import Commandes from "../../Pages/MoyensGeneraux/Commandes";
import Stock from "../../Pages/MoyensGeneraux/Stock";
import Distribution from "../../Pages/MoyensGeneraux/Distribution";
import RecuDistribution from "../../Pages/MoyensGeneraux/RecuDistribution";
import HistoriqueDistributions from "../../Pages/MoyensGeneraux/HistoriqueDistributions";
import SuiviDistributions from "../../Pages/MoyensGeneraux/SuiviDistributions";
import Transferts from "../../Pages/MoyensGeneraux/Transferts";

// Scolarité
import Statuts from "../../Pages/Scolarite/Statuts";
import Paiements from "../../Pages/Scolarite/Paiements";
import Statistique from "../../Pages/Gestion_academique/Statistique";
import Effectifs from "../../Pages/Gestion_academique/Effectifs";
import Annes_accademique from "../../Pages/Gestion_academique/Annes_accademique";
import Salles from "../../Pages/Gestion_academique/Salles";
import Niviaux from "../../Pages/Gestion_academique/Niviaux";
import Filieres from "../../Pages/Gestion_academique/Filieres";
import Ecoles from "../../Pages/Gestion_academique/Ecoles";
import Departements from "../../Pages/Gestion_academique/Departements";
import Sites from "../../Pages/Gestion_academique/Sites";
import EtablissementsOrigine from "../../Pages/Gestion_academique/EtablissementsOrigine";
import Classes from "../../Pages/Gestion_academique/Classes";
import GestionGroupes from "../../Pages/Gestion_academique/GestionGroupes";
import ProjectionGroupes from "../../Pages/Gestion_academique/ProjectionGroupes";

import Cartes from "../../Pages/Etudiant/Cartes";
import CartesEtudiantes from "../../Pages/Etudiant/CartesEtudiantes";
import Dossiers from "../../Pages/Etudiant/Dossiers";
import EffectifsEtudiant from "../../Pages/Etudiant/EffectifsEtudiant";
import InscriptionsEnAttente from "../../Pages/Etudiant/InscriptionsEnAttente";
import ListesMinistere from "../../Pages/Etudiant/ListesMinistere";
import NouvelleAdmission from "../../Pages/Etudiant/NouvelleAdmission";
import Reinscription from "../../Pages/Etudiant/Reinscription";
import Verification from "../../Pages/Etudiant/Verification";
import Maquettes from "../../Pages/Gestion_academique/Maquettes";
import GesEquivalences from "../../Pages/Gestion_academique/GesEquivalences";
import OrientationsReinscription from "../../Pages/Gestion_academique/OrientationsReinscription";
import Resultats from "../../Pages/Gestion_academique/Professeur";

import Parametres from "../../Pages/Parametres/Parametres";
import DossiersEnAttente from "../../Pages/Parametres/DossiersEnAttente";
import ExportComptesEtudiants from "../../Pages/Parametres/ExportComptesEtudiants";
import ProtectedRoute from "../ProtectedRoute";
import Permission_user from "../../Pages/Parametres/Permission_user";
import Etudiant from "../../Pages/Etudiant/Etudiant";
import DetailEtudiant from "../../Pages/Etudiant/DetailEtudiant";
import EffectuerPayement from "../../Pages/Scolarite/EffectuerPayement";
import DetailClasse from "../../Pages/Gestion_academique/DetailClasse";
import DetailGroupe from "../../Pages/Gestion_academique/DetailGroupe";
import ListePEC from "../../Pages/Dashboard/ListePEC";
import RecuEtudiant from "../../Pages/Scolarite/RecuEtudiant";
import ImpressionCombinee from "../../Pages/Scolarite/ImpressionCombinee";
import RecusGroupe from "../../Pages/Scolarite/RecusGroupe";
import PriseEnchargeTraiter from "../../Pages/Dashboard/PriseEnchargeTraiter";
import CertidicatScolarite from "../../Pages/Etudiant/CertidicatScolarite";
import CertificatFrequentation from "../../Pages/Etudiant/CertificatFrequentation";
import DashScolarite from "../../Pages/Etudiant/DashScolarite";
import DetailMaquette from "../../Pages/Gestion_academique/DetailMaquette";
import Evaluation from "../../Pages/Gestion_academique/Evaluation";
import Resultat from "../../Pages/Gestion_academique/Resultat";
import NouvelleNote from "../../Pages/Gestion_academique/NouvelleNote";
import Professeur from "../../Pages/Gestion_academique/Professeur";
import GesMemoire from "../../Pages/Gestion_academique/GesMemoire";
import AttestationsMasse from "../../Pages/Gestion_academique/AttestationsMasse";
import Diplomes from "../../Pages/Gestion_academique/Diplomes";

// Caisse - Importer les pages
import CaisseDashboard from "../../Pages/CAISSE/CaisseDashboard";
import Encaisser from "../../Pages/CAISSE/Encaisser";
import RechercheEtudiantCaisse from "../../Pages/CAISSE/RechercheEtudiantCaisse";
import PaiementsJour from "../../Pages/CAISSE/PaiementsJour";
import FermerCaisse from "../../Pages/CAISSE/FermerCaisse";
import SituationEtudiant from "../../Pages/CAISSE/SituationEtudiant";
import GestionKits from "../../Pages/CAISSE/GestionKits";
import SurplusEncaissement from "../../Pages/CAISSE/SurplusEncaissement";
import SupervisionCaisses from "../../Pages/Comptabilite/SupervisionCaisses";
import Depenses from "../../Pages/Comptabilite/Depenses";
import StatsResultat from "../../Pages/Gestion_academique/StatsResultat";
import UiKit from "../../Pages/Kit/UiKit";

const AppRoutes = () => {
  return (
    <Routes>
      {/* Ancien Dashboard générique retiré (2026-08-02) : un seul dashboard par métier
          désormais. Cette URL renvoie vers le Dashboard du rôle plutôt que de disparaître
          brutalement (liens/favoris existants, F5 sur une session déjà ouverte sur cette page). */}
      <Route path="/dashboard" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "dashboard"]}>
          <Navigate to={getDashboardRouteForRole(JSON.parse(localStorage.getItem("user") || "{}")?.role)} replace />
        </ProtectedRoute>
      } />

      {/* Dashboard Scolarité (Chantier 2) — vue académique uniquement, sans donnée financière */}
      <Route path="/dashboard/scolarite" element={
        <ProtectedRoute requiredPermission={["admin", "Etudiant", "Gestion_academique"]}>
          <DashboardScolarite />
        </ProtectedRoute>
      } />

      {/* Dashboard Comptabilité (Chantier 2) — vue financière consolidée de toutes les caisses */}
      <Route path="/dashboard/comptabilite" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite"]}>
          <DashboardComptabilite />
        </ProtectedRoute>
      } />

      {/* Dashboard Administrateur (Chantier 2) — agents, rôles, cloisonnement école, structure */}
      <Route path="/dashboard/administrateur" element={
        <ProtectedRoute requiredPermission={["admin"]}>
          <DashboardAdministrateur />
        </ProtectedRoute>
      } />

      {/* Dashboard Fondateur (Chantier 2) — pilotage stratégique global de l'institution */}
      <Route path="/dashboard/fondateur" element={
        <ProtectedRoute requiredPermission={["admin", "dashboard", "fondateur"]}>
          <DashboardFondateur />
        </ProtectedRoute>
      } />

      {/* Dashboard Moyens Généraux (Chantier 10) — stock et distribution des accessoires */}
      <Route path="/dashboard/moyensgeneraux" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <DashboardMoyensGeneraux />
        </ProtectedRoute>
      } />

      {/* Catalogue des accessoires (Chantier 10, sous-phase 4) */}
      <Route path="/moyens-generaux/accessoires" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <Accessoires />
        </ProtectedRoute>
      } />

      {/* Affectation des accessoires aux niveaux (Chantier Moyens Généraux, Phase 2B, 2026-08-19) */}
      <Route path="/moyens-generaux/regles-distribution" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <ReglesDistribution />
        </ProtectedRoute>
      } />

      {/* Accessoires supplémentaires payants (Chantier Moyens Généraux, Phase 2D, 2026-08-19) */}
      <Route path="/moyens-generaux/demandes-surplus" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <DemandesSurplus />
        </ProtectedRoute>
      } />

      {/* Reçu de remise consolidé (Chantier Moyens Généraux, Phase 2D — ajustements, 2026-08-19) */}
      <Route path="/moyens-generaux/recu-consolide/:etudiantId" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <RecuRemiseConsolide />
        </ProtectedRoute>
      } />

      {/* Fournisseurs (Chantier 10, sous-phase 5) */}
      <Route path="/moyens-generaux/fournisseurs" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <Fournisseurs />
        </ProtectedRoute>
      } />

      {/* Commandes fournisseurs (Chantier 10, sous-phase 6) */}
      <Route path="/moyens-generaux/commandes" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <Commandes />
        </ProtectedRoute>
      } />

      {/* Gestion du stock (Chantier 10, sous-phase 8) */}
      <Route path="/moyens-generaux/stock" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <Stock />
        </ProtectedRoute>
      } />

      {/* Distribution des accessoires (Chantier 10, sous-phase 9) */}
      <Route path="/moyens-generaux/distribution" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <Distribution />
        </ProtectedRoute>
      } />

      {/* Reçu de remise d'accessoires (Chantier 10, sous-phase 10) */}
      <Route path="/moyens-generaux/recu/:id" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <RecuDistribution />
        </ProtectedRoute>
      } />

      {/* Transferts d'accessoires entre sites (Chantier Moyens Généraux, Phase 2E, 2026-08-19) */}
      <Route path="/moyens-generaux/transferts" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <Transferts />
        </ProtectedRoute>
      } />

      {/* Historique des distributions (Chantier 10, sous-phase 11) */}
      <Route path="/moyens-generaux/historique" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <HistoriqueDistributions />
        </ProtectedRoute>
      } />

      {/* Chantier "Suivi des distributions" — Phase 2 frontend (2026-09-07) — page ISOLÉE,
          consomme uniquement GET /api/moyens-generaux/distribution/suivi (Phase 1), même garde
          que les autres pages Distribution ci-dessus (non modifiée). */}
      <Route path="/moyens-generaux/distribution/suivi" element={
        <ProtectedRoute requiredPermission={["admin", "moyens_generaux"]}>
          <SuiviDistributions />
        </ProtectedRoute>
      } />

      <Route path="/dashboard/ListePec" element={
        <ProtectedRoute requiredPermission={["admin", "fondateur"]}>
          <ListePEC />
        </ProtectedRoute>
      } />

      <Route path="/dashboard/PEC_traiter" element={
        <ProtectedRoute requiredPermission={["admin", "fondateur"]}>
          <PriseEnchargeTraiter />
        </ProtectedRoute>
      } />

      {/* Scolarité - accessible par comptabilite ET admin */}
      <Route path="/scolarite/statuts" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "scolarite"]}>
          <Statuts />
        </ProtectedRoute>
      } />
      
      <Route path="/scolarite/paiements" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "scolarite"]}>
          <Paiements />
        </ProtectedRoute>
      } />
      
      {/* Gestion académique - seulement admin */}
      <Route path="/Gestion_academique/Statistique" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique", "fondateur"]}>
          <Statistique />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Effectifs" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Effectifs />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Annes_accademique" element={
        <ProtectedRoute requiredPermission="admin">
          <Annes_accademique />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/Salles" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Salles />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Ecoles" element={
        <ProtectedRoute requiredPermission="admin">
          <Ecoles />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/EtablissementsOrigine" element={
        <ProtectedRoute requiredPermission="admin">
          <EtablissementsOrigine />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/Departements" element={
        <ProtectedRoute requiredPermission="admin">
          <Departements />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/Sites" element={
        <ProtectedRoute requiredPermission="admin">
          <Sites />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/Filieres" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Filieres />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/Niviaux" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Niviaux />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Classes" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Classes />
        </ProtectedRoute>
      } />

      {/* Groupe primaire — Gestion des groupes pédagogiques (Chantier 11). Sous-phase 4.5 :
          réservée à l'administrateur (requiredPermission="admin" seul, pas "Gestion_academique"
          qui est aussi accordé à scolarite). */}
      <Route path="/Gestion_academique/GestionGroupes" element={
        <ProtectedRoute requiredPermission="admin">
          <GestionGroupes />
        </ProtectedRoute>
      } />

      {/* Chantier "Projection des listes de classes prévisionnelles" (2026-09-05) — page ISOLÉE,
          n'affecte jamais les groupes réels ; même garde que GestionGroupes ci-dessus
          (requiredPermission="admin" seul), non modifiée par ce chantier. */}
      <Route path="/Gestion_academique/ProjectionGroupes" element={
        <ProtectedRoute requiredPermission="admin">
          <ProjectionGroupes />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/Maquettes" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Maquettes />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/DetailMaquette/:id" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <DetailMaquette />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Resultats" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Resultats />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Migrations" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <GesEquivalences />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/OrientationsReinscription" element={
        <ProtectedRoute requiredPermission="admin">
          <OrientationsReinscription />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/Memoires" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <GesMemoire />
        </ProtectedRoute>
      } />

      {/* Génération en masse des attestations (réussite / authenticité) — Licence 3, Licence 3
          Pro, Master 2, Master 2 Pro. Garde volontairement limitée à ["admin",
          "Gestion_academique"] : ce couple de jetons désigne exactement admin + scolarite dans
          PAGE_PERMISSIONS (lib/access.ts), donc la même population que le
          authorizeRoles('admin', 'scolarite') du backend (routes/attestation.routes.js). Le
          jeton "scolarite" serait trop large ici — il est aussi accordé à comptabilite, à qui
          le backend refuserait l'accès. */}
      <Route path="/Gestion_academique/Attestations" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <AttestationsMasse />
        </ProtectedRoute>
      } />

      {/* Gestion des diplômes — module distinct des attestations, même garde (admin + scolarite). */}
      <Route path="/Gestion_academique/Diplomes" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Diplomes />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/statistique_Resulat" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique", "fondateur"]}>
          <StatsResultat />
        </ProtectedRoute>
      } />

      <Route path="/Gestion_academique/Professeur" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Professeur />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/DetailClasse/:id" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <DetailClasse />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/DetailGroupe/:id" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <DetailGroupe />
        </ProtectedRoute>
      } />

      {/* Reçus de scolarité de tout un groupe, en un seul document (2026-11-10).
          Mêmes permissions que DetailGroupe, son unique point d'entrée : quiconque
          peut consulter le groupe peut en imprimer les reçus, et personne d'autre.
          La page réutilise le composant du reçu individuel — aucun second modèle. */}
      <Route path="/Gestion_academique/RecusGroupe/:id" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <RecusGroupe />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Groupe-Evaluation/:id" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Evaluation />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Groupe-Resultats/:id" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <Resultat />
        </ProtectedRoute>
      } />
      
      <Route path="/Gestion_academique/Groupe-NouvelleNote/:id" element={
        <ProtectedRoute requiredPermission={["admin", "Gestion_academique"]}>
          <NouvelleNote />
        </ProtectedRoute>
      } />

      {/* Étudiant - accessible par scolarite ET admin */}
      <Route path="/Etudiant/Nouvelle_Admission" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <NouvelleAdmission />
        </ProtectedRoute>
      } />
      
      <Route path="/Etudiant/Reinscription" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <Reinscription />
        </ProtectedRoute>
      } />

      <Route path="/Etudiant/Verification" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <Verification />
        </ProtectedRoute>
      } />
      
      <Route path="/Etudiant/Dossiers" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <Dossiers />
        </ProtectedRoute>
      } />
      
      <Route path="/Etudiant/Effectifs" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <EffectifsEtudiant />
        </ProtectedRoute>
      } />
      
      <Route path="/Etudiant/Cartes" element={
        <ProtectedRoute requiredPermission="admin">
          <Cartes />
        </ProtectedRoute>
      } />

      {/* Impression des cartes étudiantes (12/11/2026). Distincte de
          /Etudiant/Cartes ci-dessus, qui reste la liste et l'export Excel des
          photos et ne produit aucune carte. Réservé ADMIN. */}
      <Route path="/Etudiant/CartesEtudiantes" element={
        <ProtectedRoute requiredPermission="admin">
          <CartesEtudiantes />
        </ProtectedRoute>
      } />

      <Route path="/Etudiant/Inscriptions_En_Attente" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <InscriptionsEnAttente />
        </ProtectedRoute>
      } />

      <Route path="/Etudiant/Listes_Ministere" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <ListesMinistere />
        </ProtectedRoute>
      } />

      <Route path="/Etudiant/Listes_Etudiant" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <Etudiant />
        </ProtectedRoute>
      } />
      
      <Route path="/Etudiant/Details_Etudiant/:id" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant", "EtudiantArchivage"]}>
          <DetailEtudiant />
        </ProtectedRoute>
      } />
      
      <Route path="/Etudiant/Effectuer_Payement/:id" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <EffectuerPayement />
        </ProtectedRoute>
      } />
      
      <Route path="/Etudiant/Recu_Payement/:id" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant", "comptabilite", "caissier"]}>
          <RecuEtudiant />
        </ProtectedRoute>
      } />

      {/* Chantier "Impression reçu + certificats" (2026-09-21) — vue combinée additive, accessible
          depuis le bouton "Imprimer reçu + certificats" de /Etudiant/Recu_Payement/:id. Pas de lien
          dans le menu latéral (cf. demande). Mêmes rôles/jetons que le reçu ci-dessus — "Etudiant"
          est bien nécessaire ici : PAGE_PERMISSIONS['scolarite'] (src/lib/access.ts) ne contient
          pas la chaîne "scolarite" elle-même, seulement "Etudiant"/"Gestion_academique". */}
      <Route path="/Etudiant/ImpressionCombinee/:id" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant", "comptabilite", "caissier"]}>
          <ImpressionCombinee />
        </ProtectedRoute>
      } />

      <Route path="/Etudiant/Certificat_Scolarite/:id" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <CertidicatScolarite />
        </ProtectedRoute>
      } />

      <Route path="/Etudiant/Certificat_Frequentation/:id" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant"]}>
          <CertificatFrequentation />
        </ProtectedRoute>
      } />

      <Route path="/Etudiant/DashScolarite" element={
        <ProtectedRoute requiredPermission={["admin", "scolarite", "Etudiant", "fondateur"]}>
          <DashScolarite />
        </ProtectedRoute>
      } />

      {/* CAISSE - Nouveau module */}
      <Route path="/caisse/dashboard" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "caissier"]}>
          <CaisseDashboard />
        </ProtectedRoute>
      } />

      <Route path="/caisse/encaisser" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "caissier"]}>
          <Encaisser />
        </ProtectedRoute>
      } />

      <Route path="/caisse/recherche" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "caissier"]}>
          <RechercheEtudiantCaisse />
        </ProtectedRoute>
      } />

      <Route path="/caisse/situation-etudiant" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "caissier"]}>
          <SituationEtudiant />
        </ProtectedRoute>
      } />

      {/* Chantier Kit étudiant, Phase 2 (2026-08-21) : régularisation des étudiants déjà inscrits */}
      <Route path="/caisse/gestion-kits" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "caissier", "scolarite"]}>
          <GestionKits />
        </ProtectedRoute>
      } />

      {/* Surplus d'accessoires Moyens Généraux (Chantier Moyens Généraux, Phase 2D, 2026-08-19) */}
      <Route path="/caisse/surplus" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "caissier"]}>
          <SurplusEncaissement />
        </ProtectedRoute>
      } />

      <Route path="/caisse/paiements-jour" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "caissier"]}>
          <PaiementsJour />
        </ProtectedRoute>
      } />

      <Route path="/caisse/fermer" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite", "caissier"]}>
          <FermerCaisse />
        </ProtectedRoute>
      } />

      {/* Chantier Comptabilité — Priorité 1, points 2 et 3 : réservées à la comptabilité/admin
          (supervision et sorties d'argent, jamais le caissier). */}
      <Route path="/comptabilite/supervision-caisses" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite"]}>
          <SupervisionCaisses />
        </ProtectedRoute>
      } />
      <Route path="/comptabilite/depenses" element={
        <ProtectedRoute requiredPermission={["admin", "comptabilite"]}>
          <Depenses />
        </ProtectedRoute>
      } />


      {/* Paramètres - seulement admin */}
      <Route path="/Parametres/gestion_utilisateur" element={
        <ProtectedRoute requiredPermission={["admin", "Parametres"]}>
          <Parametres />
        </ProtectedRoute>
      } />
      
      {/* Réservé exclusivement à l'administrateur (pas "Parametres", contrairement aux autres
          pages de cette section) — voir demande explicite, sous-phase finale point 3. */}
      <Route path="/Parametres/dossiers_en_attente" element={
        <ProtectedRoute requiredPermission="admin">
          <DossiersEnAttente />
        </ProtectedRoute>
      } />

      {/* Chantier "Export des comptes étudiants par année académique" (2026-09-03), ouvert au
          fondateur (2026-09-09) — réutilise le jeton 'fondateur' déjà présent dans
          PAGE_PERMISSIONS.fondateur (lib/access.ts), aucune nouvelle permission créée. Les autres
          entrées de Paramètres (Gestion utilisateurs/permissions, Dossiers en attente) restent
          exclusivement admin, inchangées. */}
      <Route path="/Parametres/export_comptes_etudiants" element={
        <ProtectedRoute requiredPermission={["admin", "fondateur"]}>
          <ExportComptesEtudiants />
        </ProtectedRoute>
      } />

      <Route path="/Parametres/gestion_permission" element={
        <ProtectedRoute requiredPermission={["admin", "Parametres"]}>
          <Permission_user />
        </ProtectedRoute>
      } />

      {/* Page interne de validation visuelle Phase 0 — jamais dans le Sidemenu,
          accessible uniquement par URL directe (admin only). */}
      <Route path="/dev/ui-kit" element={
        <ProtectedRoute requiredPermission="admin">
          <UiKit />
        </ProtectedRoute>
      } />
    </Routes>
  );
};

export default AppRoutes;