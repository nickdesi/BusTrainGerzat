import Link from 'next/link';
import Image from 'next/image';
import type { ReactNode } from 'react';
import { ArrowRight, ChevronRight, MapPinned } from 'lucide-react';
import { PageStructuredData, type BreadcrumbItem, type FaqItem } from '@/components/StructuredData';

interface GuidePageShellProps {
  pageUrl: string;
  badge: string;
  title: string;
  answerFirst: string;
  breadcrumbs: readonly BreadcrumbItem[];
  faqs: readonly FaqItem[];
  extraJsonLd?: Record<string, unknown>;
  children: ReactNode;
}

export default function GuidePageShell({
  pageUrl,
  badge,
  title,
  answerFirst,
  breadcrumbs,
  faqs,
  extraJsonLd,
  children,
}: GuidePageShellProps) {
  return (
    <main id="main-content" className="min-h-screen overflow-hidden bg-[#050505] text-white selection:bg-yellow-300/30">
      <PageStructuredData pageUrl={pageUrl} breadcrumbs={breadcrumbs} faqs={faqs} />
      {extraJsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(extraJsonLd) }}
        />
      ) : null}

      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(250,204,21,0.16),transparent_26%),radial-gradient(circle_at_82%_12%,rgba(59,130,246,0.14),transparent_24%),linear-gradient(180deg,#050505_0%,#09090b_48%,#050505_100%)]" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="Accueil Gerzat Live">
          <Image src="/icon-512.png" alt="Gerzat Live" width={44} height={44} className="h-10 w-10 rounded-2xl shadow-xl shadow-yellow-400/10" priority />
          <div>
            <p className="font-display text-lg font-black tracking-tight">Gerzat <span className="text-yellow-300">Live</span></p>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-500">Bus · TER · Carte</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-5 text-sm font-semibold text-zinc-400 md:flex" aria-label="Navigation guides">
          <Link href="/gare-de-gerzat" className="hover:text-white">Gare TER</Link>
          <Link href="/bus-t2c-gerzat" className="hover:text-white">Bus E1</Link>
          <Link href="/arrets/champfleuri" className="hover:text-white">Champfleuri</Link>
          <Link href="/arrets/patural" className="hover:text-white">Patural</Link>
          <Link href="/infos-pratiques" className="hover:text-white">Infos pratiques</Link>
        </nav>

        <Link href="/app" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-yellow-300 px-4 py-2 text-sm font-black text-black transition-transform hover:-translate-y-0.5 hover:bg-yellow-200">
          Départs live <ArrowRight className="h-4 w-4" />
        </Link>
      </header>

      <div className="relative z-10 mx-auto max-w-6xl px-5 pb-20 pt-6 md:px-8">
        <nav aria-label="Fil d'Ariane" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            const href = crumb.url.replace('https://gerzatlive.desimone.fr', '') || '/';
            return (
              <span key={crumb.url} className="inline-flex items-center gap-1.5">
                {idx > 0 ? <ChevronRight className="h-3.5 w-3.5 text-zinc-600" aria-hidden="true" /> : null}
                {isLast ? (
                  <span className="font-semibold text-zinc-200" aria-current="page">{crumb.name}</span>
                ) : (
                  <Link href={href} className="hover:text-white">{crumb.name}</Link>
                )}
              </span>
            );
          })}
        </nav>

        <section className="rounded-[2rem] border border-white/10 bg-white/[0.035] p-6 backdrop-blur-xl md:p-10">
          <p className="inline-flex items-center gap-2 rounded-full border border-yellow-300/25 bg-yellow-300/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-yellow-300">
            {badge}
          </p>
          <h1 className="mt-4 font-display text-3xl font-black tracking-tight text-white md:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-7 text-zinc-200 md:text-lg">
            {answerFirst}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/app" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-yellow-300 px-6 py-3 text-sm font-black text-black hover:bg-yellow-200">
              Voir les prochains départs <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/app/carte" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.05] px-6 py-3 text-sm font-black text-white hover:bg-white/[0.1]">
              Carte interactive E1 <MapPinned className="h-4 w-4 text-emerald-300" />
            </Link>
          </div>
        </section>

        <div className="mt-10 space-y-10">
          {children}
        </div>

        <section id="faq" className="mt-12">
          <h2 className="font-display text-2xl font-black tracking-tight text-white md:text-3xl">
            Questions fréquentes
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {faqs.map((faq) => (
              <article key={faq.question} className="rounded-3xl border border-white/10 bg-white/[0.035] p-6 backdrop-blur-xl">
                <h3 className="text-base font-bold text-white">{faq.question}</h3>
                <p className="mt-2 text-sm leading-6 text-zinc-300">{faq.answer}</p>
              </article>
            ))}
          </div>
        </section>
      </div>

      <footer className="relative z-10 mx-auto flex max-w-6xl flex-col gap-4 border-t border-white/10 px-5 py-8 text-sm text-zinc-500 md:flex-row md:items-center md:justify-between md:px-8">
        <p>© 2026 Nicolas De Simone · Gerzat Live</p>
        <div className="flex flex-wrap gap-4">
          <Link href="/" className="inline-flex min-h-10 items-center py-1 hover:text-white">Accueil</Link>
          <Link href="/app" className="inline-flex min-h-10 items-center py-1 hover:text-white">Départs</Link>
          <Link href="/app/arrivees" className="inline-flex min-h-10 items-center py-1 hover:text-white">Arrivées</Link>
          <Link href="/app/carte" className="inline-flex min-h-10 items-center py-1 hover:text-white">Carte</Link>
          <Link href="/gare-de-gerzat" className="inline-flex min-h-10 items-center py-1 hover:text-white">Gare TER</Link>
          <Link href="/bus-t2c-gerzat" className="inline-flex min-h-10 items-center py-1 hover:text-white">Bus E1</Link>
          <Link href="/infos-pratiques" className="inline-flex min-h-10 items-center py-1 hover:text-white">Infos pratiques</Link>
        </div>
      </footer>
    </main>
  );
}
