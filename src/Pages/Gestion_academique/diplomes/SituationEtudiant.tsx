// Tiroir « Situation académique » d'un étudiant (lecture seule, /api/diplomes/etudiants/:id/situation).
import { useEffect, useState } from 'react';
import { Alert, Descriptions, Drawer, Empty, Spin, Table, Tag } from 'antd';
import { appelDiplomes } from '../../../lib/diplomes';

interface Situation {
  etudiant: { id: number; nom: string; prenoms: string; matricule: string | null; groupe: string | null };
  position: { niveau: string; filiere: string };
  scolarite: { statut_paiement: string | null; reste: number | null };
  resultat: {
    type_traitement: string; decision: string; moyenne_generale: number; credits_valides: number; credits_total: number;
    s1: { moyenne: number; credits: number; credits_total: number; decision: string };
    s2: { moyenne: number; credits: number; credits_total: number; decision: string };
    ues: { ue_id: number; libelle: string; semestre_id: number; credits: number; credits_valides: number; moyenne: number; valide: boolean;
      matieres: { nom: string; coefficient: number; moyenne: number; a_note: boolean; valide: boolean; non_classe: boolean }[] }[];
  } | null;
  erreur_calcul: string | null;
  memoires: { id: number; theme: string; statut: string }[];
  documents: { numero_document: string; type_libelle: string; statut: string; annee_libelle: string; remis: boolean }[];
}

interface Props { etudiantId: number | null; anneeAcademiqueId: number | null; onClose: () => void }

const SituationEtudiant = ({ etudiantId, anneeAcademiqueId, onClose }: Props) => {
  const [situation, setSituation] = useState<Situation | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!etudiantId || !anneeAcademiqueId) return;
    let actif = true;
    setSituation(null); setErreur(null);
    appelDiplomes<{ situation: Situation; message?: string }>(`/etudiants/${etudiantId}/situation?anneeAcademiqueId=${anneeAcademiqueId}`)
      .then(r => {
        if (!actif) return;
        if (r.ok && r.body) setSituation(r.body.situation);
        else setErreur(r.body?.message || `Erreur ${r.status}`);
      });
    return () => { actif = false; };
  }, [etudiantId, anneeAcademiqueId]);

  const r = situation?.resultat;
  return (
    <Drawer open={!!etudiantId} onClose={onClose} width={760} title="Situation académique">
      {erreur && <Alert type="error" showIcon message={erreur} />}
      {!situation && !erreur && <Spin />}
      {situation && (
        <>
          <Descriptions size="small" column={2} bordered style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Étudiant" span={2}>{situation.etudiant.nom} {situation.etudiant.prenoms}</Descriptions.Item>
            <Descriptions.Item label="Matricule">{situation.etudiant.matricule || '—'}</Descriptions.Item>
            <Descriptions.Item label="Groupe">{situation.etudiant.groupe || '—'}</Descriptions.Item>
            <Descriptions.Item label="Niveau">{situation.position.niveau}</Descriptions.Item>
            <Descriptions.Item label="Filière">{situation.position.filiere}</Descriptions.Item>
            <Descriptions.Item label="Scolarité">{situation.scolarite.statut_paiement || 'non renseignée'}</Descriptions.Item>
            <Descriptions.Item label="Reste à payer">{situation.scolarite.reste ?? '—'}</Descriptions.Item>
          </Descriptions>
          {situation.erreur_calcul && <Alert type="warning" showIcon message={`Résultat non calculable : ${situation.erreur_calcul}`} style={{ marginBottom: 16 }} />}
          {r && (
            <>
              <Descriptions size="small" column={3} bordered title="Résultat annuel (moteur PV, recalculé à la lecture)" style={{ marginBottom: 16 }}>
                <Descriptions.Item label="Décision"><Tag>{r.decision}</Tag></Descriptions.Item>
                <Descriptions.Item label="Moyenne">{r.moyenne_generale}</Descriptions.Item>
                <Descriptions.Item label="Crédits">{r.credits_valides} / {r.credits_total}</Descriptions.Item>
                <Descriptions.Item label="Semestre 1">{r.s1.moyenne} — {r.s1.credits}/{r.s1.credits_total} — {r.s1.decision}</Descriptions.Item>
                <Descriptions.Item label="Semestre 2">{r.s2.moyenne} — {r.s2.credits}/{r.s2.credits_total} — {r.s2.decision}</Descriptions.Item>
                <Descriptions.Item label="Traitement">{r.type_traitement}</Descriptions.Item>
              </Descriptions>
              <Alert type="info" showIcon style={{ marginBottom: 12 }}
                message="Les crédits affichés sont les coefficients des matières (règle du moteur PV) ; aucun résultat des années antérieures n'existe en base." />
              <Table
                size="small" rowKey="ue_id" pagination={false} dataSource={r.ues} style={{ marginBottom: 16 }}
                expandable={{ expandedRowRender: (ue) => (
                  <Table size="small" rowKey="nom" pagination={false} dataSource={ue.matieres}
                    columns={[
                      { title: 'Matière', dataIndex: 'nom' },
                      { title: 'Coef.', dataIndex: 'coefficient', width: 70 },
                      { title: 'Moyenne', width: 110, render: (_: unknown, m) => (m.a_note ? m.moyenne : <Tag color="red">sans note</Tag>) },
                      { title: 'Validée', width: 80, render: (_: unknown, m) => (m.non_classe ? 'non suivie' : m.valide ? 'oui' : 'non') },
                    ]} />
                ) }}
                columns={[
                  { title: 'Sem.', dataIndex: 'semestre_id', width: 60 },
                  { title: 'UE', dataIndex: 'libelle' },
                  { title: 'Moyenne', dataIndex: 'moyenne', width: 90 },
                  { title: 'Crédits', width: 100, render: (_: unknown, ue) => `${ue.credits_valides} / ${ue.credits}` },
                ]}
              />
            </>
          )}
          <Descriptions size="small" column={1} bordered title="Mémoire et documents">
            <Descriptions.Item label="Mémoire(s)">
              {situation.memoires.length ? situation.memoires.map(m => <div key={m.id}><Tag>{m.statut}</Tag> {m.theme}</div>) : 'aucun'}
            </Descriptions.Item>
            <Descriptions.Item label="Documents délivrés">
              {situation.documents.length
                ? situation.documents.map(d => <div key={d.numero_document}>{d.type_libelle} — {d.numero_document} <Tag>{d.statut}</Tag>{d.remis && <Tag color="green">remis</Tag>}</div>)
                : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Aucun document" />}
            </Descriptions.Item>
          </Descriptions>
        </>
      )}
    </Drawer>
  );
};

export default SituationEtudiant;
