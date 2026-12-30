// Barre de filtres cumulables : site (celui du compte, non modifiable), école, filière,
// niveau, année académique et statut d'affectation.
// Les choix proposés viennent du référentiel du backend, déjà limité au périmètre de
// l'agent : une valeur n'y figure que si elle porte des inscrits.
import { Segmented, Select, Tag } from 'antd';
import {
  STATUT_AFFECTE, STATUT_NON_AFFECTE, STATUT_TOUS,
  type FiltresListes as Filtres, type ReferentielFiltres, type StatutFiltre,
} from '../../../lib/listesMinistere';

interface Props {
  referentiel: ReferentielFiltres | null;
  filtres: Filtres;
  onChange: (modif: Partial<Filtres>) => void;
  onAnneeChange: (anneeId: number) => void;
  chargement: boolean;
}

const largeur = (px: number) => ({ width: px });

const FiltresListes = ({ referentiel, filtres, onChange, onAnneeChange, chargement }: Props) => {
  const ecoleImposee = referentiel?.perimetre.ecole_id ?? null;
  const filieres = (referentiel?.filieres ?? []).filter(f => !filtres.ecole_id || f.ecole_id === filtres.ecole_id);
  const niveaux = (referentiel?.niveaux ?? []).filter(n =>
    filtres.filiere_id ? n.filiere_ids.includes(filtres.filiere_id)
      : !filtres.ecole_id || n.filiere_ids.some(id => filieres.some(f => f.id === id)));
  const effectifStatut = (valeur: string) => referentiel?.statuts.find(s => s.valeur === valeur)?.effectif ?? 0;
  const totalStatuts = (referentiel?.statuts ?? []).reduce((s, x) => s + x.effectif, 0);
  // Effectif affiché à côté de chaque choix : celui du statut sélectionné.
  const compte = (o: { effectif: number; effectif_affectes: number }) =>
    filtres.statut === STATUT_AFFECTE ? o.effectif_affectes
      : filtres.statut === STATUT_NON_AFFECTE ? o.effectif - o.effectif_affectes : o.effectif;

  return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }} data-testid="filtres-listes">
      <Tag color="geekblue" style={{ padding: '4px 10px', fontSize: 13 }}>
        Site : {referentiel?.perimetre.site_nom ?? '…'}
      </Tag>
      <Select
        aria-label="Année académique"
        placeholder="Année académique"
        style={largeur(170)}
        loading={chargement}
        value={filtres.annee_academique_id ?? undefined}
        onChange={(v: number) => onAnneeChange(v)}
        options={(referentiel?.annees ?? []).map(a => ({ value: a.id, label: `${a.annee}${a.en_cours ? ' (en cours)' : ''}` }))}
      />
      <Select
        aria-label="École"
        placeholder="Toutes les écoles"
        allowClear={ecoleImposee === null}
        disabled={ecoleImposee !== null}
        style={largeur(220)}
        value={filtres.ecole_id ?? undefined}
        onChange={(v?: number) => onChange({ ecole_id: v ?? null, filiere_id: null, niveau: null })}
        options={(referentiel?.ecoles ?? []).map(e => ({ value: e.id, label: `${e.nom} (${compte(e)})` }))}
      />
      <Select
        aria-label="Filière"
        placeholder="Toutes les filières"
        allowClear
        showSearch
        optionFilterProp="label"
        style={largeur(300)}
        value={filtres.filiere_id ?? undefined}
        onChange={(v?: number) => onChange({ filiere_id: v ?? null, niveau: null })}
        options={filieres.map(f => ({ value: f.id, label: `${f.sigle ? `${f.sigle} — ` : ''}${f.nom} (${compte(f)})` }))}
      />
      <Select
        aria-label="Niveau"
        placeholder="Tous les niveaux"
        allowClear
        style={largeur(180)}
        value={filtres.niveau ?? undefined}
        onChange={(v?: string) => onChange({ niveau: v ?? null })}
        options={niveaux.map(n => ({ value: n.libelle, label: n.libelle }))}
      />
      <Segmented<StatutFiltre>
        aria-label="Statut d'affectation"
        value={filtres.statut}
        onChange={(v) => onChange({ statut: v })}
        options={[
          { value: STATUT_AFFECTE, label: `Affectés (${effectifStatut(STATUT_AFFECTE)})` },
          { value: STATUT_NON_AFFECTE, label: `Non affectés (${effectifStatut(STATUT_NON_AFFECTE)})` },
          { value: STATUT_TOUS, label: `Tous (${totalStatuts})` },
        ]}
      />
    </div>
  );
};

export default FiltresListes;
