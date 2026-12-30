// Onglet « Règles et décisions » : lecture seule du paramétrage du module (serveur).
import { Alert, Table, Tag } from 'antd';
import Card from '../../../Components/ui/Card';
import { libelleValeurRegle, type ReferentielDiplomes, type RegleParametrage } from '../../../lib/diplomes';

const OngletRegles = ({ referentiel }: { referentiel: ReferentielDiplomes }) => {
  const { parametrage } = referentiel;
  const bloque = parametrage.types.some(t => t.manques.length > 0);
  return (
    <>
      <Alert
        type={bloque ? 'info' : 'success'} showIcon style={{ marginBottom: 16 }}
        message={bloque ? 'Des règles du diplôme ne sont pas encore décidées par l\'établissement'
          : 'Toutes les règles sont renseignées'}
        description={bloque
          ? 'Une règle « Non décidée » bloque la génération définitive. La liste d\'éligibilité et l\'aperçu restent disponibles ; '
            + 'chaque condition concernée y apparaît comme « Règle non décidée ». Décider une règle se fait dans le code du serveur '
            + '(services/diplomeRegles.service.js), jamais depuis cet écran.'
          : undefined}
      />
      <Alert type="warning" showIcon style={{ marginBottom: 16 }}
        message="Niveaux couverts : Licence 3, Licence 3 Pro, Master 2, Master 2 Pro. Le BTS n'est pas couvert (décision non prise)." />
      {parametrage.types.map(t => (
        <Card key={t.code} title={<span>{t.grade} <Tag>{t.niveau}</Tag><Tag color="blue">{t.code}</Tag></span>} style={{ marginBottom: 16 }}>
          <Table<RegleParametrage>
            size="small" pagination={false} rowKey="cle" dataSource={t.regles}
            columns={[
              { title: 'Règle', dataIndex: 'libelle' },
              { title: 'Décision', dataIndex: 'decision', width: 100 },
              { title: 'Valeur', dataIndex: 'valeur', render: (v: unknown) => (v === null || v === undefined
                ? <Tag color="red">Non décidée</Tag> : libelleValeurRegle(v)) },
            ]}
          />
        </Card>
      ))}
    </>
  );
};

export default OngletRegles;
