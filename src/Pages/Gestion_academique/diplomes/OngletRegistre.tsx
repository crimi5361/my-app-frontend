// Onglet « Registre des diplômes » : recherche, synthèse, fiche, remise, réimpression, annulation, réémission.
import { useCallback, useEffect, useState } from 'react';
import {
  Alert, App, Button, Col, DatePicker, Descriptions, Drawer, Form, Input, Modal, Row, Select, Space, Table, Tag, Timeline, Tooltip,
} from 'antd';
import { EditOutlined, EyeOutlined, PrinterOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { Dayjs } from 'dayjs';
import DataTable from '../../../Components/ui/DataTable';
import StatCard from '../../../Components/ui/StatCard';
import StatusTag from '../../../Components/ui/StatusTag';
import {
  appelDiplomes, detailsErreur, messageErreurDiplomes, ouvrirDocumentDiplome, LIBELLE_STATUT_DOCUMENT,
  type DiplomeRegistre, type FicheDiplome, type ReferentielDiplomes, type StatutDocumentDiplome,
} from '../../../lib/diplomes';

interface Props { referentiel: ReferentielDiplomes; version: number }

const TON_DOCUMENT: Record<StatutDocumentDiplome, 'success' | 'danger' | 'neutral'> = { delivre: 'success', annule: 'danger', remplace: 'neutral' };
const dateFr = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');
const dateHeureFr = (d: string | null | undefined) => (d ? new Date(d).toLocaleString('fr-FR') : '—');

interface Synthese { en_vigueur: number; remis: number; a_remettre: number; annules: number; remplaces: number }
type Operation = 'remise' | 'annulation' | 'reemission' | 'reimpression_exceptionnelle' | null;

const OngletRegistre = ({ referentiel, version }: Props) => {
  const { message, modal } = App.useApp();
  const [filtres, setFiltres] = useState<{ reference: string; etudiant: string; type?: string; statut?: string; remis?: string }>({ reference: '', etudiant: '' });
  const [documents, setDocuments] = useState<DiplomeRegistre[]>([]);
  const [synthese, setSynthese] = useState<Synthese | null>(null);
  const [total, setTotal] = useState(0);
  const [chargement, setChargement] = useState(false);
  // Erreur du dernier chargement : affichée dans la page, distincte d'un registre vide.
  const [erreur, setErreur] = useState<{ message: string; details: string[] } | null>(null);
  const [fiche, setFiche] = useState<FicheDiplome | null>(null);
  const [operation, setOperation] = useState<Operation>(null);
  const [envoi, setEnvoi] = useState(false);
  const [formRemise] = Form.useForm();
  const [formMotif] = Form.useForm();
  const beneficiaire = Form.useWatch('beneficiaire', formRemise);

  const charger = useCallback(async () => {
    setChargement(true); setErreur(null);
    const q = new URLSearchParams();
    if (filtres.reference.trim()) q.set('reference', filtres.reference.trim());
    if (filtres.etudiant.trim()) q.set('etudiant', filtres.etudiant.trim());
    if (filtres.type) q.set('type', filtres.type);
    if (filtres.statut) q.set('statut', filtres.statut);
    if (filtres.remis) q.set('remis', filtres.remis);
    q.set('limite', '500');
    const r = await appelDiplomes<{ total: number; documents: DiplomeRegistre[]; synthese: Synthese; message?: string }>(`/registre?${q.toString()}`);
    setChargement(false);
    if (r.ok && r.body) { setDocuments(r.body.documents); setSynthese(r.body.synthese); setTotal(r.body.total); }
    else {
      // Rien d'affiché plutôt qu'un registre périmé ou un faux « aucun diplôme ».
      const m = messageErreurDiplomes(r);
      setDocuments([]); setSynthese(null); setTotal(0);
      setErreur({ message: m, details: detailsErreur(r.body) }); message.error(m);
    }
  }, [filtres, message]);

  // Rechargé à l'ouverture et après chaque génération (prop `version`) ; les filtres s'appliquent au clic.
  useEffect(() => { charger(); }, [version]); // eslint-disable-line react-hooks/exhaustive-deps

  const ouvrirFiche = async (reference: string) => {
    const r = await appelDiplomes<{ document: FicheDiplome; message?: string }>(`/registre/${encodeURIComponent(reference)}`);
    if (r.ok && r.body) setFiche(r.body.document);
    else message.error(messageErreurDiplomes(r));
  };
  const rafraichir = async () => { if (fiche) await ouvrirFiche(fiche.numero_document); charger(); };

  const refus = (titre: string, body: unknown) => modal.error({
    title: titre,
    content: <div><p>{(body as { message?: string } | null)?.message || 'Opération refusée.'}</p>
      <ul>{detailsErreur(body).map((l, i) => <li key={i}>{l}</li>)}</ul></div>,
  });

  const consulter = async (reference: string) => {
    const r = await ouvrirDocumentDiplome(`/registre/${encodeURIComponent(reference)}/consultation`);
    if (!r.ok) refus('Consultation impossible', r.body);
  };

  const reimprimer = (motif?: string) => {
    if (!fiche) return;
    const exceptionnelle = motif !== undefined;
    const lancer = async () => {
      const r = await ouvrirDocumentDiplome(`/registre/${encodeURIComponent(fiche.numero_document)}/reimpression`, {
        methode: 'POST', corps: exceptionnelle ? { exceptionnelle: true, motif } : {},
      });
      if (!r.ok) { refus('Réimpression refusée', r.body); return false; }
      message.success('Réimpression à l\'identique journalisée — document ouvert dans un nouvel onglet.');
      rafraichir();
      return true;
    };
    if (exceptionnelle) return lancer();
    modal.confirm({
      title: 'Réimprimer ce diplôme ?',
      content: 'Le document est réimprimé à l\'identique (même référence, même contenu figé) et l\'opération est journalisée.',
      okText: 'Réimprimer', cancelText: 'Annuler', onOk: lancer,
    });
    return Promise.resolve(true);
  };

  const ouvrirOperation = (op: Operation) => {
    formMotif.resetFields(); formRemise.resetFields();
    if (op === 'remise') formRemise.setFieldsValue({ beneficiaire: 'TITULAIRE' });
    setOperation(op);
  };

  const validerOperation = async () => {
    if (!fiche || !operation) return;
    const ref = encodeURIComponent(fiche.numero_document);
    try {
      setEnvoi(true);
      if (operation === 'remise') {
        const v = await formRemise.validateFields();
        const r = await appelDiplomes(`/registre/${ref}/remise`, { methode: 'POST', corps: {
          remis_le: (v.remis_le as Dayjs).format('YYYY-MM-DD'), beneficiaire: v.beneficiaire,
          mandataire_nom: v.beneficiaire === 'MANDATAIRE' ? v.mandataire_nom : null,
          piece_presentee: v.piece_presentee, observations: v.observations,
        } });
        if (!r.ok) { refus('Remise refusée', r.body); return; }
        message.success('Remise enregistrée.');
      } else {
        const v = await formMotif.validateFields();
        if (operation === 'reimpression_exceptionnelle') {
          const ok = await reimprimer(v.motif);
          if (!ok) return;
        } else {
          const chemin = operation === 'annulation' ? 'annulation' : 'reemission-autorisation';
          const r = await appelDiplomes(`/registre/${ref}/${chemin}`, { methode: 'POST', corps: { motif: v.motif, confirmation: true } });
          if (!r.ok) { refus(operation === 'annulation' ? 'Annulation refusée' : 'Autorisation refusée', r.body); return; }
          message.success(operation === 'annulation' ? 'Diplôme annulé.' : 'Réémission autorisée : le diplôme pourra être régénéré depuis l\'onglet Éligibilité.');
        }
      }
      setOperation(null);
      rafraichir();
    } catch { /* validation du formulaire : messages affichés sous les champs */ } finally { setEnvoi(false); }
  };

  const colonnes: ColumnsType<DiplomeRegistre> = [
    { title: 'Référence', dataIndex: 'numero_document', render: (n: string) => <a onClick={() => ouvrirFiche(n)}>{n}</a> },
    { title: 'Titulaire', key: 'titulaire', render: (_, d) => <span><strong>{d.etudiant_nom}</strong> {d.etudiant_prenoms}</span> },
    { title: 'Diplôme', dataIndex: 'type_libelle' },
    { title: 'Filière / niveau', key: 'fn', render: (_, d) => `${d.filiere_nom ?? '—'} — ${d.niveau_libelle ?? '—'}` },
    { title: 'Année', dataIndex: 'annee_libelle', width: 100 },
    { title: 'Émis le', dataIndex: 'emis_le', width: 110, render: dateFr },
    { title: 'Statut', dataIndex: 'statut', width: 120, render: (s: StatutDocumentDiplome) => <StatusTag label={LIBELLE_STATUT_DOCUMENT[s]} tone={TON_DOCUMENT[s]} /> },
    { title: 'Remise', key: 'remis', width: 120, render: (_, d) => d.statut !== 'delivre' ? '—'
      : d.remis ? <StatusTag label={`Remis ${dateFr(d.remis_le)}`} tone="success" /> : <StatusTag label="À remettre" tone="warning" /> },
    { title: '', key: 'source', width: 90, render: (_, d) => d.parametrage_source === 'TEST' ? <Tag color="orange">SPÉCIMEN</Tag> : null },
    { title: '', key: 'actions', width: 60, render: (_, d) => (
      <Tooltip title="Consulter (filigrané)"><Button size="small" icon={<EyeOutlined />} onClick={() => consulter(d.numero_document)} /></Tooltip>
    ) },
  ];

  const a = fiche?.actions;
  const titreOperation: Record<Exclude<Operation, null>, string> = {
    remise: 'Enregistrer la remise du diplôme',
    annulation: 'Annuler ce diplôme',
    reemission: 'Autoriser la réémission',
    reimpression_exceptionnelle: 'Réimpression exceptionnelle (session clôturée)',
  };

  return (
    <>
      {erreur && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }}
          message={`Impossible de charger le registre des diplômes : ${erreur.message}`}
          description={erreur.details.length > 0 ? <ul style={{ margin: 0 }}>{erreur.details.map(d => <li key={d}>{d}</li>)}</ul> : undefined} />
      )}
      {synthese && (
        <Row gutter={12} style={{ marginBottom: 16 }}>
          <Col span={5}><StatCard label="En vigueur" value={synthese.en_vigueur} tone="success" /></Col>
          <Col span={5}><StatCard label="Remis" value={synthese.remis} tone="info" /></Col>
          <Col span={5}><StatCard label="À remettre" value={synthese.a_remettre} tone="warning" /></Col>
          <Col span={5}><StatCard label="Annulés" value={synthese.annules} tone="danger" /></Col>
          <Col span={4}><StatCard label="Remplacés" value={synthese.remplaces} /></Col>
        </Row>
      )}
      <DataTable<DiplomeRegistre>
        columns={colonnes} dataSource={documents} rowKey="id" loading={chargement}
        filters={(
          <Space wrap>
            <Input allowClear placeholder="Référence" style={{ width: 230 }} value={filtres.reference}
              onChange={(e) => setFiltres(f => ({ ...f, reference: e.target.value }))} onPressEnter={charger} />
            <Input allowClear placeholder="Nom ou matricule" style={{ width: 190 }} value={filtres.etudiant}
              onChange={(e) => setFiltres(f => ({ ...f, etudiant: e.target.value }))} onPressEnter={charger} />
            <Select allowClear placeholder="Type" style={{ width: 230 }} value={filtres.type} onChange={(v) => setFiltres(f => ({ ...f, type: v }))}
              options={referentiel.parametrage.types.map(t => ({ value: t.code, label: t.grade || t.code }))} />
            <Select allowClear placeholder="Statut" style={{ width: 130 }} value={filtres.statut} onChange={(v) => setFiltres(f => ({ ...f, statut: v }))}
              options={Object.entries(LIBELLE_STATUT_DOCUMENT).map(([value, label]) => ({ value, label }))} />
            <Select allowClear placeholder="Remise" style={{ width: 130 }} value={filtres.remis} onChange={(v) => setFiltres(f => ({ ...f, remis: v }))}
              options={[{ value: 'true', label: 'Remis' }, { value: 'false', label: 'Non remis' }]} />
            <Button icon={<SearchOutlined />} type="primary" onClick={charger}>Rechercher</Button>
            <Button icon={<ReloadOutlined />} onClick={charger} />
          </Space>
        )}
        toolbarExtra={<span style={{ color: 'var(--text-soft)' }}>{total} diplôme(s)</span>}
        emptyTitle="Aucun diplôme" emptyDescription="Aucun diplôme généré dans votre périmètre pour ces critères."
      />

      <Drawer width={760} open={!!fiche} onClose={() => setFiche(null)} title={fiche ? `Diplôme ${fiche.numero_document}` : ''} destroyOnClose>
        {fiche && a && (
          <>
            <Space wrap style={{ marginBottom: 12 }}>
              <Button icon={<EyeOutlined />} onClick={() => consulter(fiche.numero_document)}>Consulter</Button>
              {a.reimprimer && <Button icon={<PrinterOutlined />} onClick={() => reimprimer()}>Réimprimer</Button>}
              {a.reimprimer_exceptionnellement && <Button icon={<PrinterOutlined />} onClick={() => ouvrirOperation('reimpression_exceptionnelle')}>Réimpression exceptionnelle</Button>}
              {a.remettre && <Button type="primary" onClick={() => ouvrirOperation('remise')}>Enregistrer la remise</Button>}
              {a.annuler && <Button danger onClick={() => ouvrirOperation('annulation')}>Annuler</Button>}
              {a.autoriser_reemission && <Button onClick={() => ouvrirOperation('reemission')}>Autoriser la réémission</Button>}
              <Tooltip title={a.corriger_raison}><Button icon={<EditOutlined />} disabled>Corriger (incrément 2)</Button></Tooltip>
            </Space>
            <Alert type="info" showIcon style={{ marginBottom: 12 }} message={a.corriger_raison} />
            {!fiche.integrite_verifiee && <Alert type="error" showIcon style={{ marginBottom: 12 }} message="Empreinte d'intégrité NON conforme : le contenu enregistré a été altéré." />}
            {fiche.parametrage_source === 'TEST' && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="Diplôme émis avec un paramétrage de TEST (spécimen) : sans valeur officielle." />}
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Statut"><StatusTag label={LIBELLE_STATUT_DOCUMENT[fiche.statut]} tone={TON_DOCUMENT[fiche.statut]} /></Descriptions.Item>
              <Descriptions.Item label="Version">{fiche.version}</Descriptions.Item>
              <Descriptions.Item label="Titulaire" span={2}>
                {fiche.imprime.titulaire ? `${fiche.imprime.titulaire.nom} ${fiche.imprime.titulaire.prenoms}` : `${fiche.etudiant_nom} ${fiche.etudiant_prenoms}`}
                {fiche.matricule_iipea ? ` — ${fiche.matricule_iipea}` : ''}
              </Descriptions.Item>
              {/* L'instantané fige la date déjà mise en forme pour l'impression : affichée telle quelle. */}
              <Descriptions.Item label="Né(e) le">{fiche.imprime.titulaire?.date_naissance || '—'}{fiche.imprime.titulaire?.lieu_naissance ? ` à ${fiche.imprime.titulaire.lieu_naissance}` : ''}</Descriptions.Item>
              <Descriptions.Item label="Diplôme">{fiche.imprime.cursus?.diplome ?? fiche.type_libelle}</Descriptions.Item>
              <Descriptions.Item label="Filière">{fiche.imprime.cursus?.filiere ?? fiche.filiere_nom}</Descriptions.Item>
              <Descriptions.Item label="Année">{fiche.imprime.cursus?.annee_academique ?? fiche.annee_libelle}</Descriptions.Item>
              <Descriptions.Item label="Décision">{fiche.imprime.resultat?.decision ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Moyenne / mention">{fiche.imprime.resultat?.moyenne_generale ?? '—'} {fiche.imprime.resultat?.mention ? `— ${fiche.imprime.resultat.mention}` : ''}</Descriptions.Item>
              <Descriptions.Item label="Session de jury">{fiche.imprime.session_jury ?? fiche.session_intitule} ({fiche.session_statut})</Descriptions.Item>
              <Descriptions.Item label="Délibération">{fiche.imprime.date_deliberation ?? '—'}</Descriptions.Item>
              <Descriptions.Item label="Délivré le">{fiche.imprime.date_delivrance ?? dateFr(fiche.emis_le)}</Descriptions.Item>
              <Descriptions.Item label="Réimpressions">{fiche.reimpressions}</Descriptions.Item>
              <Descriptions.Item label="Signataires" span={2}>{fiche.imprime.signataires?.map(s => `${s.nom} (${s.qualite})`).join(' ; ') || '—'}</Descriptions.Item>
              {fiche.imprime.annule_et_remplace && <Descriptions.Item label="Annule et remplace" span={2}>{fiche.imprime.annule_et_remplace}</Descriptions.Item>}
              {fiche.statut === 'annule' && <Descriptions.Item label="Annulation" span={2}>{dateHeureFr(fiche.annule_le)} — {fiche.motif_annulation}</Descriptions.Item>}
              {fiche.reemission && <Descriptions.Item label="Réémission" span={2}>
                {fiche.reemission.statut === 'REEMISE' ? `Réémis : ${fiche.reemission.nouvelle_version}` : fiche.reemission.statut === 'AUTORISEE' ? 'Autorisée — à régénérer depuis l\'onglet Éligibilité' : 'Non autorisée'}
              </Descriptions.Item>}
              <Descriptions.Item label="Empreinte" span={2}><code style={{ fontSize: 11 }}>{fiche.empreinte}</code></Descriptions.Item>
            </Descriptions>

            <h4>Remise</h4>
            {fiche.remise ? (
              <Descriptions bordered size="small" column={2} style={{ marginBottom: 16 }}>
                <Descriptions.Item label="Remis le">{dateFr(fiche.remise.remis_le)}</Descriptions.Item>
                <Descriptions.Item label="À">{fiche.remise.beneficiaire === 'TITULAIRE' ? 'Titulaire' : `Mandataire : ${fiche.remise.mandataire_nom}`}</Descriptions.Item>
                <Descriptions.Item label="Pièce présentée">{fiche.remise.piece_presentee || '—'}</Descriptions.Item>
                <Descriptions.Item label="Enregistrée par">{fiche.remise.enregistre_par_nom || '—'}</Descriptions.Item>
                {fiche.remise.observations && <Descriptions.Item label="Observations" span={2}>{fiche.remise.observations}</Descriptions.Item>}
              </Descriptions>
            ) : <p style={{ color: 'var(--text-soft)' }}>Non remis.</p>}

            <h4>Versions</h4>
            <Table size="small" pagination={false} rowKey="id" style={{ marginBottom: 16 }} dataSource={fiche.versions} columns={[
              { title: 'Référence', dataIndex: 'numero_document' },
              { title: 'V', dataIndex: 'version', width: 40 },
              { title: 'Statut', dataIndex: 'statut', render: (s: StatutDocumentDiplome) => <StatusTag label={LIBELLE_STATUT_DOCUMENT[s]} tone={TON_DOCUMENT[s]} /> },
              { title: 'Émis le', dataIndex: 'emis_le', render: dateFr },
              { title: 'Par', dataIndex: 'emis_par_nom' },
            ]} />

            <h4>Historique</h4>
            <Timeline items={fiche.historique.map(e => ({
              key: e.id,
              color: e.type_evenement === 'ANNULATION' ? 'red' : e.type_evenement === 'EMISSION' ? 'green' : 'blue',
              children: <span><strong>{e.type_evenement}</strong> — {e.numero_document} — {dateHeureFr(e.cree_le)}{e.utilisateur_nom ? ` — ${e.utilisateur_nom}` : ''}{e.motif ? <div style={{ color: 'var(--text-soft)' }}>{e.motif}</div> : null}</span>,
            }))} />
          </>
        )}
      </Drawer>

      <Modal open={operation !== null} title={operation ? titreOperation[operation] : ''} onCancel={() => setOperation(null)} onOk={validerOperation}
        okText="Valider" cancelText="Fermer" confirmLoading={envoi} okButtonProps={{ danger: operation === 'annulation' }} forceRender
        zIndex={1100} /* monté avant le tiroir (forceRender) : sans cela il s'ouvrirait SOUS la fiche */>
        {/* Les deux formulaires restent montés : seuls leur visibilité change (jamais de `name` monté/démonté). */}
        <div style={{ display: operation === 'remise' ? 'block' : 'none' }}>
          <Form form={formRemise} layout="vertical">
            <Form.Item name="remis_le" label="Date de remise" rules={[{ required: operation === 'remise', message: 'Date obligatoire' }]}>
              <DatePicker format="DD/MM/YYYY" style={{ width: '100%' }} disabledDate={(d) => d.isAfter(new Date())} />
            </Form.Item>
            <Form.Item name="beneficiaire" label="Remis à" rules={[{ required: operation === 'remise' }]}>
              <Select options={[{ value: 'TITULAIRE', label: 'Titulaire' }, { value: 'MANDATAIRE', label: 'Mandataire (procuration)' }]} />
            </Form.Item>
            <Form.Item name="mandataire_nom" label="Nom du mandataire" hidden={beneficiaire !== 'MANDATAIRE'}
              rules={[{ required: operation === 'remise' && beneficiaire === 'MANDATAIRE', message: 'Nom du mandataire obligatoire' }]}>
              <Input maxLength={150} />
            </Form.Item>
            <Form.Item name="piece_presentee" label="Pièce présentée"><Input maxLength={150} placeholder="CNI n°…, procuration…" /></Form.Item>
            <Form.Item name="observations" label="Observations"><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
          </Form>
          <Alert type="info" showIcon message="La remise est définitive : elle ne se modifie ni ne se supprime." />
        </div>
        <div style={{ display: operation !== 'remise' ? 'block' : 'none' }}>
          {operation === 'annulation' && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="L'annulation est irréversible : le QR code affichera « annulé ». Une réémission exige ensuite une autorisation distincte." />}
          {operation === 'reemission' && <Alert type="info" showIcon style={{ marginBottom: 12 }} message="Autorise une nouvelle version (V2…) portant « Annule et remplace ». La génération se fait ensuite depuis l'onglet Éligibilité." />}
          {operation === 'reimpression_exceptionnelle' && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="La session est clôturée : la réimpression à l'identique est exceptionnelle et journalisée avec son motif." />}
          <Form form={formMotif} layout="vertical">
            <Form.Item name="motif" label="Motif" rules={[{ required: operation !== null && operation !== 'remise', min: 10, message: 'Motif d\'au moins 10 caractères' }]}>
              <Input.TextArea rows={3} maxLength={500} />
            </Form.Item>
          </Form>
        </div>
      </Modal>
    </>
  );
};

export default OngletRegistre;
