import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Arrivées Bus E1 & TER Gare de Gerzat",
    description: "Horaires d'arrivées en temps réel pour les bus T2C Ligne E1 et les trains TER SNCF en gare de Gerzat.",
    alternates: {
        canonical: "/app/arrivees",
    },
    openGraph: {
        title: "Arrivées Bus E1 & TER Gare de Gerzat • Gerzat Live",
        description: "Horaires d'arrivées en direct des bus T2C et trains TER en gare de Gerzat.",
        url: "https://gerzatlive.desimone.fr/app/arrivees",
    },
    twitter: {
        title: "Arrivées Bus E1 & TER Gare de Gerzat • Gerzat Live",
        description: "Horaires d'arrivées en direct des bus T2C et trains TER en gare de Gerzat.",
    },
};

export default function ArriveesLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
