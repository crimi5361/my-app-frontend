// Onglet « Éligibilité et génération » : filtres, liste qualifiée, situation, aperçu, génération.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, App, Button, Col, Row, Select, Space, Tag, Tooltip } from 'antd';
import { EyeOutlined, FileDoneOutlined, ReloadOutlined, SolutionOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import Card from '../../../Components/ui/Card';
import DataTable from '../../../Components/ui/DataTable';
import StatCard from '../../../Components/ui/StatCard';
import StatusTag from '../../../Components/ui/StatusTag';
import type { SessionJury } from '../../../lib/attestations';
import {
  appelDiplomes, detailsErreur, messageErreurDiplomes, ouvrirDocumentDiplome,
  LIBELLE_CONDITION, LIBELLE_STATUT_DIPLOME, TON_CONDITION, TON_STATUT_DIPLOME,
  type LigneEligibilite, type ReferentielDiplomes, type ReponseEligibles,
} from '../../../lib/diplomes';
import SituationEtudiant from './SituationEtudiant';

interface Props { referentiel: ReferentielDiplomes; onGeneration: () => void }

const OngletEligibilite = ({ referentiel, onGeneration }: Props) => {
  const { message, modal } = App.useApp();
  const [anneeId, setAnneeId] = useState<number | undefined>(referentiel.annees[0]?.id);
  const [ecoleId, setEcoleId] = useState<number | undefined>(undefined);
  const [filiereId, setFiliereId] = useState<number | undefined>(undefined);
  const [niveauId, setNiveauId] = useState<number | undefined>(undefined);
  const [donnees, setDonnees] = useState<ReponseEligibles | null>(null);
  const [chargement, setChargement] = useState(false);
  const [selection, setSelection] = useState<number[]>([]);
  const [sessions, setSessions] = useState<SessionJury[]>([]);
  const [sessionId, setSessionId] = useState<number | undefined>(undefined);
  const [recherche, setRecherche] = useState('');
  const [situationDe, setSituationDe] = useState<number | null>(null);
  // Erreur du dernier chargement, affichée dans la page (distincte d'une liste vide).
  const [erreur, setErreur] = useState<{ message: string; details: string[] } | null>(null);
  useEffect(() => { setErreur(null); }, [anneeId, ecoleId, filiereId, niveauId]);

  const combos = useMemo(() => referentiel.combinaisons.filter(c => c.annee_academique_id === anneeId
    && (ecoleId === undefined || c.ecole_id === ecoleId)), [referentiel, anneeId, ecoleId]);
  const filieres = useMemo(() => [...new Map(combos.map(c => [c.filiere_id, c])).values()]
    .sort((a, b) => a.filiere_nom.localeCompare(b.filiere_nom)), [combos]);
  const niveaux = useMemo(() => combos.filter(c => c.filiere_id === filiereId), [combos, filiereId]);

  const chargerSessions = useCallback(async () => {
    if (!anneeId) return;
    const r = await appelDiplomes<{ sessions: SessionJury[] }>(`/sessions?anneeAcademiqueId=${anneeId}&statut=OUVERTE`);
    setSessions(r.ok && r.body ? r.body.sessions : []);
  }, [anneeId]);
  useEffect(() => { chargerSessions(); }, [chargerSessions]);

  const charger = useCallback(async () => {
    if (!anneeId || !filiereId || !niveauId) return;
    setChargement(true); setSelection([]); setErreur(null);
    const r = await appelDiplomes<ReponseEligibles>(`/eligibles?anneeAcademiqueId=${anneeId}&filiereId=${filiereId}&niveauId=${niveauId}`);
    setChargement(false);
    if (r.ok && r.body) setDonnees(r.body);
    else {
      const m = messageErreurDiplomes(r);
      setDonnees(null); setErreur({ message: m, details: detailsErreur(r.body) }); message.error(m);
    }
  }, [anneeId, filiereId, niveauId, message]);

  const session = sessions.find(s => s.id === sessionId) || null;
  const lignes = (donnees?.population || []).filter(l => !recherche
    || `${l.nom} ${l.prenoms} ${l.matricule ?? ''}`.toLowerCase().includes(recherche.toLowerCase()));
  const selectionnes = (donnees?.population || []).filter(l => selection.includes(l.etudiant_id));
  const tousEligibles = selectionnes.length > 0 && selectionnes.every(l => l.statut_diplome === 'ELIGIBLE');
  const manques = donnees?.manques_parametrage || [];

  const raisonGenerationImpossible = !referentiel.droits.generer ? 'Génération définitive réservée à l\'administration.'
    : manques.length ? 'Règles du diplôme non décidées : la génération définitive est impossible.'
    : !selectionnes.length ? 'Aucun étudiant sélectionné.'
    : !tousEligibles ? 'Seuls des étudiants « Éligible » peuvent être générés.'
    : !session ? 'Choisissez une session de jury ouverte.'
    : !session.date_session ? 'La session choisie n\'a pas de date de délibération.'
    : selectionnes.length > referentiel.lot_max ? `Lot limité à ${referentiel.lot_max} diplômes.`
    : null;

  const afficherRefus = (titre: string, body: unknown) => modal.error({
    title: titre,
    content: (
      <div>
        <p>{(body as { message?: string } | null)?.message || 'Opération refusée.'}</p>
        <ul style={{ maxHeight: 280, overflow: 'auto' }}>{detailsErreur(body).map((l, i) => <li key={i}>{l}</li>)}</ul>
      </div>
    ),
  });

  const apercu = async () => {
    if (!donnees?.contexte || !selectionnes.length) return;
    const q = new URLSearchParams({
      anneeAcademiqueId: String(anneeId), filiereId: String(filiereId), niveauId: String(niveauId),
      etudiant_ids: selectionnes.map(l => l.etudiant_id).join(','), ...(sessionId ? { sessionJuryId: String(sessionId) } : {}),
    });
    const r = await ouvrirDocumentDiplome(`/apercu?${q.toString()}`);
    if (!r.ok) afficherRefus('Aperçu impossible', r.body);
  };

  const generer = () => {
    if (raisonGenerationImpossible || !session) return;
    modal.confirm({
      title: `Générer ${selectionnes.length} diplôme(s) ?`,
      content: `Les diplômes seront inscrits au registre (session « ${session.intitule} », délibération du ${session.date_session}). `
        + 'Un diplôme inscrit ne se supprime pas : il ne peut ensuite qu\'être réimprimé à l\'identique ou annulé.',
      okText: 'Générer', cancelText: 'Annuler',
      onOk: async () => {
        const ids = selectionnes.map(l => l.etudiant_id);
        const r = await ouvrirDocumentDiplome('/generation', { methode: 'POST', corps: {
          anneeAcademiqueId: anneeId, filiereId, niveauId, etudiant_ids: ids, effectif_attendu: ids.length,
          confirmation: true, session_jury_id: session.id,
        } });
        if (!r.ok) { afficherRefus('Génération refusée', r.body); return; }
        message.success(`${r.entetes?.get('X-Diplomes-Emis') ?? '?'} diplôme(s) émis, ${r.entetes?.get('X-Diplomes-Reimprimes') ?? '?'} réimprimé(s) — ouverts dans un nouvel onglet.`);
        onGeneration(); charger(); chargerSessions();
      },
    });
  };

  const colonnes: ColumnsType<LigneEligibilite> = [
    { title: 'Étudiant', key: 'nom', render: (_, l) => <span><strong>{l.nom}</strong> {l.prenoms}</span>, sorter: (a, b) => a.nom.localeCompare(b.nom) },
    { title: 'Matricule', dataIndex: 'matricule', width: 150 },
    { title: 'Décision', dataIndex: 'decision', width: 110, render: (d: string | null) => d ? <Tag>{d}</Tag> : '—' },
    { title: 'Moy.', dataIndex: 'moyenne_generale', width: 70 },
    { title: 'Crédits', key: 'credits', width: 90, render: (_, l) => l.credits_total ? `${l.credits_valides}/${l.credits_total}` : '—' },
    { title: 'Statut', dataIndex: 'statut_diplome', width: 180,
      filters: Object.entries(LIBELLE_STATUT_DIPLOME).map(([value, text]) => ({ value, text })),
      onFilter: (v, l) => l.statut_diplome === v,
      render: (s: LigneEligibilite['statut_diplome']) => <StatusTag label={LIBELLE_STATUT_DIPLOME[s]} tone={TON_STATUT_DIPLOME[s]} /> },
    { title: 'Conditions', key: 'conditions', render: (_, l) => (
      <Space size={4} wrap>
        {l.conditions.filter(c => c.statut !== 'OK').map(c => (
          <Tooltip key={c.code} title={`${LIBELLE_CONDITION[c.statut]}${c.detail ? ` — ${c.detail}` : ''}`}>
            <span><StatusTag label={c.libelle} tone={TON_CONDITION[c.statut]} /></span>
          </Tooltip>
        ))}
        {l.conditions.every(c => c.statut === 'OK') && <StatusTag label="Toutes remplies" tone="success" />}
      </Space>
    ) },
    { title: 'Diplôme', key: 'existant', width: 130, render: (_, l) => l.diplome_existant
      ? <Tooltip title={l.diplome_existant.numero}><Tag color="green">{l.diplome_existant.remis ? 'remis' : 'généré'}</Tag></Tooltip> : '—' },
    { title: '', key: 'actions', width: 60, render: (_, l) => (
      <Tooltip title="Situation académique"><Button size="small" icon={<SolutionOutlined />} onClick={() => setSituationDe(l.etudiant_id)} /></Tooltip>
    ) },
  ];

  return (
    <>
      <Card style={{ marginBottom: 16 }}>
        <Row gutter={[12, 12]} align="bottom">
          <Col xs={24} md={4}>
            <div>Année</div>
            <Select style={{ width: '100%' }} value={anneeId} onChange={(v) => { setAnneeId(v); setFiliereId(undefined); setNiveauId(undefined); setDonnees(null); setSessionId(undefined); }}
              options={referentiel.annees.map(a => ({ value: a.id, label: a.annee }))} />
          </Col>
          <Col xs={24} md={5}>
            <div>École</div>
            <Select style={{ width: '100%' }} allowClear placeholder={referentiel.perimetre.ecole_nom || 'Toutes les écoles du site'}
              disabled={referentiel.perimetre.ecole_id !== null} value={ecoleId}
              onChange={(v) => { setEcoleId(v); setFiliereId(undefined); setNiveauId(undefined); setDonnees(null); }}
              options={referentiel.ecoles.map(e => ({ value: e.id, label: e.nom }))} />
          </Col>
          <Col xs={24} md={7}>
            <div>Filière</div>
            <Select style={{ width: '100%' }} showSearch optionFilterProp="label" value={filiereId} placeholder="Filière"
              onChange={(v) => { setFiliereId(v); setNiveauId(undefined); setDonnees(null); }}
              options={filieres.map(f => ({ value: f.filiere_id, label: `${f.filiere_nom}${f.filiere_sigle ? ` (${f.filiere_sigle})` : ''}` }))} />
          </Col>
          <Col xs={24} md={4}>
            <div>Niveau diplômant</div>
            <Select style={{ width: '100%' }} value={niveauId} placeholder="Niveau" onChange={(v) => { setNiveauId(v); setDonnees(null); }}
              options={niveaux.map(n => ({ value: n.niveau_id, label: `${n.niveau_libelle} (${n.effectif})` }))} />
          </Col>
          <Col xs={24} md={4}>
            <Button type="primary" icon={<ReloadOutlined />} disabled={!niveauId} loading={chargement} onClick={charger} block>Afficher</Button>
          </Col>
        </Row>
        <div style={{ marginTop: 8, color: 'var(--text-soft)', fontSize: 12 }}>
          Site : celui de votre compte. Filtrer par un autre site n'est pas possible (vue multi-sites non décidée).
        </div>
      </Card>

      {erreur && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }}
          message={`Impossible de charger les étudiants : ${erreur.message}`}
          description={erreur.details.length > 0 ? <ul style={{ margin: 0 }}>{erreur.details.map(d => <li key={d}>{d}</li>)}</ul> : undefined} />
      )}
      {donnees && donnees.recapitulatif.total === 0 && (
        <Alert type="info" showIcon style={{ marginBottom: 16 }}
          message="Aucun étudiant inscrit pour cette combinaison"
          description={`Aucun étudiant de ${donnees.contexte?.niveau ?? 'ce niveau'} — ${donnees.contexte?.filiere ?? 'cette filière'} (${donnees.contexte?.annee_academique ?? 'cette année'}) dans votre périmètre.`} />
      )}
      {donnees && donnees.recapitulatif.total > 0 && donnees.recapitulatif.eligibles === 0 && (
        <Alert type="warning" showIcon style={{ marginBottom: 16 }}
          message={`Aucun étudiant éligible au diplôme sur ${donnees.recapitulatif.total} inscrit(s)`}
          description={[
            donnees.recapitulatif.en_attente_decision ? `${donnees.recapitulatif.en_attente_decision} en attente d'une décision de l'établissement sur les règles du diplôme` : null,
            donnees.recapitulatif.a_completer ? `${donnees.recapitulatif.a_completer} dossier(s) à compléter` : null,
            donnees.recapitulatif.non_eligibles + donnees.recapitulatif.indeterminables
              ? `${donnees.recapitulatif.non_eligibles + donnees.recapitulatif.indeterminables} non éligible(s) ou indéterminable(s)` : null,
            donnees.recapitulatif.deja_delivres ? `${donnees.recapitulatif.deja_delivres} diplôme(s) déjà généré(s)` : null,
          ].filter(Boolean).join(' · ') + '. Le détail des conditions figure dans la colonne de chaque étudiant.'} />
      )}
      {donnees && (
        <>
          {manques.length > 0 && (
            <Alert type="info" showIcon style={{ marginBottom: 16 }}
              message={`${donnees.grade} : génération définitive impossible tant que l'établissement n'a pas décidé ces règles`}
              description={<ul style={{ margin: 0 }}>{manques.map(m => <li key={m}>{m}</li>)}</ul>} />
          )}
          <Row gutter={12} style={{ marginBottom: 16 }}>
            <Col span={4}><StatCard label="Étudiants" value={donnees.recapitulatif.total} /></Col>
            <Col span={4}><StatCard label="Éligibles" value={donnees.recapitulatif.eligibles} tone="success" /></Col>
            <Col span={4}><StatCard label="En attente de décision" value={donnees.recapitulatif.en_attente_decision} tone="info" /></Col>
            <Col span={4}><StatCard label="Dossier à compléter" value={donnees.recapitulatif.a_completer} tone="warning" /></Col>
            <Col span={4}><StatCard label="Non éligibles / indéterminables" value={donnees.recapitulatif.non_eligibles + donnees.recapitulatif.indeterminables} tone="danger" /></Col>
            <Col span={4}><StatCard label="Déjà générés" value={donnees.recapitulatif.deja_delivres} tone="gold" /></Col>
          </Row>
          <Card style={{ marginBottom: 16 }}>
            <Space wrap>
              <span>Session de jury :</span>
              <Select style={{ width: 380 }} allowClear placeholder="Session OUVERTE de l'année" value={sessionId} onChange={setSessionId}
                options={sessions.map(s => ({ value: s.id, label: `${s.intitule}${s.date_session ? ` — délibération ${s.date_session}` : ' — sans date'}${s.ecole_nom ? ` — ${s.ecole_nom}` : ''}` }))} />
              <Button icon={<EyeOutlined />} disabled={!selectionnes.length} onClick={apercu}>Aperçu ({selectionnes.length})</Button>
              <Tooltip title={raisonGenerationImpossible}>
                <Button type="primary" icon={<FileDoneOutlined />} disabled={!!raisonGenerationImpossible} onClick={generer}>
                  Générer les diplômes ({selectionnes.length})
                </Button>
              </Tooltip>
            </Space>
            <div style={{ marginTop: 8, color: 'var(--text-soft)', fontSize: 12 }}>
              Les sessions de jury se créent et s'ouvrent dans « Attestations en masse » (même registre de sessions).
              L'aperçu n'est jamais enregistré et porte la mention « DOCUMENT NON VALIDÉ ».
            </div>
          </Card>
          <DataTable<LigneEligibilite>
            columns={colonnes} dataSource={lignes} rowKey="etudiant_id" loading={chargement}
            searchValue={recherche} onSearchChange={setRecherche} searchPlaceholder="Nom, prénoms ou matricule"
            rowSelection={{
              selectedRowKeys: selection,
              onChange: (cles) => setSelection(cles.map(Number)),
              getCheckboxProps: (l) => ({ disabled: !['ELIGIBLE', 'EN_ATTENTE_DECISION'].includes(l.statut_diplome) }),
            }}
            emptyTitle="Aucun étudiant" emptyDescription="Aucun inscrit pour cette combinaison dans votre périmètre."
          />
        </>
      )}
      <SituationEtudiant etudiantId={situationDe} anneeAcademiqueId={anneeId ?? null} onClose={() => setSituationDe(null)} />
    </>
  );
};

export default OngletEligibilite;
