import Link from 'next/link';
import ItinerairesClientPage from './ItinerairesClientPage';
import AppSeoFooter from '@/components/AppSeoFooter';
import { PageStructuredData } from '@/components/StructuredData';

const ITINERARY_FAQS = [
  {
    question: 'Comment aller de Gerzat à Place de Jaude en bus et tram T2C ?',
    answer:
      'Depuis Gerzat Champfleuri ou Patural, empruntez la ligne Express E1 jusqu’à l’arrêt 1er Mai puis effectuez la correspondance avec le Tram A en direction de La Pardieu Gare jusqu’à Jaude. Comptez environ 45 minutes selon le trafic.',
  },
  {
    question: 'Les retards et perturbations T2C sont-ils pris en compte dans le calcul ?',
    answer:
      'Oui. Pour les trajets du jour, Gerzat Live croise l’API SIV T2C avec le flux temps réel GTFS-RT multi-lignes (retards, avances et suppressions sur les lignes dont E1 et Tram A) et les alertes trafic officielles. Les dates futures basculent automatiquement sur les horaires théoriques.',
  },
  {
    question: 'Quelle est l’alternative la plus rapide entre Gerzat et Clermont-Ferrand ?',
    answer:
      'Entre la Gare de Gerzat et la Gare SNCF de Clermont-Ferrand, le train TER Auvergne-Rhône-Alpes assure une liaison directe en environ 7 minutes. Lorsque votre trajet concerne ce corridor, le calculateur affiche automatiquement les prochains départs TER disponibles.',
  },
] as const;

export default function ItinerairesPage() {
  return (
    <>
      <PageStructuredData
        pageUrl="https://gerzatlive.desimone.fr/app/itineraires"
        breadcrumbs={[
          { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
          { name: 'Départs', url: 'https://gerzatlive.desimone.fr/app' },
          { name: 'Itinéraires T2C & TER', url: 'https://gerzatlive.desimone.fr/app/itineraires' },
        ]}
        faqs={ITINERARY_FAQS}
      />
      <ItinerairesClientPage />

      {/* Server-rendered SEO & GEO Answer-First content */}
      <section
        aria-labelledby="itineraires-seo-heading"
        className="mx-auto max-w-5xl space-y-6 px-4 pb-8 pt-2 sm:px-6"
      >
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl sm:p-6">
          <h2 id="itineraires-seo-heading" className="font-display text-xl font-black text-white sm:text-2xl">
            Itinéraires T2C (bus &amp; tram) et TER depuis Gerzat
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            Le calculateur d’itinéraires de <strong>Gerzat Live</strong> couvre l’ensemble du réseau{' '}
            <strong>T2C (Clermont Auvergne Métropole)</strong> — dont le <strong>Tram A</strong> et les
            lignes Express <strong>E1</strong>, <strong>E2</strong> et <strong>E3</strong> — ainsi que
            les adresses de la Base Adresse Nationale. Les résultats intègrent les{' '}
            <strong>retards et avances en temps réel GTFS-RT</strong> pour les départs du jour, les alertes
            trafic officielles, les options <em>Sans correspondance</em> et <em>Accès PMR</em>, un tracé
            interactif Leaflet et les liaisons express <strong>TER SNCF (~7 min)</strong> au départ de la
            gare de Gerzat.
          </p>
          <nav aria-label="Guides et arrêts associés" className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
            <Link href="/bus-t2c-gerzat" className="text-yellow-300 hover:underline">
              Guide Bus T2C Ligne E1 (ex-20)
            </Link>
            <Link href="/gare-de-gerzat" className="text-sky-300 hover:underline">
              Gare SNCF de Gerzat (TER 7 min)
            </Link>
            <Link href="/arrets/champfleuri" className="text-zinc-300 hover:underline">
              Arrêt Gerzat Champfleuri
            </Link>
            <Link href="/arrets/patural" className="text-zinc-300 hover:underline">
              Arrêt Gerzat Patural
            </Link>
          </nav>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {ITINERARY_FAQS.map((faq) => (
            <article
              key={faq.question}
              className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-xl"
            >
              <h3 className="text-sm font-bold text-white">{faq.question}</h3>
              <p className="mt-2 text-xs leading-5 text-zinc-400">{faq.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <AppSeoFooter />
    </>
  );
}
