// Gestion des diplômes — module distinct des attestations en masse (backend /api/diplomes).
//
// Trois onglets : éligibilité (sélection, situation académique, aperçu, génération définitive),
// registre des diplômes (fiche, remise, réimpression, annulation, réémission), règles (état des
// décisions de l'établissement). Les règles non décidées sont affichées comme telles : tant
// qu'elles le restent, la génération définitive est refusée par le serveur.
import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Spin, Tabs } from 'antd';
import PageContainer from '../../Components/ui/PageContainer';
import { appelDiplomes, messageErreurDiplomes, type ReferentielDiplomes } from '../../lib/diplomes';
import OngletEligibilite from './diplomes/OngletEligibilite';
import OngletRegistre from './diplomes/OngletRegistre';
import OngletRegles from './diplomes/OngletRegles';

const DiplomesContenu = () => {
  const { message } = App.useApp();
  const [referentiel, setReferentiel] = useState<ReferentielDiplomes | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [versionRegistre, setVersionRegistre] = useState(0);

  const charger = useCallback(async () => {
    const r = await appelDiplomes<ReferentielDiplomes>('/referentiel');
    if (r.ok && r.body) { setReferentiel(r.body); setErreur(null); }
    else {
      const m = messageErreurDiplomes(r);
      setErreur(m); message.error(m);
    }
  }, [message]);

  useEffect(() => { charger(); }, [charger]);

  return (
    <PageContainer
      title="Gestion des diplômes"
      description={referentiel
        ? `Périmètre : ${referentiel.perimetre.site_nom ?? `site ${referentiel.perimetre.site_id}`}${referentiel.perimetre.ecole_nom ? ` — ${referentiel.perimetre.ecole_nom}` : ' — toutes les écoles du site'}`
        : 'Éligibilité, génération, registre et remise des diplômes'}
    >
      {erreur && <Alert type="error" showIcon message={erreur} style={{ marginBottom: 16 }} />}
      {!referentiel && !erreur && <Spin />}
      {referentiel && (
        <>
          {referentiel.installation && !referentiel.installation.complete && (
            <Alert type="error" showIcon style={{ marginBottom: 16 }}
              message={`Module Diplômes non installé sur la base de données de ce serveur (migration(s) ${referentiel.installation.migrations_manquantes.join(', ')} non appliquée(s))`}
              description={<>
                L'éligibilité et le registre ne peuvent pas être chargés. Objets manquants :
                <ul style={{ margin: '4px 0 0' }}>{referentiel.installation.manquants.map(m => <li key={m.objet}>{m.objet} (migration {m.migration})</li>)}</ul>
              </>} />
          )}
          {referentiel.parametrage.source === 'TEST' && (
            <Alert type="warning" showIcon style={{ marginBottom: 16 }}
              message="Paramétrage de TEST actif"
              description="Les règles appliquées sont fictives : tout document produit porte la mention « SPÉCIMEN — PARAMÉTRAGE DE TEST »." />
          )}
          {referentiel.parametrage.erreur_parametrage_test && (
            <Alert type="error" showIcon style={{ marginBottom: 16 }} message={referentiel.parametrage.erreur_parametrage_test} />
          )}
          <Tabs
            items={[
              { key: 'eligibilite', label: 'Éligibilité et génération',
                children: <OngletEligibilite referentiel={referentiel} onGeneration={() => setVersionRegistre(v => v + 1)} /> },
              { key: 'registre', label: 'Registre des diplômes',
                children: <OngletRegistre referentiel={referentiel} version={versionRegistre} /> },
              { key: 'regles', label: 'Règles et décisions', children: <OngletRegles referentiel={referentiel} /> },
            ]}
          />
        </>
      )}
    </PageContainer>
  );
};

// Enveloppe <App> OBLIGATOIRE : sans elle, `App.useApp()` (ici et dans les onglets) renvoie le
// contexte par défaut d'antd, dont `message` n'a aucune méthode → « message.error is not a
// function » à la première erreur API. Même schéma que ListesMinistere, AttestationsMasse.
const Diplomes = () => (
  <App>
    <DiplomesContenu />
  </App>
);

export default Diplomes;
