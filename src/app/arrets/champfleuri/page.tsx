import type { Metadata } from 'next';
import Link from 'next/link';
import GuidePageShell from '@/components/GuidePageShell';

export const metadata: Metadata = {
  title: 'Arrêt Gerzat Champfleuri (Bus T2C E1) : Horaires',
  description: 'Horaires en direct à l’arrêt Gerzat Champfleuri (bus T2C Ligne Express E1) vers Clermont-Ferrand, Aubière et Romagnat. Position GPS et retards live.',
  alternates: { canonical: '/arrets/champfleuri' },
  openGraph: {
    title: 'Arrêt Gerzat Champfleuri (Bus T2C E1) • Gerzat Live',
    description: 'Prochains passages bus T2C Ligne E1 à l’arrêt Gerzat Champfleuri en temps réel.',
    url: 'https://gerzatlive.desimone.fr/arrets/champfleuri',
  },
};

const FAQS = [
  {
    question: 'Quelle ligne de bus passe à l’arrêt Gerzat Champfleuri ?',
    answer: 'La ligne Express E1 du réseau T2C dessert l’arrêt Gerzat Champfleuri dans les deux sens de circulation.',
  },
  {
    question: 'Où voir le prochain départ depuis Gerzat Champfleuri ?',
    answer: 'Rendez-vous sur le tableau des départs en direct de Gerzat Live (/app) ou sur la carte live (/app/carte) pour suivre l’approche GPS du bus.',
  },
] as const;

export default function ChampfleuriPage() {
  return (
    <GuidePageShell
      pageUrl="https://gerzatlive.desimone.fr/arrets/champfleuri"
      badge="Arrêt T2C · Ligne Express E1"
      title="Arrêt Gerzat Champfleuri : horaires et passages en direct"
      answerFirst="L’arrêt Gerzat Champfleuri (coordonnées 45.8335, 3.1432) est desservi par la ligne Express E1 du réseau T2C. Il permet de rejoindre directement Clermont-Ferrand, Aubière (Place des Ramacles) et Romagnat (La Gazelle), avec suivi temps réel sur Gerzat Live."
      breadcrumbs={[
        { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
        { name: 'Bus T2C Gerzat', url: 'https://gerzatlive.desimone.fr/bus-t2c-gerzat' },
        { name: 'Champfleuri', url: 'https://gerzatlive.desimone.fr/arrets/champfleuri' },
      ]}
      faqs={FAQS}
      extraJsonLd={{
        '@context': 'https://schema.org',
        '@type': 'BusStop',
        name: 'Gerzat Champfleuri (Ligne T2C E1)',
        url: 'https://gerzatlive.desimone.fr/arrets/champfleuri',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 45.8335,
          longitude: 3.1432,
        },
      }}
    >
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <h2 className="text-xl font-bold text-white">Informations pratiques sur l’arrêt Champfleuri</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-300">
          Gerzat Champfleuri regroupe les quais aller et retour de la ligne E1 (identifiants GTFS <code>GECHR</code>, <code>GECHA</code>, <code>GECH</code>). Vous pouvez mettre cet arrêt en favori dans le tableau des départs pour l’afficher en priorité.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
          <Link href="/arrets/patural" className="text-yellow-300 hover:underline">Voir aussi : arrêt Gerzat Patural →</Link>
          <Link href="/gare-de-gerzat" className="text-blue-300 hover:underline">Voir aussi : Gare TER de Gerzat →</Link>
        </div>
      </section>
    </GuidePageShell>
  );
}
