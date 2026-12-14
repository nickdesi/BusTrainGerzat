import type { Metadata } from 'next';
import Link from 'next/link';
import GuidePageShell from '@/components/GuidePageShell';

export const metadata: Metadata = {
  title: 'Gare de Gerzat (63360) : Horaires Trains TER SNCF',
  description: 'Horaires en direct des trains TER SNCF en gare de Gerzat vers Clermont-Ferrand (7 min), Riom, Vichy et Moulins. Voies, retards et infos pratiques.',
  alternates: { canonical: '/gare-de-gerzat' },
  openGraph: {
    title: 'Gare de Gerzat (63360) : Horaires TER SNCF • Gerzat Live',
    description: 'Départs et arrivées TER en direct en gare de Gerzat : liaisons vers Clermont-Ferrand, Riom, Vichy et Moulins.',
    url: 'https://gerzatlive.desimone.fr/gare-de-gerzat',
  },
};

const FAQS = [
  {
    question: 'Combien de temps dure le trajet en TER entre Gerzat et Clermont-Ferrand ?',
    answer: 'La liaison directe en train TER SNCF entre la gare de Gerzat et Clermont-Ferrand dure environ 7 minutes.',
  },
  {
    question: 'Quelles destinations sont desservies depuis la gare de Gerzat ?',
    answer: 'Les trains TER Auvergne-Rhône-Alpes desservent directement Clermont-Ferrand au sud, ainsi que Riom-Châtel-Guyon, Vichy et Moulins vers le nord.',
  },
  {
    question: 'Où consulter les retards et voies en gare de Gerzat ?',
    answer: 'Le tableau des départs et des arrivées sur Gerzat Live affiche en temps réel les retards, suppressions et quais via les flux SNCF.',
  },
  {
    question: 'Quelle ligne de bus dessert la commune en complément de la gare ?',
    answer: 'La ligne de bus T2C Express E1 (qui succède à la ligne 20) dessert Gerzat aux arrêts Champfleuri et Patural vers Clermont-Ferrand, Aubière et Romagnat.',
  },
] as const;

export default function GareDeGerzatPage() {
  return (
    <GuidePageShell
      pageUrl="https://gerzatlive.desimone.fr/gare-de-gerzat"
      badge="SNCF TER Auvergne-Rhône-Alpes · 63360"
      title="Gare de Gerzat : horaires TER en direct et liaisons"
      answerFirst="La gare de Gerzat (Puy-de-Dôme, 63360) est desservie par les trains TER Auvergne-Rhône-Alpes reliant Clermont-Ferrand en environ 7 minutes, ainsi que Riom-Châtel-Guyon, Vichy et Moulins. Consultez les départs, arrivées, voies et retards actualisés en temps réel."
      breadcrumbs={[
        { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
        { name: 'Gare de Gerzat', url: 'https://gerzatlive.desimone.fr/gare-de-gerzat' },
      ]}
      faqs={FAQS}
      extraJsonLd={{
        '@context': 'https://schema.org',
        '@type': 'TrainStation',
        name: 'Gare de Gerzat',
        url: 'https://gerzatlive.desimone.fr/gare-de-gerzat',
        sameAs: ['https://fr.wikipedia.org/wiki/Gare_de_Gerzat'],
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 45.8236,
          longitude: 3.1444,
        },
      }}
    >
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
        <h2 className="font-display text-2xl font-black text-white">Principales liaisons TER depuis la gare de Gerzat</h2>
        <p className="mt-2 text-sm text-zinc-300">
          Axe ferroviaire Clermont-Ferrand – Riom – Vichy – Moulins, avec suivi temps réel des circulations et bascule automatique sur les horaires théoriques en cas d’indisponibilité amont.
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[500px] text-left text-sm text-zinc-300">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="pb-3 pr-4">Destination</th>
                <th className="pb-3 pr-4">Direction</th>
                <th className="pb-3 pr-4">Temps indicatif</th>
                <th className="pb-3">Tableau live</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              <tr>
                <td className="py-3 pr-4 font-bold text-white">Clermont-Ferrand</td>
                <td className="py-3 pr-4">Sud</td>
                <td className="py-3 pr-4 text-blue-300 font-semibold">~7 min (direct)</td>
                <td className="py-3"><Link href="/app" className="text-yellow-300 hover:underline">Voir les départs</Link></td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white">Riom – Châtel-Guyon</td>
                <td className="py-3 pr-4">Nord</td>
                <td className="py-3 pr-4">Liaison directe TER</td>
                <td className="py-3"><Link href="/app" className="text-yellow-300 hover:underline">Voir les départs</Link></td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white">Vichy &amp; Moulins</td>
                <td className="py-3 pr-4">Nord</td>
                <td className="py-3 pr-4">Liaison directe TER</td>
                <td className="py-3"><Link href="/app/arrivees" className="text-blue-300 hover:underline">Voir les arrivées</Link></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
          <h2 className="text-xl font-bold text-white">Accès et coordonnées de la gare</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            Située sur la commune de Gerzat (63360, Puy-de-Dôme), aux coordonnées GPS 45.8236, 3.1444. La gare permet de rejoindre le centre de Clermont-Ferrand sans aléa routier.
          </p>
        </div>
        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
          <h2 className="text-xl font-bold text-white">Complémentarité avec le bus T2C E1</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-300">
            Pour rejoindre les quartiers de Gerzat ou le sud de la métropole (Aubière, Romagnat), consultez également la{' '}
            <Link href="/bus-t2c-gerzat" className="font-semibold text-yellow-300 hover:underline">Ligne Express E1 T2C</Link>.
          </p>
        </div>
      </section>
    </GuidePageShell>
  );
}
