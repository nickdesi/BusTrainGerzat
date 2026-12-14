import type { Metadata } from 'next';
import Link from 'next/link';
import GuidePageShell from '@/components/GuidePageShell';

export const metadata: Metadata = {
  title: 'Arrêt Gerzat Patural (Bus T2C E1) : Horaires',
  description: 'Horaires temps réel à l’arrêt Gerzat Patural (bus T2C Ligne Express E1) vers Clermont-Ferrand, Aubière et Romagnat. Carte GPS et passages live.',
  alternates: { canonical: '/arrets/patural' },
  openGraph: {
    title: 'Arrêt Gerzat Patural (Bus T2C E1) • Gerzat Live',
    description: 'Prochains passages bus T2C Ligne E1 à l’arrêt Gerzat Patural en temps réel.',
    url: 'https://gerzatlive.desimone.fr/arrets/patural',
  },
};

const FAQS = [
  {
    question: 'Quelle ligne dessert l’arrêt Gerzat Patural ?',
    answer: 'L’arrêt Gerzat Patural est desservi par la ligne Express E1 du réseau T2C reliant Gerzat à Clermont-Ferrand, Aubière et Romagnat.',
  },
  {
    question: 'Comment suivre l’arrivée du bus à Gerzat Patural ?',
    answer: 'Consultez les départs en direct sur /app ou localisez le bus sur la carte interactive /app/carte.',
  },
] as const;

export default function PaturalPage() {
  return (
    <GuidePageShell
      pageUrl="https://gerzatlive.desimone.fr/arrets/patural"
      badge="Arrêt T2C · Ligne Express E1"
      title="Arrêt Gerzat Patural : horaires et passages en direct"
      answerFirst="L’arrêt Gerzat Patural (coordonnées 45.8292, 3.1449) est desservi par la ligne Express E1 du réseau T2C dans les deux sens, entre Gerzat, Clermont-Ferrand, Aubière et Romagnat. Suivez les prochains départs et la position GPS des bus sur Gerzat Live."
      breadcrumbs={[
        { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
        { name: 'Bus T2C Gerzat', url: 'https://gerzatlive.desimone.fr/bus-t2c-gerzat' },
        { name: 'Patural', url: 'https://gerzatlive.desimone.fr/arrets/patural' },
      ]}
      faqs={FAQS}
      extraJsonLd={{
        '@context': 'https://schema.org',
        '@type': 'BusStop',
        name: 'Gerzat Patural (Ligne T2C E1)',
        url: 'https://gerzatlive.desimone.fr/arrets/patural',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 45.8292,
          longitude: 3.1449,
        },
      }}
    >
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <h2 className="text-xl font-bold text-white">Informations pratiques sur l’arrêt Patural</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-300">
          Gerzat Patural regroupe les quais de la ligne E1 (identifiants GTFS <code>PATUR</code>, <code>PATUA</code>, <code>PATU</code>). Activez les favoris dans l’application pour garder les prochains passages à portée de main.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
          <Link href="/arrets/champfleuri" className="text-yellow-300 hover:underline">Voir aussi : arrêt Gerzat Champfleuri →</Link>
          <Link href="/gare-de-gerzat" className="text-blue-300 hover:underline">Voir aussi : Gare TER de Gerzat →</Link>
        </div>
      </section>
    </GuidePageShell>
  );
}
