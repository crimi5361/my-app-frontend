// Colonnes du tableau « Listes transmises au ministère ».
// Le tri est fait côté serveur : chaque colonne triable porte la clé attendue par
// l'API (`tri`), dans `key`.
import { Tag, Tooltip } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { SortOrder } from 'antd/es/table/interface';
import { formaterDate, type CodeAnomalie, type ColonneTri, type LigneListe } from '../../../lib/listesMinistere';

export const COULEUR_ANOMALIE: Record<CodeAnomalie, string> = {
  identifiant_absent: 'red',
  identifiant_remplissage: 'volcano',
  identifiant_partage: 'orange',
  nom_absent: 'red',
  prenoms_absents: 'red',
  date_naissance_absente: 'gold',
  date_naissance_improbable: 'gold',
  lieu_naissance_absent: 'gold',
  site_dossier_incoherent: 'purple',
  niveau_autre_filiere: 'purple',
  code_ep_non_configure: 'default',
};

export const LIBELLE_COURT_ANOMALIE: Record<CodeAnomalie, string> = {
  identifiant_absent: 'IP absent',
  identifiant_remplissage: 'IP de remplissage',
  identifiant_partage: 'IP partagé',
  nom_absent: 'Nom absent',
  prenoms_absents: 'Prénoms absents',
  date_naissance_absente: 'Date absente',
  date_naissance_improbable: 'Date improbable',
  lieu_naissance_absent: 'Lieu absent',
  site_dossier_incoherent: 'Site incohérent',
  niveau_autre_filiere: 'Niveau / filière',
  code_ep_non_configure: 'CODE EP absent',
};

interface Options {
  tri: { colonne: ColonneTri; ordre: 'asc' | 'desc' } | null;
  afficherEcole: boolean;
  libelles: Partial<Record<CodeAnomalie, string>>;
}

export function construireColonnes({ tri, afficherEcole, libelles }: Options): ColumnsType<LigneListe> {
  const ordre = (cle: ColonneTri): SortOrder =>
    tri?.colonne === cle ? (tri.ordre === 'asc' ? 'ascend' : 'descend') : null;
  const triable = (cle: ColonneTri) => ({ key: cle, sorter: true, sortOrder: ordre(cle), sortDirections: ['ascend', 'descend'] as SortOrder[] });

  const colonnes: ColumnsType<LigneListe> = [
    { title: 'N°', dataIndex: 'numero', key: 'numero', width: 64, align: 'right' },
    {
      title: 'IDENT. PERM (IP)', dataIndex: 'identifiant_officiel', ...triable('identifiant'), width: 190,
      render: (v: string | null, l) => (
        <span style={{ whiteSpace: 'nowrap' }}>
          {v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : <Tag color="red">Absent</Tag>}
          {l.source_identifiant === 'code_unique' && (
            <Tooltip title="ip_ministere absent : code unique utilisé (règle officielle)">
              <Tag color="blue" style={{ marginLeft: 6 }}>code unique</Tag>
            </Tooltip>
          )}
        </span>
      ),
    },
    { title: 'NOM', dataIndex: 'nom', ...triable('nom') },
    { title: 'PRÉNOM(S)', dataIndex: 'prenoms', ...triable('prenoms') },
    {
      title: 'NÉ(E) LE', dataIndex: 'date_naissance', ...triable('date_naissance'), width: 110,
      render: (v: string | null) => formaterDate(v) || <Tag color="gold">Absente</Tag>,
    },
    {
      title: 'LIEU DE NAISSANCE', dataIndex: 'lieu_naissance', ...triable('lieu_naissance'),
      render: (v: string) => v || <Tag color="gold">Absent</Tag>,
    },
    {
      title: 'FILIÈRE', dataIndex: 'filiere_nom', ...triable('filiere'),
      render: (v: string, l) => <Tooltip title={v}>{l.filiere_sigle || v}</Tooltip>,
    },
    { title: 'NIVEAU', dataIndex: 'niveau_libelle', ...triable('niveau'), width: 120 },
  ];
  if (afficherEcole) {
    colonnes.push({ title: 'ÉCOLE', dataIndex: 'ecole_nom', ...triable('ecole') });
  }
  colonnes.push(
    {
      title: 'STATUT', dataIndex: 'statut_scolaire', key: 'statut', width: 120,
      render: (v: string) => <Tag color={v === 'Affecté' ? 'green' : 'default'}>{v}</Tag>,
    },
    {
      title: 'ANOMALIES', dataIndex: 'anomalies', key: 'anomalies',
      render: (codes: CodeAnomalie[]) => codes.length === 0 ? null : (
        <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 4 }}>
          {codes.map(c => (
            <Tooltip key={c} title={libelles[c] || c}>
              <Tag color={COULEUR_ANOMALIE[c]} style={{ marginInlineEnd: 0 }}>{LIBELLE_COURT_ANOMALIE[c] || c}</Tag>
            </Tooltip>
          ))}
        </span>
      ),
    },
  );
  return colonnes;
}
