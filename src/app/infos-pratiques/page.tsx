import type { Metadata } from 'next';
import Link from 'next/link';
import GuidePageShell from '@/components/GuidePageShell';

export const metadata: Metadata = {
  title: 'Transports à Gerzat : Infos Pratiques & Sources',
  description: 'Guide des transports en commun à Gerzat (63360) : choisir entre bus T2C E1 et train TER SNCF, sources temps réel GTFS-RT et fonctionnement hors-ligne.',
  alternates: { canonical: '/infos-pratiques' },
  openGraph: {
    title: 'Transports à Gerzat : Infos Pratiques • Gerzat Live',
    description: 'Bus T2C E1 ou train TER depuis Gerzat : comparatif, sources temps réel officielles et conseils de trajet.',
    url: 'https://gerzatlive.desimone.fr/infos-pratiques',
  },
};

const FAQS = [
  {
    question: 'Vaut-il mieux prendre le bus E1 ou le train TER entre Gerzat et Clermont-Ferrand ?',
    answer: 'Le train TER depuis la gare de Gerzat rejoint Clermont-Ferrand en environ 7 minutes sans aléa de trafic. Le bus T2C Ligne E1 est idéal pour desservir les quartiers Champfleuri, Patural, Aubière et Romagnat.',
  },
  {
    question: 'D’où proviennent les horaires temps réel de Gerzat Live ?',
    answer: 'Les horaires proviennent des flux officiels open data GTFS et GTFS-RT T2C (Clermont Auvergne Métropole / transport.data.gouv.fr) ainsi que de l’API temps réel SNCF TER.',
  },
  {
    question: 'Gerzat Live fonctionne-t-il sur mobile comme une application ?',
    answer: 'Oui, Gerzat Live est une Progressive Web App (PWA) installable sur iOS et Android avec gestion des favoris et bascule sur les horaires théoriques hors connexion.',
  },
] as const;

export default function InfosPratiquesPage() {
  return (
    <GuidePageShell
      pageUrl="https://gerzatlive.desimone.fr/infos-pratiques"
      badge="Guide Mobilité · Gerzat (63360)"
      title="Transports en commun à Gerzat : infos pratiques et open data"
      answerFirst="À Gerzat, deux modes de transport complémentaires relient la commune à la métropole clermontoise : le train TER SNCF (7 minutes direct vers Clermont-Ferrand depuis la gare de Gerzat) et le bus T2C Ligne Express E1 (Champfleuri et Patural vers Clermont, Aubière et Romagnat)."
      breadcrumbs={[
        { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
        { name: 'Infos pratiques', url: 'https://gerzatlive.desimone.fr/infos-pratiques' },
      ]}
      faqs={FAQS}
    >
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
        <h2 className="font-display text-2xl font-black text-white">Fiabilité des données et transparence open data</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-300">
          Gerzat Live est un projet open-source indépendant conçu pour rendre immédiatement lisibles les horaires officiels à Gerzat. Lorsqu’un flux temps réel (GTFS-RT T2C ou SNCF) rencontre une coupure amont, l’application bascule automatiquement sur les horaires théoriques et signale l’état du flux.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
          <Link href="/gare-de-gerzat" className="text-blue-300 hover:underline">Guide Gare de Gerzat (TER) →</Link>
          <Link href="/bus-t2c-gerzat" className="text-yellow-300 hover:underline">Guide Bus T2C Ligne E1 →</Link>
        </div>
      </section>
    </GuidePageShell>
  );
}
