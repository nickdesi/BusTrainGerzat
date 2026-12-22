import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Itinéraires T2C Clermont-Ferrand & Gerzat : Bus, Tram & TER',
  description:
    'Calculez votre itinéraire T2C (bus E1, E2, E3, tram A et toutes lignes) et TER SNCF entre Gerzat et Clermont-Ferrand. Retards temps réel GTFS-RT, alertes trafic, PMR et tracé sur carte.',
  alternates: {
    canonical: '/app/itineraires',
  },
  openGraph: {
    title: 'Itinéraires T2C Clermont-Ferrand & Gerzat • Gerzat Live',
    description:
      'Planifiez vos trajets bus & tram T2C avec retards GTFS-RT, alertes trafic en direct et alternative TER SNCF (~7 min).',
    url: 'https://gerzatlive.desimone.fr/app/itineraires',
  },
  twitter: {
    title: 'Itinéraires T2C Clermont-Ferrand & Gerzat • Gerzat Live',
    description:
      'Planifiez vos trajets bus & tram T2C avec retards GTFS-RT, alertes trafic en direct et alternative TER SNCF (~7 min).',
  },
};

export default function ItinerairesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
