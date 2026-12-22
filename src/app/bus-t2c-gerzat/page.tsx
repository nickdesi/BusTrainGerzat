import type { Metadata } from 'next';
import Link from 'next/link';
import GuidePageShell from '@/components/GuidePageShell';

export const metadata: Metadata = {
  title: 'Bus T2C à Gerzat : Ligne Express E1 (ex-20)',
  description: 'Horaires temps réel et carte GPS du bus T2C Ligne Express E1 à Gerzat (arrêts Champfleuri et Patural) vers Clermont-Ferrand, Aubière et Romagnat.',
  alternates: { canonical: '/bus-t2c-gerzat' },
  openGraph: {
    title: 'Bus T2C à Gerzat : Ligne Express E1 (ex-20) • Gerzat Live',
    description: 'Suivez les bus T2C Ligne E1 à Gerzat en temps réel : arrêts Champfleuri et Patural, carte live et horaires.',
    url: 'https://gerzatlive.desimone.fr/bus-t2c-gerzat',
  },
};

const FAQS = [
  {
    question: 'Quelle ligne T2C dessert Gerzat vers Clermont-Ferrand ?',
    answer: 'La ligne Express E1 du réseau T2C dessert Gerzat (arrêts Champfleuri et Patural) en direction de Clermont-Ferrand, Aubière (Place des Ramacles) et Romagnat (La Gazelle).',
  },
  {
    question: 'La ligne E1 remplace-t-elle l’ancienne ligne 20 à Gerzat ?',
    answer: 'Oui, la ligne Express E1 succède à la desserte historique de la ligne 20 sur Gerzat. Gerzat Live suit les données GTFS-RT officielles T2C pour afficher les passages en direct.',
  },
  {
    question: 'Quels sont les principaux arrêts T2C à Gerzat ?',
    answer: 'Les deux pôles d’arrêt principaux suivis sur Gerzat Live sont Gerzat Champfleuri et Gerzat Patural, dans les deux sens de circulation.',
  },
  {
    question: 'Comment voir où se trouve le prochain bus E1 en direct ?',
    answer: 'La carte interactive de Gerzat Live affiche la position GPS en temps réel des véhicules sur la ligne E1 ainsi que l’estimation de passage au prochain arrêt.',
  },
] as const;

export default function BusT2CGerzatPage() {
  return (
    <GuidePageShell
      pageUrl="https://gerzatlive.desimone.fr/bus-t2c-gerzat"
      badge="Réseau T2C · Clermont Auvergne Métropole"
      title="Bus T2C à Gerzat : Ligne Express E1 (ex-Ligne 20)"
      answerFirst="La ligne de bus Express E1 du réseau T2C relie Gerzat à Clermont-Ferrand, Aubière (Place des Ramacles) et Romagnat (La Gazelle). Elle dessert notamment les arrêts Gerzat Champfleuri et Gerzat Patural, avec suivi GPS temps réel et horaires en direct sur Gerzat Live."
      breadcrumbs={[
        { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
        { name: 'Bus T2C Gerzat', url: 'https://gerzatlive.desimone.fr/bus-t2c-gerzat' },
      ]}
      faqs={FAQS}
    >
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-xl">
        <h2 className="font-display text-2xl font-black text-white">Arrêts desservis à Gerzat sur la Ligne E1</h2>
        <p className="mt-2 text-sm text-zinc-300">
          Les données temps réel proviennent du flux GTFS-RT officiel T2C (transport.data.gouv.fr), avec estimation dynamique et secours sur les horaires théoriques.
        </p>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[500px] text-left text-sm text-zinc-300">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-zinc-400">
                <th className="pb-3 pr-4">Arrêt à Gerzat</th>
                <th className="pb-3 pr-4">Ligne</th>
                <th className="pb-3 pr-4">Directions desservies</th>
                <th className="pb-3">Fiche arrêt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              <tr>
                <td className="py-3 pr-4 font-bold text-white">Gerzat Champfleuri</td>
                <td className="py-3 pr-4 text-yellow-300 font-bold">E1 (ex-20)</td>
                <td className="py-3 pr-4">Clermont-Ferrand, Aubière, Romagnat / Gerzat</td>
                <td className="py-3"><Link href="/arrets/champfleuri" className="text-yellow-300 hover:underline">Voir l’arrêt Champfleuri</Link></td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white">Gerzat Patural</td>
                <td className="py-3 pr-4 text-yellow-300 font-bold">E1 (ex-20)</td>
                <td className="py-3 pr-4">Clermont-Ferrand, Aubière, Romagnat / Gerzat</td>
                <td className="py-3"><Link href="/arrets/patural" className="text-yellow-300 hover:underline">Voir l’arrêt Patural</Link></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
        <h2 className="text-xl font-bold text-white">De la Ligne 20 à la Ligne Express E1</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-300">
          Si vous cherchiez les horaires de l’ancienne <strong>ligne 20 à Gerzat</strong>, la liaison structurante vers Clermont-Ferrand est assurée par la <strong>Ligne Express E1</strong>. Le moteur de Gerzat Live assure la continuité de suivi entre les identifiants GTFS historiques et la ligne E1 actuelle.
        </p>
      </section>

      <section className="rounded-3xl border border-yellow-400/20 bg-yellow-400/[0.06] p-6">
        <h2 className="text-xl font-bold text-white">Calculer un itinéraire T2C (E1, Tram A et TER)</h2>
        <p className="mt-2 text-sm leading-6 text-zinc-300">
          Besoin de rejoindre Place de Jaude, la Gare SNCF, Aubière ou un autre arrêt de Clermont Auvergne Métropole ? Le calculateur d’itinéraires combine la ligne <strong>E1</strong> (avec correspondance rapide vers le <strong>Tram A</strong> à <em>1er Mai</em>), les alertes trafic et les retards GTFS-RT en direct.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/app/itineraires"
            className="inline-flex min-h-11 items-center rounded-full bg-yellow-400 px-5 py-2 text-sm font-bold text-black transition-colors hover:bg-yellow-300"
          >
            Ouvrir le calculateur d’itinéraires
          </Link>
          <Link
            href="/app/carte"
            className="inline-flex min-h-11 items-center rounded-full border border-white/15 bg-white/5 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            Carte live Ligne E1
          </Link>
        </div>
      </section>
    </GuidePageShell>
  );
}
