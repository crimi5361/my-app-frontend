/* eslint-disable @typescript-eslint/no-explicit-any */
// Demandes de rectification et d'annulation des attestations délivrées (consolidation phase 3).
//
// Onglet de la page « Attestations en masse ». Une demande est déposée depuis la fiche d'un
// document (scolarité ou admin) ; seul un administrateur la traite : par une correction ou
// une annulation qui la cite, ou par un classement motivé. Le statut est calculé par le
// serveur (EN_ATTENTE, TRAITEE, CLASSEE) ; la liste est bornée au périmètre de l'agent.
import { useCallback, useEffect, useState } from 'react';
import { App, Button, Segmented, Typography } from 'antd';
import { FileSearchOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import Card from '../../Components/ui/Card';
import DataTable from '../../Components/ui/DataTable';
import StatusTag from '../../Components/ui/StatusTag';
import { appelAttestations } from '../../lib/attestations';
import FicheDocument from './FicheDocument';

const { Text } = Typography;
const dateHeure = (v: string | null) => (v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const STATUT: Record<string, { label: string; tone: 'warning' | 'success' | 'neutral' }> = {
  EN_ATTENTE: { label: 'En attente', tone: 'warning' },
  TRAITEE: { label: 'Traitée', tone: 'success' },
  CLASSEE: { label: 'Classée', tone: 'neutral' },
};
const TRAITEMENT: Record<string, string> = {
  CORRECTION: 'Correction', ANNULATION: 'Annulation', REMPLACEMENT: 'Remplacement', DEMANDE_CLASSEE: 'Classement',
};

interface Props {
  /** Prévient la page : la notification (nombre en attente) est recalculée. */
  onModification: () => void;
  /** Change quand la page a été prévenue d'une modification ailleurs (fiche ouverte depuis le registre). */
  version: number;
}

const DemandesRectification = ({ onModification, version }: Props) => {
  const { message } = App.useApp();
  const [statut, setStatut] = useState<'EN_ATTENTE' | 'TRAITEE' | 'CLASSEE' | 'toutes'>('EN_ATTENTE');
  const [demandes, setDemandes] = useState<any[]>([]);
  const [chargement, setChargement] = useState(false);
  const [ficheRef, setFicheRef] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setChargement(true);
    const q = statut === 'toutes' ? '' : `?statut=${statut}`;
    const r = await appelAttestations<{ demandes: any[]; message?: string }>(`/registre/demandes${q}`);
    setChargement(false);
    if (!r.ok) { message.error(r.body?.message || `Chargement impossible (${r.status})`); return; }
    setDemandes(r.body?.demandes || []);
  }, [statut, message]);

  useEffect(() => { charger(); }, [charger, version]);

  const colonnes: ColumnsType<any> = [
    { title: 'Déposée', key: 'date', width: 150, render: (_, d) => <span style={{ fontSize: 12.5 }}>{dateHeure(d.cree_le)}<br /><Text type="secondary">{d.demandeur_nom}</Text></span> },
    { title: 'Nature', key: 'nature', width: 120, render: (_, d) => (d.nature === 'ANNULATION' ? 'Annulation' : 'Rectification') },
    {
      title: 'Document · étudiant', key: 'doc',
      render: (_, d) => (
        <div style={{ lineHeight: 1.3 }}>
          <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}>{d.numero_document}</div>
          <div style={{ fontSize: 12.5 }}>{d.etudiant_nom} {d.etudiant_prenoms} · {d.matricule_iipea}</div>
        </div>
      ),
    },
    {
      title: 'Motif', key: 'motif',
      render: (_, d) => <span style={{ fontSize: 12.5 }}>{d.motif}{d.precisions ? <Text type="secondary"> — {d.precisions}</Text> : null}</span>,
    },
    { title: 'Statut', key: 'statut', width: 110, render: (_, d) => <StatusTag label={STATUT[d.statut]?.label || d.statut} tone={STATUT[d.statut]?.tone || 'neutral'} /> },
    {
      title: 'Traitement', key: 'traitement', width: 220,
      render: (_, d) => (d.traitement ? (
        <span style={{ fontSize: 12 }}>
          {TRAITEMENT[d.traitement] || d.traitement}{d.traitement_document && d.traitement_document !== d.numero_document ? ` (${d.traitement_document})` : ''}
          <br /><Text type="secondary">{dateHeure(d.traite_le)} — {d.traite_par_nom}</Text>
          {d.traitement_motif ? <><br /><Text type="secondary">{d.traitement_motif}</Text></> : null}
        </span>
      ) : <Text type="secondary">—</Text>),
    },
    { title: '', key: 'fiche', width: 60, fixed: 'right', render: (_, d) => <Button size="small" icon={<FileSearchOutlined />} onClick={() => setFicheRef(d.numero_document)} aria-label="Fiche du document" /> },
  ];

  return (
    <Card title="Demandes de rectification">
      <div style={{ fontSize: 12.5, color: 'var(--text-soft)', marginBottom: 12 }}>
        Une demande se dépose depuis la fiche d'un document. Un administrateur la traite depuis cette même
        fiche : correction (nouvelle version), annulation, ou classement motivé.
      </div>
      <DataTable
        columns={colonnes}
        dataSource={demandes}
        rowKey="id"
        loading={chargement}
        size="small"
        emptyTitle="Aucune demande"
        emptyDescription="Aucune demande ne correspond à ce filtre dans votre périmètre."
        pagination={{ defaultPageSize: 20 }}
        scroll={{ x: 1200 }}
        filters={
          <Segmented
            size="small"
            value={statut}
            onChange={(v) => setStatut(v as typeof statut)}
            options={[{ label: 'En attente', value: 'EN_ATTENTE' }, { label: 'Traitées', value: 'TRAITEE' },
              { label: 'Classées', value: 'CLASSEE' }, { label: 'Toutes', value: 'toutes' }]}
          />
        }
      />
      <FicheDocument
        reference={ficheRef}
        onClose={() => { setFicheRef(null); charger(); }}
        onModification={() => { charger(); onModification(); }}
      />
    </Card>
  );
};

export default DemandesRectification;
