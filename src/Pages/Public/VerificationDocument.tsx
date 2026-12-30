import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShieldCheck, ShieldX, ShieldAlert, Loader2, AlertTriangle } from 'lucide-react';

/**
 * Vérification publique d'un document délivré (attestation, diplôme) — cible du QR imprimé.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * PAGE PUBLIQUE : AUCUNE AUTHENTIFICATION
 * ─────────────────────────────────────────────────────────────────────────────
 * Déclarée dans App.tsx AVANT le « /* » qui renvoie vers /login. N'utilise donc PAS
 * `apiFetch` (jeton de session, redirection sur 401) : un tiers qui scanne n'a ni l'un
 * ni l'autre. Le seul paramètre est le jeton `t` porté par le QR.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * CE QUE LA PAGE AFFIRME
 * ─────────────────────────────────────────────────────────────────────────────
 * Le statut vient du registre des documents délivrés (GET /api/verification-documents) :
 * authentique (en vigueur), annulé, remplacé par une version corrigée, ou introuvable.
 * Les informations affichées sont celles IMPRIMÉES sur le document, en nombre minimal,
 * pour que le vérificateur les compare au papier qu'il tient. Une erreur technique (429,
 * 500, réseau) n'est jamais présentée comme un document faux.
 */

const API = import.meta.env.VITE_API_URL_SERVER;

type Statut = 'authentique' | 'annule' | 'remplace' | 'introuvable';

type DocumentVerifie = {
  type_code: string;
  type_libelle: string;
  numero_document: string;
  emis_le: string | null;
  version: number;
  annee_academique: string | null;
  filiere: string | null;
  niveau: string | null;
  diplome: string | null;
  date_delivrance: string | null;
  titulaire: { nom: string | null; prenoms_initiales: string | null };
};

type Reponse = {
  success: boolean;
  statut?: Statut;
  message: string;
  document?: DocumentVerifie | null;
  remplace_par_numero?: string;
};

type Etat = 'chargement' | Statut | 'erreur';

const dateFr = (iso: string | null | undefined) => {
  if (!iso) return null;
  const [a, m, j] = iso.split('-');
  return a && m && j ? `${j}/${m}/${a}` : iso;
};

const PRESENTATION: Record<Statut, { titre: string; cadre: string; texte: string; icone: 'ok' | 'ko' | 'alerte' }> = {
  authentique: {
    titre: "Document authentique, délivré par l'IIPEA",
    cadre: 'border-green-200 bg-green-50',
    texte: 'text-green-800',
    icone: 'ok',
  },
  annule: {
    titre: 'Document ANNULÉ',
    cadre: 'border-red-200 bg-red-50',
    texte: 'text-red-800',
    icone: 'ko',
  },
  remplace: {
    titre: 'Document REMPLACÉ par une version corrigée',
    cadre: 'border-amber-200 bg-amber-50',
    texte: 'text-amber-800',
    icone: 'alerte',
  },
  introuvable: {
    titre: 'Aucun document ne correspond',
    cadre: 'border-red-200 bg-red-50',
    texte: 'text-red-800',
    icone: 'ko',
  },
};

const VerificationDocument = () => {
  const [parametres] = useSearchParams();
  const jeton = parametres.get('t');

  const [etat, setEtat] = useState<Etat>('chargement');
  const [reponse, setReponse] = useState<Reponse | null>(null);

  useEffect(() => {
    if (!jeton) {
      setEtat('introuvable');
      setReponse({ success: false, message: 'Aucun code de vérification fourni.' });
      return;
    }
    let actif = true;
    (async () => {
      try {
        const r = await fetch(`${API}/api/verification-documents?t=${encodeURIComponent(jeton)}`);
        const corps: Reponse = await r.json();
        if (!actif) return;
        setReponse(corps);
        if (r.ok && corps.success && corps.statut && corps.statut !== 'introuvable') setEtat(corps.statut);
        else if (r.status === 404) setEtat('introuvable');
        else setEtat('erreur');
      } catch {
        if (actif) {
          setEtat('erreur');
          setReponse({ success: false, message: 'Vérification momentanément indisponible.' });
        }
      }
    })();
    return () => {
      actif = false;
    };
  }, [jeton]);

  const doc = reponse?.document;
  const presentation = etat !== 'chargement' && etat !== 'erreur' ? PRESENTATION[etat] : null;
  const Icone = presentation?.icone === 'ok' ? ShieldCheck : presentation?.icone === 'alerte' ? ShieldAlert : ShieldX;

  const lignes: [string, string | null | undefined][] = doc
    ? [
        ['Document', doc.type_libelle],
        ['Numéro', doc.numero_document],
        ['Titulaire', `${doc.titulaire?.nom ?? ''} ${doc.titulaire?.prenoms_initiales ?? ''}`.trim()],
        ['Diplôme', doc.diplome],
        ['Filière', doc.filiere],
        ['Niveau', doc.niveau],
        ['Année académique', doc.annee_academique],
        ['Date de délivrance', doc.date_delivrance],
        ['Enregistré le', dateFr(doc.emis_le)],
        ['Version', doc.version > 1 ? `${doc.version} (version corrigée)` : String(doc.version)],
      ]
    : [];

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex flex-col items-center gap-3">
          <img src="/logo.png" alt="IIPEA" className="h-16 w-16 object-contain" />
          <div className="text-center">
            <h1 className="text-lg font-bold text-slate-800">Vérification d'un document délivré</h1>
            <p className="text-sm text-slate-500">
              Institut International Polytechnique des Élites d'Abidjan
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm" data-etat={etat}>
          {etat === 'chargement' && (
            <div className="flex items-center justify-center gap-3 py-8 text-slate-500">
              <Loader2 className="animate-spin" size={20} />
              Vérification en cours…
            </div>
          )}

          {presentation && (
            <div className={`mb-5 flex items-start gap-3 rounded-xl border p-4 ${presentation.cadre}`}>
              <Icone className={`mt-0.5 flex-shrink-0 ${presentation.texte}`} size={22} />
              <div>
                <p className={`font-semibold ${presentation.texte}`}>{presentation.titre}</p>
                <p className={`mt-1 text-sm ${presentation.texte}`}>
                  {reponse?.message ||
                    "Ce code n'a pas été émis par l'IIPEA, ou il a été mal recopié."}
                </p>
                {reponse?.remplace_par_numero && (
                  <p className={`mt-2 text-sm font-semibold ${presentation.texte}`}>
                    {etat === 'annule' ? 'Document réémis sous le numéro ' : 'Version en vigueur : n° '}
                    {reponse.remplace_par_numero}
                  </p>
                )}
              </div>
            </div>
          )}

          {doc && (
            <>
              <dl className="space-y-3">
                {lignes
                  .filter(([, valeur]) => valeur)
                  .map(([libelle, valeur]) => (
                    <div key={libelle} className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                      <dt className="text-sm text-slate-500">{libelle}</dt>
                      <dd className="text-right text-sm font-semibold text-slate-800">{valeur}</dd>
                    </div>
                  ))}
              </dl>
              <div className="mt-5 flex items-start gap-3 rounded-xl bg-slate-50 p-4">
                <AlertTriangle className="mt-0.5 flex-shrink-0 text-slate-400" size={18} />
                <p className="text-xs leading-relaxed text-slate-600">
                  Comparez ces informations avec le document présenté : nom, numéro et date doivent
                  être identiques. En cas de doute, contactez le service de la scolarité de l'IIPEA.
                </p>
              </div>
            </>
          )}

          {etat === 'erreur' && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <AlertTriangle className="mt-0.5 flex-shrink-0 text-amber-600" size={22} />
              <div>
                <p className="font-semibold text-amber-800">Vérification impossible pour l'instant</p>
                <p className="mt-1 text-sm text-amber-700">
                  {reponse?.message ||
                    'Le service est momentanément indisponible. Réessayez dans un instant.'}
                </p>
                <p className="mt-2 text-sm text-amber-700">
                  Ce message ne signifie pas que le document est faux.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default VerificationDocument;
