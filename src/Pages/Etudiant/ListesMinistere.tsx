// Étudiant / Listes Ministère / Listes transmises au ministère.
//
// Consultation et export .xlsx (au modèle ministériel) des étudiants d'une année,
// filtrés par école, filière, niveau et statut d'affectation (« Affecté » par défaut).
// Tout est calculé par le backend (/api/listes-ministere) : filtres, recherche, tri,
// pagination, anomalies. L'export reçoit exactement les mêmes filtres que le tableau.
//
// IDENT. PERM (IP) = ip_ministere, sinon code_unique (règle officielle appliquée par le
// backend). Un identifiant absent n'est jamais inventé : il est signalé comme anomalie.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, App, Button, Checkbox, Collapse, Input, Space, Table, Tag, Tooltip } from 'antd';
import type { TablePaginationConfig } from 'antd/es/table';
import type { FilterValue, SorterResult } from 'antd/es/table/interface';
import { AlertOutlined, FileExcelOutlined, OrderedListOutlined, SearchOutlined, TeamOutlined, SwapOutlined } from '@ant-design/icons';
import PageHeader from '../../Components/PageHeader/PageHeader';
import PageContainer from '../../Components/ui/PageContainer';
import StatCard from '../../Components/ui/StatCard';
import DataTable from '../../Components/ui/DataTable';
import FiltresListes from './listesMinistere/FiltresListes';
import { COULEUR_ANOMALIE, construireColonnes } from './listesMinistere/colonnes';
import {
  STATUT_AFFECTE, getListe, getReferentielFiltres, telechargerExport,
  type CodeAnomalie, type ColonneTri, type FiltresListes as Filtres, type LigneListe,
  type PageListe, type ReferentielFiltres,
} from '../../lib/listesMinistere';

const FILTRES_INITIAUX: Filtres = {
  annee_academique_id: null, ecole_id: null, filiere_id: null, niveau: null, statut: STATUT_AFFECTE, search: '',
};
const COLONNES_TRIABLES: ColonneTri[] = ['nom', 'prenoms', 'identifiant', 'date_naissance', 'lieu_naissance', 'filiere', 'niveau', 'ecole'];

const ListesMinistereContenu = () => {
  const { message, modal } = App.useApp();
  const [referentiel, setReferentiel] = useState<ReferentielFiltres | null>(null);
  const [chargementRef, setChargementRef] = useState(false);
  const [filtres, setFiltres] = useState<Filtres>(FILTRES_INITIAUX);
  const [recherche, setRecherche] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [tri, setTri] = useState<{ colonne: ColonneTri; ordre: 'asc' | 'desc' } | null>(null);
  const [resultat, setResultat] = useState<PageListe | null>(null);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [inclureAnomalies, setInclureAnomalies] = useState(false);
  const [export_, setExport] = useState(false);
  const requete = useRef(0);

  // Référentiel : au chargement (année en cours du site), puis à chaque changement d'année.
  const chargerReferentiel = useCallback(async (anneeId?: number | null) => {
    setChargementRef(true);
    try {
      const r = await getReferentielFiltres(anneeId);
      setReferentiel(r);
      setFiltres(f => {
        const filiereOk = f.filiere_id && r.filieres.some(x => x.id === f.filiere_id) ? f.filiere_id : null;
        const niveauOk = f.niveau && r.niveaux.some(n => n.libelle === f.niveau) ? f.niveau : null;
        return {
          ...f,
          annee_academique_id: r.annee_academique_id,
          // Agent restreint à une école : l'école est imposée par le périmètre.
          ecole_id: r.perimetre.ecole_id ?? (f.ecole_id && r.ecoles.some(e => e.id === f.ecole_id) ? f.ecole_id : null),
          filiere_id: filiereOk,
          niveau: niveauOk,
        };
      });
    } catch (e) {
      setErreur(e instanceof Error ? e.message : 'Erreur lors du chargement des filtres');
    } finally {
      setChargementRef(false);
    }
  }, []);

  useEffect(() => { chargerReferentiel(); }, [chargerReferentiel]);

  // Recherche : appliquée 400 ms après la dernière frappe.
  useEffect(() => {
    const t = setTimeout(() => {
      setFiltres(f => (f.search === recherche ? f : { ...f, search: recherche }));
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [recherche]);

  // Liste : rechargée à chaque changement de filtre, de page ou de tri. Seule la
  // réponse de la DERNIÈRE requête est affichée (frappes rapides, filtres enchaînés).
  useEffect(() => {
    if (!filtres.annee_academique_id) return;
    const numero = ++requete.current;
    setChargement(true);
    setErreur(null);
    getListe(filtres, page, limit, tri)
      .then(r => { if (numero === requete.current) setResultat(r); })
      .catch(e => { if (numero === requete.current) setErreur(e instanceof Error ? e.message : 'Erreur lors du chargement'); })
      .finally(() => { if (numero === requete.current) setChargement(false); });
  }, [filtres, page, limit, tri]);

  const modifierFiltres = (modif: Partial<Filtres>) => { setFiltres(f => ({ ...f, ...modif })); setPage(1); };
  const changerAnnee = (anneeId: number) => { setPage(1); chargerReferentiel(anneeId); };

  const surChangementTableau = (
    pagination: TablePaginationConfig,
    _f: Record<string, FilterValue | null>,
    sorter: SorterResult<LigneListe> | SorterResult<LigneListe>[],
  ) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    const colonne = s?.order && COLONNES_TRIABLES.includes(s.columnKey as ColonneTri) ? (s.columnKey as ColonneTri) : null;
    const nouveauTri = colonne ? { colonne, ordre: s.order === 'descend' ? 'desc' as const : 'asc' as const } : null;
    const triChange = JSON.stringify(nouveauTri) !== JSON.stringify(tri);
    setTri(nouveauTri);
    const nouvelleLimite = pagination.pageSize ?? limit;
    setLimit(nouvelleLimite);
    setPage(triChange || nouvelleLimite !== limit ? 1 : (pagination.current ?? 1));
  };

  const libelles = useMemo<Partial<Record<CodeAnomalie, string>>>(() => referentiel?.anomalies_libelles ?? {}, [referentiel]);
  const colonnes = useMemo(
    () => construireColonnes({ tri, afficherEcole: !filtres.ecole_id, libelles }),
    [tri, filtres.ecole_id, libelles],
  );

  const effectifs = resultat?.effectifs;
  const anomalies = Object.entries(effectifs?.anomalies ?? {}) as [CodeAnomalie, number][];
  const codeEpAbsent = resultat ? !resultat.entete.code_ep_configure : false;

  const lancerExport = async () => {
    setExport(true);
    try {
      const nom = await telechargerExport(filtres, inclureAnomalies);
      message.success(`Export téléchargé : ${nom}`);
    } catch (e) {
      message.error(e instanceof Error ? e.message : "Erreur lors de l'export");
    } finally {
      setExport(false);
    }
  };

  const demanderExport = () => {
    if (!effectifs || effectifs.total === 0) {
      message.warning('Aucun étudiant à exporter pour ces filtres.');
      return;
    }
    if (effectifs.lignes_avec_anomalie === 0 && !codeEpAbsent) { lancerExport(); return; }
    modal.confirm({
      title: 'Exporter malgré les anomalies ?',
      width: 560,
      content: (
        <div>
          <p>
            {effectifs.total} étudiant(s) sur {effectifs.listes.length} liste(s).
            {' '}{effectifs.lignes_avec_anomalie} ligne(s) présentent au moins une anomalie : elles sont exportées
            telles quelles, sans correction ni identifiant inventé.
          </p>
          {codeEpAbsent && <p>Le CODE EP n'est pas configuré : la cellule correspondante restera vide.</p>}
          <p>
            {inclureAnomalies
              ? 'La feuille interne ANOMALIES sera ajoutée au fichier.'
              : 'Le détail des anomalies n’est pas inclus dans le fichier (case « Inclure la feuille ANOMALIES » décochée).'}
          </p>
        </div>
      ),
      okText: 'Exporter',
      cancelText: 'Annuler',
      onOk: lancerExport,
    });
  };

  return (
    <>
      <PageHeader />
      <PageContainer
        title="Listes transmises au ministère"
        description="Étudiants inscrits par filière et niveau, au format du modèle ministériel. IDENT. PERM (IP) = identifiant ministère, à défaut code unique."
        actions={(
          <Space wrap>
            <Checkbox checked={inclureAnomalies} onChange={e => setInclureAnomalies(e.target.checked)}>
              Inclure la feuille ANOMALIES (interne)
            </Checkbox>
            <Button
              type="primary"
              icon={<FileExcelOutlined />}
              loading={export_}
              disabled={!effectifs || effectifs.total === 0}
              onClick={demanderExport}
            >
              Exporter (.xlsx)
            </Button>
          </Space>
        )}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 16, marginBottom: 20 }}>
          <StatCard label="Étudiants (filtres actuels)" value={effectifs?.total ?? '—'} icon={<TeamOutlined />} tone="info" />
          <StatCard label="Listes (filière × niveau)" value={effectifs?.listes.length ?? '—'} icon={<OrderedListOutlined />} tone="gold" hint="Une feuille Excel par liste" />
          <StatCard label="IP pris du code unique" value={effectifs?.repli_code_unique ?? '—'} icon={<SwapOutlined />} tone="ink" hint="ip_ministere absent" />
          <StatCard label="Lignes avec anomalie" value={effectifs?.lignes_avec_anomalie ?? '—'} icon={<AlertOutlined />} tone={effectifs?.lignes_avec_anomalie ? 'warning' : 'success'} />
        </div>

        {erreur && <Alert type="error" showIcon message={erreur} style={{ marginBottom: 16 }} />}
        {codeEpAbsent && (
          <Alert
            type="warning" showIcon style={{ marginBottom: 16 }}
            message="CODE EP non configuré"
            description="La cellule CODE EP de l'en-tête restera vide dans l'export. Elle se renseigne par la variable MINISTERE_CODE_EP du serveur."
          />
        )}
        {anomalies.filter(([c]) => c !== 'code_ep_non_configure').length > 0 && (
          <Alert
            type="warning" showIcon style={{ marginBottom: 16 }}
            message="Anomalies détectées (affichées pour contrôle, jamais corrigées automatiquement)"
            description={(
              <Space wrap size={[6, 6]}>
                {anomalies.filter(([c]) => c !== 'code_ep_non_configure').map(([code, n]) => (
                  <Tooltip key={code} title={libelles[code] || code}>
                    <Tag color={COULEUR_ANOMALIE[code]}>{libelles[code] || code} : {n}</Tag>
                  </Tooltip>
                ))}
              </Space>
            )}
          />
        )}

        {effectifs && effectifs.listes.length > 0 && (
          <Collapse
            size="small"
            style={{ marginBottom: 16 }}
            items={[{
              key: 'listes',
              label: `Effectifs par liste (${effectifs.listes.length})`,
              children: (
                <Table
                  size="small"
                  rowKey={l => `${l.filiere_id}|${l.niveau_libelle}`}
                  dataSource={effectifs.listes}
                  pagination={false}
                  scroll={{ y: 280 }}
                  columns={[
                    { title: 'Filière', dataIndex: 'filiere_nom' },
                    { title: 'Niveau', dataIndex: 'niveau_libelle', width: 140 },
                    { title: 'École', dataIndex: 'ecole_nom', width: 220 },
                    { title: 'Effectif', dataIndex: 'effectif', width: 100, align: 'right' },
                  ]}
                />
              ),
            }]}
          />
        )}

        <DataTable<LigneListe>
          columns={colonnes}
          dataSource={resultat?.data ?? []}
          rowKey="id"
          loading={chargement || chargementRef}
          size="small"
          filters={(
            <>
              <Input
                allowClear
                prefix={<SearchOutlined style={{ color: 'var(--text-soft)' }} />}
                placeholder="Nom, prénoms, IP, code unique, matricule…"
                value={recherche}
                onChange={e => setRecherche(e.target.value)}
                style={{ width: 300 }}
                aria-label="Recherche"
              />
              <FiltresListes
                referentiel={referentiel}
                filtres={filtres}
                onChange={modifierFiltres}
                onAnneeChange={changerAnnee}
                chargement={chargementRef}
              />
            </>
          )}
          pagination={{
            current: page,
            pageSize: limit,
            total: resultat?.pagination.total ?? 0,
            pageSizeOptions: ['20', '50', '100', '200'],
          }}
          onChange={surChangementTableau}
          emptyTitle="Aucun étudiant"
          emptyDescription="Aucun étudiant ne correspond à ces filtres."
          sticky
        />
      </PageContainer>
    </>
  );
};

// Enveloppe <App> : sous React 19, `message` et `Modal.confirm` statiques d'antd
// n'affichent rien. Le contexte fourni ici les rend visibles (même schéma que
// CaisseDashboard, CartesEtudiantes…).
const ListesMinistere = () => (
  <App>
    <ListesMinistereContenu />
  </App>
);

export default ListesMinistere;
