/* eslint-disable @typescript-eslint/no-explicit-any */
// Gestion des sessions de jury des attestations (phase 2).
//
// Rendu comme onglet de la page « Attestations en masse », à l'intérieur de son <App> :
// `App.useApp()` fournit modal / message (les fonctions statiques d'antd n'affichent rien
// sous React 19 — voir AttestationsMasse.tsx).
//
// Le backend reste seul juge : site imposé par le jeton, école imposée à un agent
// restreint, transitions BROUILLON → OUVERTE → CLOTUREE, champs figés selon le statut et
// les documents émis, session clôturée immuable (refusée en base par déclencheur). Cet
// écran ne fait que refléter ces règles pour ne pas proposer d'action vouée à l'échec.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, App, Button, Drawer, Form, Input, Modal, Segmented, Select, Space, Timeline, Tooltip, Typography } from 'antd';
import { EditOutlined, HistoryOutlined, LockOutlined, PlusOutlined, UnlockOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import Card from '../../Components/ui/Card';
import DataTable from '../../Components/ui/DataTable';
import StatusTag from '../../Components/ui/StatusTag';
import type { StatusTone } from '../../Components/ui/StatusTag';
import {
  appelAttestations,
  LIBELLE_STATUT_SESSION,
  type EvenementSession,
  type SessionJury,
  type StatutSession,
} from '../../lib/attestations';

const { Text } = Typography;

const TON_STATUT: Record<StatutSession, StatusTone> = { BROUILLON: 'neutral', OUVERTE: 'success', CLOTUREE: 'info' };
const LIBELLE_EVENEMENT: Record<string, string> = {
  CREATION: 'Création', MODIFICATION: 'Modification', OUVERTURE: 'Ouverture', CLOTURE: 'Clôture', RECTIFICATION: 'Rectification',
};
const LIBELLE_CHAMP: Record<string, string> = {
  intitule: 'Intitulé', annee_academique_id: 'Année', ecole_id: 'École', date_session: 'Date', observations: 'Observations',
  statut: 'Statut', nombre_documents: 'Documents',
};
const dateHeure = (v: string | null) => (v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const dateCourte = (v: string | null) => (v ? new Date(`${v}T00:00:00`).toLocaleDateString('fr-FR') : null);

interface Props {
  annees: { id: number; annee: string }[];
  ecoles: { id: number; code: string; nom: string }[];
  /** École de l'agent (null = toutes les écoles de son site). */
  ecoleAgent: number | null;
  /** Prévient la page qu'une session a changé (liste de sélection à recharger). */
  onSessionsModifiees?: () => void;
}

interface Formulaire {
  intitule: string;
  anneeAcademiqueId: number;
  dateSession?: string;
  ecoleId: number | null;
  observations?: string;
}

const SessionsJury = ({ annees, ecoles, ecoleAgent, onSessionsModifiees }: Props) => {
  const { message, modal } = App.useApp();
  const [sessions, setSessions] = useState<SessionJury[]>([]);
  const [chargement, setChargement] = useState(false);
  const [filtreAnnee, setFiltreAnnee] = useState<number | undefined>(undefined);
  const [filtreStatut, setFiltreStatut] = useState<'tous' | StatutSession>('tous');

  const [edition, setEdition] = useState<{ ouverte: boolean; session: SessionJury | null }>({ ouverte: false, session: null });
  const [enregistrement, setEnregistrement] = useState(false);
  const [form] = Form.useForm<Formulaire>();

  const [historique, setHistorique] = useState<(SessionJury & { evenements: EvenementSession[] }) | null>(null);

  const charger = useCallback(async () => {
    setChargement(true);
    const q = new URLSearchParams();
    if (filtreAnnee) q.set('anneeAcademiqueId', String(filtreAnnee));
    if (filtreStatut !== 'tous') q.set('statut', filtreStatut);
    const r = await appelAttestations<{ sessions: SessionJury[] }>(`/sessions?${q}`);
    setChargement(false);
    if (!r.ok) { message.error((r.body as any)?.message || `Chargement des sessions impossible (${r.status})`); return; }
    setSessions(r.body?.sessions || []);
  }, [filtreAnnee, filtreStatut, message]);

  useEffect(() => { charger(); }, [charger]);

  const apresChangement = () => { charger(); onSessionsModifiees?.(); };

  const nomEcole = useCallback((id: number | null) => (id === null ? null : ecoles.find((e) => e.id === id)?.nom || `École ${id}`), [ecoles]);

  /* ── Création / modification ── */
  const ouvrirEdition = (session: SessionJury | null) => {
    form.resetFields();
    form.setFieldsValue(session
      ? { intitule: session.intitule, anneeAcademiqueId: session.annee_academique_id, dateSession: session.date_session || undefined,
          ecoleId: session.ecole_id, observations: session.observations || undefined }
      : { ecoleId: ecoleAgent, anneeAcademiqueId: annees[0]?.id });
    setEdition({ ouverte: true, session });
  };

  const s = edition.session;
  const anneeFigee = !!s && s.statut !== 'BROUILLON';
  const ecoleFigee = ecoleAgent !== null || (!!s && s.statut !== 'BROUILLON');
  const libelleFige = !!s && s.nombre_documents > 0;

  const enregistrer = async () => {
    const v = await form.validateFields();
    const corps: Record<string, unknown> = {
      intitule: v.intitule,
      anneeAcademiqueId: v.anneeAcademiqueId,
      dateSession: v.dateSession || null,
      observations: v.observations || null,
    };
    // Un agent restreint n'envoie jamais d'école : le serveur impose la sienne.
    if (ecoleAgent === null) corps.ecoleId = v.ecoleId ?? null;
    setEnregistrement(true);
    const r = s
      ? await appelAttestations(`/sessions/${s.id}`, { methode: 'PUT', corps })
      : await appelAttestations('/sessions', { methode: 'POST', corps });
    setEnregistrement(false);
    if (!r.ok) {
      const b = r.body as any;
      modal.error({
        title: s ? 'Modification refusée' : 'Création refusée',
        content: (
          <div>
            <p style={{ marginTop: 0 }}>{b?.message || `Erreur ${r.status}`}</p>
            {Array.isArray(b?.details) && <ul style={{ paddingLeft: 18, margin: 0 }}>{b.details.map((d: string, i: number) => <li key={i}>{d}</li>)}</ul>}
          </div>
        ),
      });
      return;
    }
    message.success(s ? 'Session modifiée.' : 'Session créée en brouillon. Ouvrez-la pour pouvoir générer.');
    setEdition({ ouverte: false, session: null });
    apresChangement();
  };

  /* ── Ouverture / clôture ── */
  const ouvrir = (session: SessionJury) => modal.confirm({
    title: `Ouvrir « ${session.intitule} » ?`,
    content: "Les générations deviendront possibles dans cette session. L'année et l'école seront alors figées.",
    okText: 'Ouvrir la session',
    cancelText: 'Annuler',
    onOk: async () => {
      const r = await appelAttestations(`/sessions/${session.id}/ouvrir`, { methode: 'POST' });
      if (!r.ok) { message.error((r.body as any)?.message || `Ouverture refusée (${r.status})`); return; }
      message.success('Session ouverte.');
      apresChangement();
    },
  });

  const cloturer = (session: SessionJury) => {
    let motif = '';
    modal.confirm({
      title: `Clôturer « ${session.intitule} » ?`,
      width: 560,
      icon: <LockOutlined style={{ color: 'var(--danger)' }} />,
      okText: 'Clôturer définitivement',
      okButtonProps: { danger: true },
      cancelText: 'Annuler',
      content: (
        <div>
          <Alert
            type="warning"
            showIcon
            style={{ margin: '4px 0 12px' }}
            message="Opération irréversible"
            description={
              `Une fois clôturée, la session ne peut plus être modifiée ni recevoir de génération ou de réimpression. `
              + `Ses ${session.nombre_documents} document${session.nombre_documents > 1 ? 's restent rattachés' : ' reste rattaché'} au registre.`
            }
          />
          <Input.TextArea rows={2} maxLength={2000} placeholder="Motif (facultatif) — ex. opérations terminées" onChange={(e) => { motif = e.target.value; }} />
        </div>
      ),
      onOk: async () => {
        const r = await appelAttestations(`/sessions/${session.id}/cloturer`, { methode: 'POST', corps: { confirmation: true, motif } });
        if (!r.ok) { message.error((r.body as any)?.message || `Clôture refusée (${r.status})`); return; }
        message.success('Session clôturée.');
        apresChangement();
      },
    });
  };

  const voirHistorique = async (session: SessionJury) => {
    const r = await appelAttestations<{ session: SessionJury & { evenements: EvenementSession[] } }>(`/sessions/${session.id}`);
    if (!r.ok || !r.body) { message.error((r.body as any)?.message || 'Historique indisponible'); return; }
    setHistorique(r.body.session);
  };

  /* ── Tableau ── */
  const colonnes: ColumnsType<SessionJury> = useMemo(() => [
    {
      title: 'Session', key: 'intitule',
      render: (_, x) => (
        <div style={{ lineHeight: 1.3 }}>
          <div style={{ fontWeight: 600 }}>{x.intitule}</div>
          {x.date_session && <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Jury du {dateCourte(x.date_session)}</div>}
        </div>
      ),
    },
    { title: 'Année', dataIndex: 'annee_libelle', key: 'annee', width: 110 },
    {
      title: 'Portée', key: 'portee', width: 200,
      render: (_, x) => (x.ecole_id === null ? <Text type="secondary">Toutes les écoles du site</Text> : (x.ecole_nom || nomEcole(x.ecole_id))),
    },
    {
      title: 'Statut', key: 'statut', width: 120,
      render: (_, x) => <StatusTag label={LIBELLE_STATUT_SESSION[x.statut]} tone={TON_STATUT[x.statut]} />,
    },
    { title: 'Documents', dataIndex: 'nombre_documents', key: 'docs', width: 100, align: 'right' },
    {
      title: 'Création / clôture', key: 'dates', width: 200,
      render: (_, x) => (
        <div style={{ fontSize: 12, lineHeight: 1.4 }}>
          <div>Créée le {dateHeure(x.cree_le)}{x.cree_par_nom ? ` par ${x.cree_par_nom}` : ''}</div>
          {x.cloturee_le && <div style={{ color: 'var(--text-soft)' }}>Clôturée le {dateHeure(x.cloturee_le)}</div>}
        </div>
      ),
    },
    {
      title: '', key: 'actions', width: 180, fixed: 'right',
      render: (_, x) => {
        const raisonNonGerable = x.gerable ? null : "Session de tout le site : réservée à un agent sans restriction d'école.";
        return (
          <Space size={4}>
            {x.statut !== 'CLOTUREE' && (
              <Tooltip title={raisonNonGerable || 'Modifier'}>
                <Button size="small" icon={<EditOutlined />} disabled={!x.gerable} onClick={() => ouvrirEdition(x)} aria-label="Modifier" />
              </Tooltip>
            )}
            {x.statut === 'BROUILLON' && (
              <Tooltip title={raisonNonGerable || 'Ouvrir la session'}>
                <Button size="small" icon={<UnlockOutlined />} disabled={!x.gerable} onClick={() => ouvrir(x)}>Ouvrir</Button>
              </Tooltip>
            )}
            {x.statut === 'OUVERTE' && (
              <Tooltip title={raisonNonGerable || 'Clôturer définitivement'}>
                <Button size="small" danger icon={<LockOutlined />} disabled={!x.gerable} onClick={() => cloturer(x)}>Clôturer</Button>
              </Tooltip>
            )}
            <Tooltip title="Historique">
              <Button size="small" icon={<HistoryOutlined />} onClick={() => voirHistorique(x)} aria-label="Historique" />
            </Tooltip>
          </Space>
        );
      },
    },
  ], [nomEcole]); // eslint-disable-line react-hooks/exhaustive-deps

  const valeurLisible = (cle: string, v: unknown) => {
    if (v === null || v === undefined || v === '') return '—';
    if (cle === 'annee_academique_id') return annees.find((a) => a.id === Number(v))?.annee || String(v);
    if (cle === 'ecole_id') return nomEcole(Number(v)) || String(v);
    if (cle === 'statut') return LIBELLE_STATUT_SESSION[v as StatutSession] || String(v);
    return String(v);
  };

  return (
    <Card
      title="Sessions de jury"
      extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => ouvrirEdition(null)}>Nouvelle session</Button>}
    >
      <div style={{ fontSize: 12.5, color: 'var(--text-soft)', marginBottom: 12 }}>
        Une session se crée en brouillon, s'ouvre pour permettre les générations, puis se clôture
        lorsque les opérations sont terminées. Une session clôturée est définitive : elle ne peut plus
        être modifiée ni recevoir de document.
      </div>
      <DataTable<SessionJury>
        columns={colonnes}
        dataSource={sessions}
        rowKey="id"
        loading={chargement}
        emptyTitle="Aucune session"
        emptyDescription="Créez une session de jury pour pouvoir générer des attestations."
        pagination={{ defaultPageSize: 10 }}
        scroll={{ x: 1100 }}
        filters={
          <Space wrap>
            <Select
              allowClear
              placeholder="Toutes les années"
              style={{ width: 180 }}
              value={filtreAnnee}
              onChange={setFiltreAnnee}
              options={annees.map((a) => ({ value: a.id, label: a.annee }))}
            />
            <Segmented
              size="small"
              value={filtreStatut}
              onChange={(v) => setFiltreStatut(v as 'tous' | StatutSession)}
              options={[{ label: 'Toutes', value: 'tous' }, { label: 'Ouvertes', value: 'OUVERTE' },
                { label: 'Brouillons', value: 'BROUILLON' }, { label: 'Clôturées', value: 'CLOTUREE' }]}
            />
          </Space>
        }
      />

      <Modal
        open={edition.ouverte}
        title={s ? `Modifier la session « ${s.intitule} »` : 'Nouvelle session de jury'}
        okText={s ? 'Enregistrer' : 'Créer en brouillon'}
        cancelText="Annuler"
        confirmLoading={enregistrement}
        onOk={enregistrer}
        onCancel={() => setEdition({ ouverte: false, session: null })}
        // Formulaire toujours monté : ses valeurs sont posées AVANT l'ouverture.
        forceRender
      >
        {s && s.statut === 'OUVERTE' && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 12 }}
            message={libelleFige
              ? `${s.nombre_documents} document(s) émis : seules les observations restent modifiables.`
              : "Session ouverte : l'année et l'école sont figées."}
          />
        )}
        <Form form={form} layout="vertical" requiredMark="optional">
          <Form.Item name="intitule" label="Intitulé (imprimé sur l'attestation d'authenticité)" rules={[{ required: true, whitespace: true, message: 'Intitulé obligatoire' }, { max: 150 }]}>
            <Input placeholder="ex. Session de juillet 2026" disabled={libelleFige} />
          </Form.Item>
          <Form.Item name="anneeAcademiqueId" label="Année académique" rules={[{ required: true, message: 'Année obligatoire' }]}>
            <Select disabled={anneeFigee} options={annees.map((a) => ({ value: a.id, label: a.annee }))} />
          </Form.Item>
          <Form.Item name="dateSession" label="Date du jury">
            <Input type="date" disabled={libelleFige} />
          </Form.Item>
          <Form.Item
            name="ecoleId"
            label="Portée"
            extra={ecoleAgent !== null ? 'Votre compte est rattaché à une école : la session lui est réservée.' : undefined}
          >
            <Select
              disabled={ecoleFigee}
              options={[
                ...(ecoleAgent === null ? [{ value: null as any, label: 'Toutes les écoles du site' }] : []),
                ...ecoles.map((e) => ({ value: e.id, label: e.nom })),
              ]}
            />
          </Form.Item>
          <Form.Item name="observations" label="Observations">
            <Input.TextArea rows={3} maxLength={2000} />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        open={!!historique}
        onClose={() => setHistorique(null)}
        width={520}
        title={historique ? `Historique — ${historique.intitule}` : ''}
      >
        {historique && (
          <Timeline
            items={historique.evenements.map((e) => ({
              color: e.type_evenement === 'CLOTURE' ? 'red' : e.type_evenement === 'OUVERTURE' ? 'green' : 'blue',
              children: (
                <div>
                  <div style={{ fontWeight: 600 }}>{LIBELLE_EVENEMENT[e.type_evenement] || e.type_evenement}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>{dateHeure(e.cree_le)}{e.utilisateur_nom ? ` — ${e.utilisateur_nom}` : ''}</div>
                  {e.type_evenement === 'MODIFICATION' && e.nouvelles_valeurs && (
                    <ul style={{ paddingLeft: 18, margin: '4px 0 0', fontSize: 12.5 }}>
                      {Object.entries(e.nouvelles_valeurs).map(([cle, v]) => (
                        <li key={cle}>
                          {LIBELLE_CHAMP[cle] || cle} : {valeurLisible(cle, e.anciennes_valeurs?.[cle])} → {valeurLisible(cle, v)}
                        </li>
                      ))}
                    </ul>
                  )}
                  {e.motif && <div style={{ fontSize: 12.5, marginTop: 2 }}>Motif : {e.motif}</div>}
                </div>
              ),
            }))}
          />
        )}
      </Drawer>
    </Card>
  );
};

export default SessionsJury;
