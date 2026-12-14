import type { Metadata } from 'next';

export const metadata: Metadata = {
    title: "Carte Live Bus Ligne E1 à Gerzat",
    description: "Suivez en direct la position des bus T2C Ligne E1 sur la carte interactive entre Gerzat, Clermont-Ferrand, Aubière et Romagnat.",
    alternates: {
        canonical: "/app/carte",
    },
    openGraph: {
        title: "Carte Live Bus Ligne E1 à Gerzat • Gerzat Live",
        description: "Position en temps réel des bus T2C Ligne E1, arrêts et tracé complet.",
        url: "https://gerzatlive.desimone.fr/app/carte",
    },
    twitter: {
        title: "Carte Live Bus Ligne E1 à Gerzat • Gerzat Live",
        description: "Position en temps réel des bus T2C Ligne E1, arrêts et tracé complet.",
    },
};

export default function CarteLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return <>{children}</>;
}
