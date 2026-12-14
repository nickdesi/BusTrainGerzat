import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";

export const metadata: Metadata = {
    title: "Départs Bus T2C E1 & Trains TER à Gerzat en Direct",
    description: "Tableau des prochains départs en temps réel à Gerzat : bus T2C Ligne E1 (Champfleuri, Patural) et trains TER SNCF vers Clermont-Ferrand et Riom.",
    alternates: {
        canonical: "/app",
    },
    openGraph: {
        title: "Départs Bus T2C E1 & Trains TER à Gerzat • Gerzat Live",
        description: "Prochains passages en direct des bus T2C Ligne E1 et trains TER en gare de Gerzat.",
        url: "https://gerzatlive.desimone.fr/app",
    },
    twitter: {
        title: "Départs Bus T2C E1 & Trains TER à Gerzat • Gerzat Live",
        description: "Prochains passages en direct des bus T2C Ligne E1 et trains TER en gare de Gerzat.",
    },
};

export default function AppLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <>
            <div className="pb-24 md:pb-6 md:pt-24">
                {children}
            </div>
            <BottomNav />
        </>
    );
}
