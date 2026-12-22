import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: "Calculateur d'Itinéraires T2C & TER depuis Gerzat",
  description:
    "Calculez votre itinéraire bus et tram T2C (plus alternative TER SNCF) entre Gerzat et toute la métropole de Clermont-Ferrand. Horaires, correspondances, accès PMR et perturbations trafic.",
  alternates: {
    canonical: '/app/itineraires',
  },
  openGraph: {
    title: "Itinéraires T2C & TER depuis Gerzat • Gerzat Live",
    description:
      "Planifiez vos trajets T2C (bus, tram) et découvrez les alternatives TER SNCF entre Gerzat et Clermont-Ferrand.",
    url: 'https://gerzatlive.desimone.fr/app/itineraires',
  },
  twitter: {
    title: "Itinéraires T2C & TER depuis Gerzat • Gerzat Live",
    description:
      "Planifiez vos trajets T2C (bus, tram) et découvrez les alternatives TER SNCF entre Gerzat et Clermont-Ferrand.",
  },
};

export default function ItinerairesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
