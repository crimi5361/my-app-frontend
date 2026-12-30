/* eslint-disable @typescript-eslint/no-explicit-any */
// Fiche d'un document délivré et son cycle de vie (phase 3) : statut, versions, historique,
// copie de consultation, réimpression (ordinaire ou exceptionnelle), correction (nouvelle
// version), annulation, demandes de rectification.
//
// Les actions proposées sont celles que le SERVEUR déclare permises (`actions`, calculées
// d'après le rôle, le statut du document et celui de sa session) ; il revérifie tout.
// Toute opération irréversible passe par une confirmation avec motif obligatoire.
import { useCallback, useEffect, useState } from 'react';
import {
  Alert, App, Button, Checkbox, Descriptions, Drawer, Input, Modal, Radio, Select, Space, Table, Tag, Timeline, Typography,
} from 'antd';
import {
  EditOutlined, EyeOutlined, FileTextOutlined, PrinterOutlined, StopOutlined, MessageOutlined, RedoOutlined,
} from '@ant-design/icons';
import StatusTag from '../../Components/ui/StatusTag';
import { appelAttestations, LIBELLE_STATUT_SESSION, ouvrirDocumentAttestation } from '../../lib/attestations';

const { Text } = Typography;
const MOTIF_MIN = 10;
const dateHeure = (v: string | null) => (v ? new Date(v).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const STATUT_DOC: Record<string, { label: string; tone: 'success' | 'danger' | 'warning' }> = {
  delivre: { label: 'En vigueur', tone: 'success' },
  annule: { label: 'Annulé', tone: 'danger' },
  remplace: { label: 'Remplacé', tone: 'warning' },
};
const EVENEMENT: Record<string, { libelle: string; couleur: string }> = {
  EMISSION: { libelle: 'Émission', couleur: 'green' },
  REIMPRESSION: { libelle: 'Réimpression', couleur: 'blue' },
  REIMPRESSION_EXCEPTIONNELLE: { libelle: 'Réimpression exceptionnelle', couleur: 'orange' },
  CORRECTION: { libelle: 'Correction — nouvelle version', couleur: 'purple' },
  REMPLACEMENT: { libelle: 'Remplacée', couleur: 'gray' },
  ANNULATION: { libelle: 'Annulation', couleur: 'red' },
  DEMANDE_RECTIFICATION: { libelle: 'Demande', couleur: 'gold' },
  DEMANDE_CLASSEE: { libelle: 'Demande classée', couleur: 'gray' },
  REEMISSION_AUTORISEE: { libelle: 'Réémission autorisée', couleur: 'cyan' },
};

const LIBELLE_CHAMP: Record<string, string> = {
  'titulaire.nom': 'nom', 'titulaire.prenoms': 'prénoms', 'titulaire.identifiant': 'identifiant imprimé',
  'titulaire.civilite': 'civilité', 'titulaire.date_naissance': 'date de naissance', 'titulaire.lieu_naissance': 'lieu de naissance',
  'cursus.annee_academique': 'année académique', 'cursus.filiere': 'filière', 'cursus.niveau': 'niveau', 'cursus.diplome': 'diplôme',
  'resultat.decision': 'décision', 'resultat.moyenne_generale': 'moyenne', 'resultat.credits_valides': 'crédits validés',
  'resultat.credits_total': 'crédits', 'rendu.date_delivrance': 'date de délivrance', 'rendu.signataire': 'signataire',
  'rendu.representant': 'représentant', 'rendu.session_jury': 'session de jury',
};

type Operation = null | 'reimpression_exceptionnelle' | 'correction' | 'annulation' | 'demande' | 'reemission' | { classer: number };

interface Props {
  reference: string | null;
  onClose: () => void;
  /** Le registre se recharge après une opération qui change un statut. */
  onModification: () => void;
}

const FicheDocument = ({ reference, onClose, onModification }: Props) => {
  const { message, modal } = App.useApp();
  const [refCourante, setRefCourante] = useState<string | null>(reference);
  const [fiche, setFiche] = useState<any | null>(null);
  const [chargement, setChargement] = useState(false);
  const [operation, setOperation] = useState<Operation>(null);
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  // Correction
  const [dateOption, setDateOption] = useState<'originale' | 'du_jour'>('originale');
  const [proposition, setProposition] = useState<any | null>(null);
  const [exceptionnelleConfirmee, setExceptionnelleConfirmee] = useState(false);
  // Demande
  const [nature, setNature] = useState<'RECTIFICATION' | 'ANNULATION'>('RECTIFICATION');
  const [precisions, setPrecisions] = useState('');

  useEffect(() => { setRefCourante(reference); }, [reference]);

  const charger = useCallback(async () => {
    if (!refCourante) { setFiche(null); return; }
    setChargement(true);
    const r = await appelAttestations<{ document?: any; message?: string }>(`/registre/${encodeURIComponent(refCourante)}`);
    setChargement(false);
    if (!r.ok) { message.error(r.body?.message || 'Document introuvable'); setFiche(null); return; }
    setFiche(r.body?.document);
  }, [refCourante, message]);

  useEffect(() => { charger(); }, [charger]);

  const fermerOperation = () => {
    setOperation(null); setMotif(''); setProposition(null); setExceptionnelleConfirmee(false);
    setDateOption('originale'); setPrecisions(''); setNature('RECTIFICATION');
  };

  const erreur = (titre: string, body: any, status: number) => modal.error({
    title: titre,
    content: (
      <div>
        <p style={{ marginTop: 0 }}>{body?.message || `Erreur ${status}`}</p>
        {Array.isArray(body?.details?.manques) && <ul style={{ paddingLeft: 18 }}>{body.details.manques.map((m: string) => <li key={m}>{m}</li>)}</ul>}
      </div>
    ),
  });

  const ref = fiche?.numero_document as string | undefined;
  const chemin = (suffixe = '') => `/registre/${encodeURIComponent(ref || '')}${suffixe}`;

  /* ── Documents ouverts dans un onglet ── */
  const consulter = async (numero: string) => {
    const r = await ouvrirDocumentAttestation(`/registre/${encodeURIComponent(numero)}/consultation`);
    if (!r.ok) erreur('Consultation impossible', r.body, r.status);
  };

  const reimprimer = () => modal.confirm({
    title: `Réimprimer ${ref} ?`,
    content: 'Le document est reproduit à l\'identique depuis son instantané d\'émission. La réimpression est inscrite à son historique.',
    okText: 'Réimprimer',
    cancelText: 'Annuler',
    onOk: async () => {
      const r = await ouvrirDocumentAttestation(chemin('/reimpression'), { methode: 'POST', corps: {} });
      if (!r.ok) { erreur('Réimpression refusée', r.body, r.status); return; }
      charger();
    },
  });

  /* ── Opérations avec motif ── */
  const motifValide = motif.trim().length >= MOTIF_MIN;

  const ouvrirCorrection = async () => {
    setOperation('correction');
    await chargerProposition('originale');
  };
  const chargerProposition = async (option: 'originale' | 'du_jour') => {
    setDateOption(option);
    setProposition(null);
    const r = await appelAttestations<{ proposition: any }>(`${chemin('/correction')}?dateDelivrance=${option}`);
    if (!r.ok) { erreur('Correction impossible', r.body, r.status); fermerOperation(); return; }
    setProposition(r.body?.proposition);
  };

  const executer = async () => {
    if (!fiche || !operation) return;
    setEnvoi(true);
    try {
      if (operation === 'reimpression_exceptionnelle') {
        const r = await ouvrirDocumentAttestation(chemin('/reimpression'), { methode: 'POST', corps: { exceptionnelle: true, motif } });
        if (!r.ok) { erreur('Réimpression refusée', r.body, r.status); return; }
      } else if (operation === 'correction') {
        const r = await ouvrirDocumentAttestation(chemin('/correction'), {
          methode: 'POST',
          corps: { motif, confirmation: true, dateDelivrance: dateOption, exceptionnelle: proposition?.procedure_exceptionnelle === true },
        });
        if (!r.ok) { erreur('Correction refusée', r.body, r.status); return; }
        message.success(`Version ${proposition?.version_proposee} créée ; ${ref} est conservée comme version remplacée.`);
        onModification();
        setRefCourante(proposition?.version_proposee || ref);
      } else if (operation === 'annulation') {
        const r = await appelAttestations(chemin('/annulation'), { methode: 'POST', corps: { motif, confirmation: true } });
        if (!r.ok) { erreur('Annulation refusée', r.body, r.status); return; }
        message.success(`${ref} est annulé. Il reste consultable au registre.`);
        onModification();
      } else if (operation === 'reemission') {
        const r = await appelAttestations(chemin('/reemission-autorisation'), { methode: 'POST', corps: { motif, confirmation: true } });
        if (!r.ok) { erreur('Autorisation refusée', r.body, r.status); return; }
        message.success('Réémission autorisée. Elle se fera par la génération habituelle, dans une session ouverte.');
        onModification();
      } else if (operation === 'demande') {
        const r = await appelAttestations(chemin('/demandes'), { methode: 'POST', corps: { nature, motif, precisions } });
        if (!r.ok) { erreur('Demande refusée', r.body, r.status); return; }
        message.success('Demande enregistrée. Elle est visible dans l\'historique du document.');
        onModification();
      } else if (typeof operation === 'object') {
        const r = await appelAttestations(chemin(`/demandes/${operation.classer}/classement`), { methode: 'POST', corps: { motif } });
        if (!r.ok) { erreur('Classement refusé', r.body, r.status); return; }
        message.success('Demande classée.');
        onModification();
      }
      fermerOperation();
      charger();
    } finally {
      setEnvoi(false);
    }
  };

  const correctionPrete = !!proposition && proposition.differences.length > 0 && motifValide
    && (!proposition.procedure_exceptionnelle || exceptionnelleConfirmee);
  const peutValider = operation === 'correction' ? correctionPrete : motifValide;

  const titreOperation = operation === 'reimpression_exceptionnelle' ? 'Réimpression exceptionnelle'
    : operation === 'correction' ? 'Corriger le document — nouvelle version'
    : operation === 'annulation' ? 'Annuler le document'
    : operation === 'demande' ? 'Demander une rectification'
    : operation === 'reemission' ? 'Autoriser la réémission'
    : operation ? 'Classer la demande' : '';

  const a = fiche?.actions || {};
  const statut = fiche ? STATUT_DOC[fiche.statut] : null;

  return (
    <Drawer
      open={!!reference}
      onClose={onClose}
      width={720}
      loading={chargement && !fiche}
      title={fiche ? (
        <Space size={10}>
          <span style={{ fontFamily: 'ui-monospace, monospace' }}>{fiche.numero_document}</span>
          {statut && <StatusTag label={statut.label} tone={statut.tone} />}
        </Space>
      ) : ''}
    >
      {fiche && (
        <>
          {fiche.statut !== 'delivre' && (
            <Alert
              type={fiche.statut === 'annule' ? 'error' : 'warning'}
              showIcon
              style={{ marginBottom: 12 }}
              message={fiche.statut === 'annule'
                ? `Document annulé le ${dateHeure(fiche.annule_le)} — ${fiche.motif_annulation}`
                : `Version remplacée par ${fiche.versions.find((v: any) => Number(v.remplace_document_id) === Number(fiche.id))?.numero_document || 'une version ultérieure'}`}
              description={<>
                Il reste au registre et se consulte en copie filigranée ; il ne se réimprime plus.
                {fiche.reemission && (
                  <div style={{ marginTop: 6 }}>
                    {fiche.reemission.statut === 'NON_AUTORISEE' && "Réémission : non autorisée. Seul un administrateur peut l'autoriser."}
                    {fiche.reemission.statut === 'AUTORISEE' && `Réémission autorisée le ${dateHeure(fiche.reemission.autorisation?.le)} par ${fiche.reemission.autorisation?.par} (« ${fiche.reemission.autorisation?.motif} ») — à générer dans une session ouverte.`}
                    {fiche.reemission.statut === 'REEMISE' && `Réémis sous la référence ${fiche.reemission.nouvelle_version}.`}
                  </div>
                )}
              </>}
            />
          )}

          <Space wrap style={{ marginBottom: 14 }}>
            <Button icon={<EyeOutlined />} onClick={() => consulter(fiche.numero_document)}>Copie de consultation</Button>
            {a.reimprimer && <Button icon={<PrinterOutlined />} onClick={reimprimer}>Réimprimer</Button>}
            {a.reimprimer_exceptionnellement && (
              <Button icon={<PrinterOutlined />} onClick={() => setOperation('reimpression_exceptionnelle')}>Réimpression exceptionnelle</Button>
            )}
            {a.corriger && <Button icon={<EditOutlined />} onClick={ouvrirCorrection}>Corriger</Button>}
            {a.annuler && <Button danger icon={<StopOutlined />} onClick={() => setOperation('annulation')}>Annuler</Button>}
            {a.autoriser_reemission && <Button icon={<RedoOutlined />} onClick={() => setOperation('reemission')}>Autoriser la réémission</Button>}
            {a.demander_rectification && !a.corriger && (
              <Button icon={<MessageOutlined />} onClick={() => setOperation('demande')}>Demander une rectification</Button>
            )}
          </Space>

          <Descriptions column={1} size="small" bordered labelStyle={{ width: 170 }}>
            <Descriptions.Item label="Type">{fiche.type_libelle} {fiche.version > 1 && <Tag>version {fiche.version}</Tag>}</Descriptions.Item>
            <Descriptions.Item label="Étudiant">{fiche.etudiant_nom} {fiche.etudiant_prenoms} — {fiche.matricule_iipea}</Descriptions.Item>
            <Descriptions.Item label="Session de jury">
              {fiche.session_intitule} {fiche.session_statut && <Tag>{LIBELLE_STATUT_SESSION[fiche.session_statut as keyof typeof LIBELLE_STATUT_SESSION]}</Tag>}
            </Descriptions.Item>
            <Descriptions.Item label="Année · site · école">{fiche.annee_libelle} · {fiche.site_nom}{fiche.ecole_nom ? ` · ${fiche.ecole_nom}` : ''}</Descriptions.Item>
            <Descriptions.Item label="Parcours">{fiche.niveau_libelle} — {fiche.filiere_nom}</Descriptions.Item>
            <Descriptions.Item label="Émis">{dateHeure(fiche.emis_le)} par {fiche.emis_par_nom || '—'}{fiche.lot_id ? ` (lot ${fiche.lot_id})` : ''}</Descriptions.Item>
            <Descriptions.Item label="Imprimé">
              Délivré le {fiche.imprime?.date_delivrance || '—'} · signé {fiche.imprime?.signataire || '—'}
              {fiche.imprime?.titulaire?.lieu_naissance ? ` · né(e) à ${fiche.imprime.titulaire.lieu_naissance}` : ''}
            </Descriptions.Item>
            <Descriptions.Item label="Intégrité">
              {fiche.integrite_verifiee ? <StatusTag label="Empreinte vérifiée" tone="success" /> : <StatusTag label="Empreinte non concordante" tone="danger" />}
            </Descriptions.Item>
          </Descriptions>

          {fiche.versions.length > 1 && (
            <>
              <div style={{ fontWeight: 600, margin: '18px 0 8px' }}>Versions</div>
              <Table
                size="small"
                pagination={false}
                rowKey="id"
                dataSource={fiche.versions}
                columns={[
                  { title: 'Référence', dataIndex: 'numero_document', render: (v: string) => (
                    v === fiche.numero_document ? <Text strong style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12 }}>{v}</Text>
                      : <Button type="link" size="small" style={{ padding: 0, fontFamily: 'ui-monospace, monospace', fontSize: 12 }} onClick={() => setRefCourante(v)}>{v}</Button>) },
                  { title: 'Statut', dataIndex: 'statut', width: 110, render: (s: string) => <StatusTag label={STATUT_DOC[s]?.label || s} tone={STATUT_DOC[s]?.tone || 'neutral'} /> },
                  { title: 'Émise', dataIndex: 'emis_le', width: 150, render: (v: string, x: any) => <span style={{ fontSize: 12 }}>{dateHeure(v)}<br />{x.emis_par_nom}</span> },
                  { title: '', key: 'voir', width: 50, render: (_: unknown, x: any) => <Button size="small" icon={<FileTextOutlined />} onClick={() => consulter(x.numero_document)} aria-label="Copie" /> },
                ]}
              />
            </>
          )}

          {fiche.demandes_en_attente.length > 0 && (
            <Alert
              type="warning"
              showIcon
              style={{ marginTop: 16 }}
              message={`${fiche.demandes_en_attente.length} demande(s) en attente`}
              description={fiche.demandes_en_attente.map((d: any) => (
                <div key={d.id} style={{ marginTop: 4 }}>
                  <b>{d.details?.nature === 'ANNULATION' ? 'Annulation' : 'Rectification'}</b> — {d.motif}
                  {d.details?.precisions ? ` (${d.details.precisions})` : ''} — {d.utilisateur_nom}, {dateHeure(d.cree_le)}
                  {a.classer_demande && <Button size="small" type="link" onClick={() => setOperation({ classer: d.id })}>Classer</Button>}
                </div>
              ))}
            />
          )}

          <div style={{ fontWeight: 600, margin: '18px 0 10px' }}>Historique</div>
          <Timeline
            items={fiche.historique.map((e: any) => ({
              color: EVENEMENT[e.type_evenement]?.couleur || 'blue',
              children: (
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {EVENEMENT[e.type_evenement]?.libelle || e.type_evenement}
                    {e.details?.exceptionnelle && <Tag color="orange" style={{ marginLeft: 6 }}>exceptionnelle</Tag>}
                    <span style={{ fontWeight: 400, fontFamily: 'ui-monospace, monospace', fontSize: 11.5, marginLeft: 8, color: 'var(--text-soft)' }}>{e.numero_document}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>{dateHeure(e.cree_le)} — {e.utilisateur_nom || '—'}{e.lot_id ? ` — lot ${e.lot_id}` : ''}</div>
                  {e.motif && <div style={{ fontSize: 12.5, marginTop: 2 }}>Motif : {e.motif}</div>}
                  {e.details?.champs_modifies && <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Champs corrigés : {e.details.champs_modifies.map((c: string) => LIBELLE_CHAMP[c] || c).join(', ')}</div>}
                  {e.details?.reemission_apres_annulation && <div style={{ fontSize: 12, color: 'var(--text-soft)' }}>Réémission après l'annulation de {e.details.reemission_apres_annulation}</div>}
                </div>
              ),
            }))}
          />
        </>
      )}

      <Modal
        open={!!operation}
        title={titreOperation}
        width={operation === 'correction' ? 680 : 520}
        okText={operation === 'correction' ? `Créer ${proposition?.version_proposee || 'la nouvelle version'}`
          : operation === 'annulation' ? 'Annuler définitivement' : 'Valider'}
        okButtonProps={{ disabled: !peutValider, danger: operation === 'annulation', loading: envoi }}
        cancelText="Fermer"
        onOk={executer}
        onCancel={fermerOperation}
        destroyOnHidden
      >
        {operation === 'annulation' && (
          <Alert type="error" showIcon style={{ marginBottom: 12 }} message="Opération irréversible"
            description="Le document sera marqué annulé. Il n'est pas supprimé : sa référence, son contenu et son historique restent au registre." />
        )}
        {operation === 'reimpression_exceptionnelle' && (
          <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="Session de jury clôturée"
            description="La session n'est pas rouverte. Le document est reproduit à l'identique et la réimpression est tracée comme exceptionnelle." />
        )}
        {operation === 'demande' && (
          <Space direction="vertical" style={{ width: '100%', marginBottom: 12 }}>
            <Select value={nature} onChange={setNature} style={{ width: '100%' }}
              options={[{ value: 'RECTIFICATION', label: 'Rectification du document' }, { value: 'ANNULATION', label: 'Annulation du document' }]} />
            <Input placeholder="Précisions (facultatif)" value={precisions} onChange={(e) => setPrecisions(e.target.value)} maxLength={2000} />
          </Space>
        )}
        {operation === 'correction' && (
          <div style={{ marginBottom: 12 }}>
            <Alert type="info" showIcon style={{ marginBottom: 12 }}
              message="La nouvelle version est régénérée depuis le dossier de l'étudiant"
              description="Corrigez d'abord le dossier dans la scolarité (état civil, identifiant…). La version actuelle est conservée à l'identique et marquée remplacée." />
            <div style={{ marginBottom: 8 }}>
              <span style={{ marginRight: 10 }}>Date de délivrance :</span>
              <Radio.Group value={dateOption} onChange={(e) => chargerProposition(e.target.value)}
                options={[{ value: 'originale', label: "celle d'origine" }, { value: 'du_jour', label: 'celle du jour' }]} />
            </div>
            {!proposition ? <Text type="secondary">Comparaison en cours…</Text> : proposition.differences.length === 0 ? (
              <Alert type="warning" showIcon message="Aucune différence avec la version en vigueur : rien à corriger." />
            ) : (
              <Table size="small" pagination={false} rowKey="champ" dataSource={proposition.differences}
                columns={[
                  { title: 'Information', dataIndex: 'libelle', width: 150 },
                  { title: 'Version en vigueur', dataIndex: 'avant', render: (v: string | null) => v ?? '—' },
                  { title: `Nouvelle version (${proposition.version_proposee})`, dataIndex: 'apres', render: (v: string | null) => <b>{v ?? '—'}</b> },
                ]} />
            )}
            {proposition?.procedure_exceptionnelle && (
              <Alert type="warning" showIcon style={{ marginTop: 12 }} message="Procédure exceptionnelle : session clôturée"
                description={
                  <Checkbox checked={exceptionnelleConfirmee} onChange={(e) => setExceptionnelleConfirmee(e.target.checked)}>
                    Je confirme cette correction exceptionnelle. La session n'est ni rouverte ni modifiée ; la nouvelle version y est rattachée.
                  </Checkbox>
                } />
            )}
            {proposition && proposition.differences.length > 0 && (
              <Button style={{ marginTop: 12 }} icon={<EyeOutlined />}
                onClick={async () => {
                  const r = await ouvrirDocumentAttestation(`${chemin('/correction/apercu')}?dateDelivrance=${dateOption}`);
                  if (!r.ok) erreur('Aperçu impossible', r.body, r.status);
                }}>
                Aperçu de la nouvelle version
              </Button>
            )}
          </div>
        )}
        <Input.TextArea
          rows={3}
          maxLength={2000}
          placeholder={`Motif obligatoire (${MOTIF_MIN} caractères au moins)`}
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          status={motif && !motifValide ? 'warning' : undefined}
        />
      </Modal>
    </Drawer>
  );
};

export default FicheDocument;
