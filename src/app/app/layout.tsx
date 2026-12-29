import type { Metadata } from "next";
import BottomNav from "@/components/BottomNav";

export const metadata: Metadata = {
    title: {
        default: "Horaires Bus T2C Ligne E1 & TER Gerzat en Direct",
        template: "%s • Gerzat Live",
    },
    description: "Horaires en temps réel du bus T2C Ligne E1 (ex-20) à Gerzat Champfleuri et Patural vers Clermont-Ferrand, trains TER SNCF, retards et carte GPS.",
    alternates: {
        canonical: "/app",
    },
    openGraph: {
        title: "Horaires Bus T2C Ligne E1 & TER Gerzat en Direct • Gerzat Live",
        description: "Prochains passages en temps réel du bus T2C Ligne E1 (Gerzat Champfleuri, Patural ↔ Clermont-Ferrand), trains TER SNCF, carte GPS et itinéraires.",
        url: "https://gerzatlive.desimone.fr/app",
    },
    twitter: {
        title: "Horaires Bus T2C Ligne E1 & TER Gerzat en Direct • Gerzat Live",
        description: "Prochains passages en temps réel du bus T2C Ligne E1 (Gerzat ↔ Clermont-Ferrand), trains TER SNCF, carte GPS et itinéraires.",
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
