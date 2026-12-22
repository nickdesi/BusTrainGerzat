import Link from 'next/link';

/**
 * Server-rendered contextual footer for interactive `/app*` routes.
 * Ensures crawlers and AI engines receive rich semantic links and transit context
 * even before client-side GTFS-RT hydration.
 */
export default function AppSeoFooter() {
  return (
    <aside
      aria-label="Guides pratiques des transports à Gerzat"
      className="mx-auto max-w-7xl px-4 pb-8 pt-2 text-xs text-zinc-400"
    >
      <div className="rounded-2xl border border-white/10 bg-black/40 p-4 backdrop-blur-xl">
        <p className="font-semibold text-zinc-200">
          <strong>Gerzat Live</strong> — Transports en commun à Gerzat (63360) : Bus T2C Ligne E1 (ex-20) &amp; Trains TER SNCF
        </p>
        <p className="mt-1 leading-5 text-zinc-400">
          Données agrégées en temps réel depuis les flux GTFS-RT T2C (Clermont Auvergne Métropole) et
          SNCF TER Auvergne-Rhône-Alpes, avec bascule automatique sur les horaires théoriques.
        </p>
        <nav aria-label="Guides locaux" className="mt-3 flex flex-wrap gap-3">
          <Link href="/" className="text-yellow-300 hover:underline">Accueil</Link>
          <Link href="/app/itineraires" className="text-amber-300 hover:underline">Itinéraires T2C &amp; TER</Link>
          <Link href="/gare-de-gerzat" className="text-blue-300 hover:underline">Gare de Gerzat (TER)</Link>
          <Link href="/bus-t2c-gerzat" className="text-yellow-300 hover:underline">Bus T2C Ligne E1</Link>
          <Link href="/arrets/champfleuri" className="text-zinc-300 hover:underline">Arrêt Champfleuri</Link>
          <Link href="/arrets/patural" className="text-zinc-300 hover:underline">Arrêt Patural</Link>
          <Link href="/infos-pratiques" className="text-emerald-300 hover:underline">Infos pratiques &amp; Tarifs</Link>
        </nav>
      </div>
    </aside>
  );
}
