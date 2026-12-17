import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";

export const metadata: Metadata = {
    title: "Horaires Bus T2C Ligne E1 & TER Gerzat",
    description: "Horaires en temps réel du bus T2C Ligne E1 (Gerzat Champfleuri, Patural ↔ Clermont-Ferrand) et trains TER SNCF. Prochains passages, retards et carte live.",
    alternates: {
        canonical: "/app",
    },
    openGraph: {
        title: "Horaires Bus T2C Ligne E1 & TER Gerzat • Gerzat Live",
        description: "Horaires en temps réel du bus T2C Ligne E1 (Gerzat ↔ Clermont-Ferrand) et trains TER SNCF.",
        url: "https://gerzatlive.desimone.fr/app",
    },
    twitter: {
        title: "Horaires Bus T2C Ligne E1 & TER Gerzat • Gerzat Live",
        description: "Horaires en temps réel du bus T2C Ligne E1 (Gerzat ↔ Clermont-Ferrand) et trains TER SNCF.",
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
