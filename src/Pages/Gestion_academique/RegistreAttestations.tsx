// Registre des attestations délivrées (phase 2) — consultation seule.
//
// Onglet de la page « Attestations en masse » (dans son <App>). Le backend borne la
// recherche au périmètre de l'agent (site du jeton, et école s'il y est restreint) ; une
// référence hors périmètre répond comme une référence inconnue.
//
// Filtres : une liste ou une croix d'effacement s'applique IMMÉDIATEMENT ; un champ texte
// s'applique sur Entrée, sur le bouton, ou après une courte pause de saisie. Tout changement
// de critère ramène à la page 1. La pagination, le tri et le total sont tenus par le serveur
// (contrat de GET /registre dans services/registreAttestations.service.js) ; les listes sont
// alimentées par GET /registre/options (valeurs réellement présentes au registre).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Input, Select, Space, Typography } from 'antd';
import { FileSearchOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColumnsType, TableProps } from 'antd/es/table';
import type { SorterResult } from 'antd/es/table/interface';
import Card from '../../Components/ui/Card';
import DataTable from '../../Components/ui/DataTable';
import StatusTag from '../../Components/ui/StatusTag';
import {
  appelAttestations, LIBELLE_STATUT_SESSION, requeteRegistre,
  type DocumentRegistre, type FiltresRegistre, type OptionsRegistre, type ReponseRegistre, type StatutDocument, type TriRegistre,
} from '../../lib/attestations';
import FicheDocument from './FicheDocument';

const { Text } = Typography;
const dateHeure = (v: string | null) => (v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const STATUT_DOC: Record<string, { label: string; tone: 'success' | 'danger' | 'warning' }> = {
  delivre: { label: 'En vigueur', tone: 'success' },
  annule: { label: 'Annulé', tone: 'danger' },
  remplace: { label: 'Remplacé', tone: 'warning' },
};
const TAILLE_DEFAUT = 20;
const DELAI_SAISIE_MS = 400;

interface Props {
  /** Repli si les options du registre ne peuvent être chargées. */
  annees: { id: number; annee: string }[];
  /** Change après chaque génération réussie : la liste et les options sont rechargées. */
  version: number;
  /** Prévient la page d'une opération (notification des demandes à recalculer). */
  onModification?: () => void;
}

type Textes = { reference: string; etudiant: string };
const TEXTES_VIDES: Textes = { reference: '', etudiant: '' };

const RegistreAttestations = ({ annees, version, onModification }: Props) => {
  const { message } = App.useApp();
  // Saisie en cours des champs texte, et critères APPLIQUÉS (ceux de la dernière requête).
  const [textes, setTextes] = useState<Textes>(TEXTES_VIDES);
  const [criteres, setCriteres] = useState<FiltresRegistre>({});
  const [page, setPage] = useState(1);
  const [taille, setTaille] = useState(TAILLE_DEFAUT);
  const [tri, setTri] = useState<{ tri: TriRegistre; ordre: 'asc' | 'desc' }>({ tri: 'emis_le', ordre: 'desc' });
  const [options, setOptions] = useState<OptionsRegistre | null>(null);
  const [documents, setDocuments] = useState<DocumentRegistre[]>([]);
  const [total, setTotal] = useState(0);
  const [chargement, setChargement] = useState(false);
  const [ficheRef, setFicheRef] = useState<string | null>(null);
  const [rafraichir, setRafraichir] = useState(0);
  // Seule la réponse de la DERNIÈRE requête est affichée (une réponse lente plus ancienne
  // ne doit jamais écraser un résultat plus récent).
  const derniereRequete = useRef(0);

  /** Applique de nouveaux critères : toujours un retour à la page 1. */
  const appliquer = useCallback((modif: Partial<FiltresRegistre>) => {
    setCriteres((c) => ({ ...c, ...modif }));
    setPage(1);
  }, []);

  const chargerOptions = useCallback(async () => {
    const r = await appelAttestations<OptionsRegistre>('/registre/options');
    if (r.ok && r.body) setOptions(r.body);
  }, []);
  useEffect(() => { chargerOptions(); }, [chargerOptions, version]);

  useEffect(() => {
    const numero = ++derniereRequete.current;
    setChargement(true);
    const q = requeteRegistre(criteres, { page, taille, tri: tri.tri, ordre: tri.ordre });
    appelAttestations<ReponseRegistre & { message?: string }>(`/registre?${q}`).then((r) => {
      if (numero !== derniereRequete.current) return;
      setChargement(false);
      if (!r.ok) { message.error(r.body?.message || `Recherche impossible (${r.status})`); return; }
      setDocuments(r.body?.documents || []);
      setTotal(r.body?.total || 0);
      // Page devenue hors limites (documents annulés entre-temps…) : dernière page existante.
      if (r.body && r.body.pages > 0 && page > r.body.pages) setPage(r.body.pages);
    }).catch((e) => {
      if (numero !== derniereRequete.current) return;
      setChargement(false);
      message.error(`Recherche impossible : ${e?.message || 'erreur réseau'}`);
    });
  }, [criteres, page, taille, tri, version, rafraichir, message]);

  // Champs texte : appliqués après une pause de saisie (une croix vide le champ → appliqué).
  useEffect(() => {
    const reference = textes.reference.trim();
    const etudiant = textes.etudiant.trim();
    if (reference === (criteres.reference || '') && etudiant === (criteres.etudiant || '')) return undefined;
    const minuterie = setTimeout(() => appliquer({ reference, etudiant }), DELAI_SAISIE_MS);
    return () => clearTimeout(minuterie);
  }, [textes, criteres.reference, criteres.etudiant, appliquer]);

  const appliquerTextes = () => appliquer({ reference: textes.reference.trim(), etudiant: textes.etudiant.trim() });

  const reinitialiser = () => {
    setTextes(TEXTES_VIDES);
    setCriteres({});
    setPage(1);
    setTri({ tri: 'emis_le', ordre: 'desc' });
  };

  const actualiser = () => { setRafraichir((n) => n + 1); chargerOptions(); };

  const ouvrirFiche = (reference: string) => setFicheRef(reference);

  const ordreColonne = (cle: TriRegistre) => (tri.tri === cle ? (tri.ordre === 'asc' ? 'ascend' : 'descend') : null);

  const colonnes: ColumnsType<DocumentRegistre> = [
    {
      title: 'Référence', dataIndex: 'numero_document', key: 'reference', width: 260,
      sorter: true, sortOrder: ordreColonne('reference'),
      render: (v: string) => <Text copyable style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12.5 }}>{v}</Text>,
    },
    { title: 'Type', dataIndex: 'type_libelle', key: 'type', width: 170 },
    {
      title: 'Étudiant', key: 'etudiant', sorter: true, sortOrder: ordreColonne('etudiant'),
      render: (_, d) => (
        <div style={{ lineHeight: 1.3 }}>
          <div style={{ fontWeight: 600 }}>{d.etudiant_nom} {d.etudiant_prenoms}</div>
          <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>{d.matricule_iipea}</div>
        </div>
      ),
    },
    {
      title: 'Session', key: 'session', width: 220,
      render: (_, d) => (
        <div style={{ lineHeight: 1.3 }}>
          <div>{d.session_intitule || '—'}</div>
          {d.session_statut && <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>{LIBELLE_STATUT_SESSION[d.session_statut]}</div>}
        </div>
      ),
    },
    {
      title: 'Année · parcours', key: 'cursus', width: 200,
      render: (_, d) => (
        <div style={{ lineHeight: 1.3 }}>
          <div>{d.annee_libelle}</div>
          <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>{d.niveau_libelle} · {d.filiere_sigle || d.filiere_nom}</div>
        </div>
      ),
    },
    {
      title: 'Émis', key: 'emis_le', width: 170, sorter: true, sortOrder: ordreColonne('emis_le'),
      render: (_, d) => (
        <div style={{ fontSize: 12.5, lineHeight: 1.3 }}>
          <div>{dateHeure(d.emis_le)}</div>
          <div style={{ color: 'var(--text-soft)' }}>{d.emis_par_nom || '—'}{d.reimpressions > 0 ? ` · ${d.reimpressions} réimpr.` : ''}</div>
        </div>
      ),
    },
    {
      title: 'Statut', key: 'statut', width: 110, sorter: true, sortOrder: ordreColonne('statut'),
      render: (_, d) => <StatusTag label={STATUT_DOC[d.statut]?.label || d.statut} tone={STATUT_DOC[d.statut]?.tone || 'neutral'} />,
    },
    {
      title: '', key: 'fiche', width: 70, fixed: 'right',
      render: (_, d) => <Button size="small" icon={<FileSearchOutlined />} onClick={() => ouvrirFiche(d.numero_document)} aria-label="Fiche" />,
    },
  ];

  // Pagination et tri serveur : antd ne fait que transmettre la demande.
  const surChangementTableau: TableProps<DocumentRegistre>['onChange'] = (pagination, _filtres, sorter, extra) => {
    if (extra.action === 'sort') {
      const s = (Array.isArray(sorter) ? sorter[0] : sorter) as SorterResult<DocumentRegistre>;
      const cle = String(s?.columnKey || '') as TriRegistre;
      if (s?.order && ['emis_le', 'reference', 'etudiant', 'statut'].includes(cle)) {
        setTri({ tri: cle, ordre: s.order === 'ascend' ? 'asc' : 'desc' });
      } else {
        setTri({ tri: 'emis_le', ordre: 'desc' });
      }
      setPage(1);
      return;
    }
    const nouvelleTaille = pagination.pageSize || TAILLE_DEFAUT;
    if (nouvelleTaille !== taille) { setTaille(nouvelleTaille); setPage(1); return; }
    setPage(pagination.current || 1);
  };

  const avecNombre = (libelle: string, nombre: number) => `${libelle} (${nombre})`;
  const listeAnnees = options?.annees || annees.map((a) => ({ ...a, nombre: 0 }));
  // Sessions : seulement celles de l'année choisie, s'il y en a une.
  const listeSessions = useMemo(() => (options?.sessions || [])
    .filter((s) => !criteres.anneeAcademiqueId || s.annee_academique_id === criteres.anneeAcademiqueId), [options, criteres.anneeAcademiqueId]);
  const filtreActif = Object.values(criteres).some((v) => v !== undefined && v !== null && String(v).trim() !== '')
    || textes.reference.trim() !== '' || textes.etudiant.trim() !== '';

  return (
    <Card title="Registre des attestations délivrées">
      <Space wrap style={{ marginBottom: 12 }}>
        <Input allowClear placeholder="Référence" style={{ width: 230 }} value={textes.reference}
          onChange={(e) => setTextes((t) => ({ ...t, reference: e.target.value }))} onPressEnter={appliquerTextes} />
        <Input allowClear placeholder="Étudiant (nom, prénoms ou matricule)" style={{ width: 260 }} value={textes.etudiant}
          onChange={(e) => setTextes((t) => ({ ...t, etudiant: e.target.value }))} onPressEnter={appliquerTextes} />
        <Select allowClear placeholder="Année" style={{ width: 150 }} value={criteres.anneeAcademiqueId}
          onChange={(v?: number) => {
            // Une session d'une autre année ne peut que vider le résultat : elle est retirée.
            const session = options?.sessions.find((s) => s.id === criteres.sessionId);
            appliquer({ anneeAcademiqueId: v, ...(v && session && session.annee_academique_id !== v ? { sessionId: undefined } : {}) });
          }}
          options={listeAnnees.map((a) => ({ value: a.id, label: options ? avecNombre(a.annee, a.nombre) : a.annee }))} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Session de jury" style={{ width: 260 }}
          value={criteres.sessionId} onChange={(v?: number) => appliquer({ sessionId: v })}
          options={listeSessions.map((s) => ({ value: s.id, label: avecNombre(`${s.intitule} (${s.annee_libelle})`, s.nombre) }))} />
        <Select allowClear placeholder="Type" style={{ width: 230 }} value={criteres.type} onChange={(v?: string) => appliquer({ type: v })}
          options={(options?.types || []).map((t) => ({ value: t.valeur, label: avecNombre(t.libelle, t.nombre) }))} />
        <Select allowClear placeholder="Statut" style={{ width: 160 }} value={criteres.statut}
          onChange={(v?: StatutDocument) => appliquer({ statut: v })}
          options={(options?.statuts || []).map((s) => ({ value: s.valeur, label: avecNombre(STATUT_DOC[s.valeur]?.label || s.valeur, s.nombre) }))} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Filière" style={{ width: 220 }} value={criteres.filiereId}
          onChange={(v?: number) => appliquer({ filiereId: v })}
          options={(options?.filieres || []).map((f) => ({ value: f.id, label: avecNombre(f.sigle ? `${f.sigle} — ${f.nom}` : f.nom, f.nombre) }))} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Niveau" style={{ width: 170 }} value={criteres.niveauId}
          onChange={(v?: number) => appliquer({ niveauId: v })}
          options={(options?.niveaux || []).map((n) => ({ value: n.id, label: avecNombre(n.libelle, n.nombre) }))} />
        {options && !options.ecole_restreinte && (
          <Select allowClear showSearch optionFilterProp="label" placeholder="École" style={{ width: 220 }} value={criteres.ecoleId}
            onChange={(v?: number) => appliquer({ ecoleId: v })}
            options={options.ecoles.map((e) => ({ value: e.id, label: avecNombre(e.nom, e.nombre) }))} />
        )}
        <Button type="primary" icon={<SearchOutlined />} onClick={appliquerTextes}>Rechercher</Button>
        <Button onClick={reinitialiser} disabled={!filtreActif}>Réinitialiser</Button>
        <Button icon={<ReloadOutlined />} onClick={actualiser} aria-label="Actualiser" />
      </Space>
      <div style={{ fontSize: 12.5, color: 'var(--text-soft)', marginBottom: 8 }} data-testid="registre-total">
        {total} document{total > 1 ? 's' : ''} {filtreActif
          ? `correspond${total > 1 ? 'ent' : ''} aux critères`
          : 'dans votre périmètre'}.
      </div>
      <DataTable<DocumentRegistre>
        columns={colonnes}
        dataSource={documents}
        rowKey="id"
        loading={chargement}
        size="small"
        emptyTitle="Aucun document"
        emptyDescription="Aucune attestation délivrée ne correspond à ces critères."
        pagination={{
          current: page,
          pageSize: taille,
          total,
          showTotal: (t, [debut, fin]) => `${debut}–${fin} sur ${t} document${t > 1 ? 's' : ''}`,
        }}
        onChange={surChangementTableau}
        scroll={{ x: 1300 }}
      />

      <FicheDocument reference={ficheRef} onClose={() => setFicheRef(null)}
        onModification={() => { actualiser(); onModification?.(); }} />
    </Card>
  );
};

export default RegistreAttestations;
