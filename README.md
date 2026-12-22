<div align="center">

# 🚉 Gerzat Live

**Hub multimodal en temps réel pour Gerzat (63360) — Bus T2C Ligne Express E1, Trains TER SNCF & Calculateur d'itinéraires.**

[![CI Status](https://img.shields.io/github/actions/workflow/status/nickdesi/BusTrainGerzat/ci.yml?branch=main&style=for-the-badge&logo=github-actions&logoColor=white&label=CI)](https://github.com/nickdesi/BusTrainGerzat/actions/workflows/ci.yml)
[![Version](https://img.shields.io/badge/version-4.2.0-f59e0b?style=for-the-badge&logo=semver&logoColor=white)](https://github.com/nickdesi/BusTrainGerzat/releases)
[![Production](https://img.shields.io/badge/Production-gerzatlive.desimone.fr-10b981?style=for-the-badge&logo=vercel&logoColor=white)](https://gerzatlive.desimone.fr)
[![Next.js 16](https://img.shields.io/badge/Next.js-16.3_(Turbopack)-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React 19](https://img.shields.io/badge/React-19.2-61dafb?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-v4.2-38bdf8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-gray?style=for-the-badge)](LICENSE)

<p align="center">
  <a href="https://gerzatlive.desimone.fr"><strong>🌐 Accéder à l'application en ligne »</strong></a>
  <br />
  <a href="#-aperçu-de-linterface">Aperçu</a> •
  <a href="#-fonctionnalités-clés">Fonctionnalités</a> •
  <a href="#-pages--guides-locaux">Pages & Guides</a> •
  <a href="#-architecture-des-données">Architecture</a> •
  <a href="#-démarrage-rapide">Démarrage</a> •
  <a href="#-qualité--ci">Qualité & CI</a>
</p>

</div>

---

## 📸 Aperçu de l'interface

<div align="center">

| Accueil & Guide Mobilité (`/`) | Tableau des Départs Live (`/app`) |
| :---: | :---: |
| <img src="docs/images/landing.png" alt="Page d'accueil Gerzat Live v4.2.0" width="460" /> | <img src="docs/images/homepage.png" alt="Tableau des départs Split-Flap Gerzat Live" width="460" /> |

| Carte Interactive Ligne E1 (`/app/carte`) |
| :---: |
| <img src="docs/images/map.png" alt="Carte temps réel de la ligne T2C E1" width="760" /> |

</div>

---

## 📖 Présentation

**Gerzat Live** est une Progressive Web Application (PWA) open-source conçue pour les habitants et usagers de **Gerzat** (Clermont Auvergne Métropole, 63360). Elle rassemble dans une interface sombre à haut contraste tous les flux de mobilité en direct :

* 🚌 **Bus T2C Ligne Express E1 (ex-Ligne 20)** : Prochains passages en temps réel (GTFS-RT) aux arrêts *Gerzat Champfleuri* et *Gerzat Patural* vers Clermont-Ferrand, Aubière et Romagnat.
* 🚆 **Trains TER SNCF** : Départs et arrivées en direct à la **Gare de Gerzat** (liaisons vers Clermont-Ferrand en ~7 min, Riom-Châtel-Guyon, Vichy et Moulins).
* 🧭 **Calculateur d'itinéraires T2C & TER** : Planification porte-à-porte sur tout le réseau T2C (bus & tram) avec autocomplétion arrêts/adresses (676 arrêts T2C + BAN), géolocalisation, retards/avances temps réel GTFS-RT multi-lignes, alertes trafic en direct, filtres PMR / sans correspondance, tracé Leaflet et suggestion express TER (~7 min).
* 🗺️ **Carte interactive multimodale** : Position GPS en direct des bus sur la ligne E1, tracés aller/retour et estimations horaires arrêt par arrêt.
* 🛩️ **Afficheur Split-Flap 3D** : Tableau façon aéroport/gare avec horloge et bascule mécanique des horaires.
* 📱 **PWA & Offline Ready** : Installable sur iOS et Android avec service worker, favoris locaux et bascule automatique sur les horaires théoriques si un flux amont est indisponible.

---

## 🚀 Fonctionnalités Clés

| Fonctionnalité | Description |
| :--- | :--- |
| **Tableau Départs & Arrivées** | Vue unifiée bus T2C + trains TER avec calcul dynamique des retards, voies/quais, filtres et recherche instantanée. |
| **Itinéraires T2C & TER** | Recherche porte-à-porte via API SIV T2C + Base Adresse Nationale (`Partir le / Arriver le`), alertes trafic en direct, tracé Leaflet, options direct/PMR et bannière TER express. |
| **Carte Live Leaflet** | Suivi de la flotte E1 sur tuiles OpenStreetMap avec modes jour/nuit, filtrage par direction et sélection de véhicule. |
| **Générateur GTFS 90 jours** | Compilation automatique des calendriers SMTC jusqu'à 90 jours d'avance pour garantir la continuité des horaires théoriques. |
| **Fallback SIV & Nuit** | Bascule automatique sur les horaires théoriques et affichage des premiers départs du lendemain en consultation nocturne. |
| **SEO & GEO Local-First** | Pages guides SSR, données structurées Schema.org par route (`TrainStation`, `BusStop`, `FAQPage`, `BreadcrumbList`), `sitemap.xml` et `llms.txt`. |

---

## 🧭 Pages & Guides Locaux

| Route | Rôle |
| :--- | :--- |
| `/` | Accueil, aperçu produit, comparatif Bus E1 vs TER et FAQ |
| `/app` | Tableau des prochains départs en direct (Bus E1 + TER) |
| `/app/arrivees` | Tableau des arrivées en temps réel à Gerzat |
| `/app/itineraires` | Calculateur d'itinéraires T2C (bus & tram), alertes trafic, tracé Leaflet & alternative TER |
| `/app/carte` | Carte interactive temps réel de la ligne T2C E1 |
| `/gare-de-gerzat` | Guide pratique de la gare SNCF de Gerzat et liaisons TER |
| `/bus-t2c-gerzat` | Guide de la ligne T2C Express E1 (et continuité ex-ligne 20) |
| `/arrets/champfleuri` | Fiche arrêt *Gerzat Champfleuri* (coordonnées et dessertes) |
| `/arrets/patural` | Fiche arrêt *Gerzat Patural* (coordonnées et dessertes) |
| `/infos-pratiques` | Comparatif bus/train et transparence des sources open data |
| `/llms.txt` & `/sitemap.xml` | Indexation moteurs de recherche et assistants IA |

---

## 🛠️ Stack Technique

* **Framework** : [Next.js 16](https://nextjs.org/) (App Router, Turbopack, sortie `standalone` pour Docker)
* **Runtime** : [Node.js](https://nodejs.org/) `24.x` (`.nvmrc` épinglé)
* **UI & Styling** : [React 19](https://react.dev/), [Tailwind CSS v4](https://tailwindcss.com/), Lucide Icons
* **State & Data Fetching** : [TanStack Query v5](https://tanstack.com/query/latest)
* **Cartographie** : [Leaflet 1.9](https://leafletjs.com/), [React-Leaflet 5](https://react-leaflet.js.org/) (tuiles OpenStreetMap)
* **GTFS & Protobuf** : `gtfs-realtime-bindings`, `protobufjs`, `csv-parse`, `adm-zip`
* **Qualité & Tests** : [Jest 30](https://jestjs.io/), [Testing Library](https://testing-library.com/), [Playwright](https://playwright.dev/), [ESLint](https://eslint.org/)
* **Hébergement** : [Vercel](https://vercel.com/) en production (`gerzatlive.desimone.fr`) · `Dockerfile` / `nixpacks.toml` pour l'auto-hébergement

---

## 🧱 Architecture des Données

```mermaid
flowchart LR
  subgraph Sources[Sources Officielles]
    T2CStatic[GTFS SMTC / Clermont Métropole]
    T2CRT[GTFS-RT Protobuf / transport.data.gouv.fr]
    T2CSIV[API SIV T2C / itineraries, stops, alerts]
    BAN[Base Adresse Nationale / api-adresse.data.gouv.fr]
    SNCF[API SNCF / Navitia]
  end

  subgraph Pipeline[Pipeline de Données Local]
    StaticSchedule["src/data/static_schedule.json (90j)"]
    GtfsConfig["src/data/gtfs_config.json"]
    LineE1Data["public/data/lineE1_data.json"]
    E1StopTimes["public/data/e1_stop_times.json"]
  end

  subgraph Core[Services Backend Next.js]
    BusService["bus.service.ts"]
    E1Service["t2c-line-e1.service.ts"]
    TrainService["train.service.ts"]
    PlannerService["t2c-planner.service.ts"]
    ItinerariesService["t2c-itineraries.service.ts"]
  end

  subgraph UI[Composants UI / Hub]
    SplitFlap[SplitFlap 3D Board]
    Timeline[TripTimeline Spatiale]
    Planner[Itinéraires + Carte Trajet]
    Map[Carte Live Leaflet]
  end

  T2CStatic --> Pipeline
  T2CRT --> BusService
  T2CRT --> E1Service
  T2CSIV --> PlannerService
  BAN --> PlannerService
  SNCF --> TrainService
  TrainService -. Alternative TER .-> PlannerService
  Pipeline --> BusService
  Pipeline --> E1Service
  BusService --> SplitFlap
  E1Service --> Timeline
  E1Service --> Map
  PlannerService --> Planner
  ItinerariesService -. Fallback Nuit .-> BusService
```

---

## ⚡ Démarrage Rapide

```bash
git clone https://github.com/nickdesi/BusTrainGerzat.git
cd BusTrainGerzat
npm install
cp .env.example .env.local
```

Renseignez votre clé API SNCF dans `.env.local` :

```env
# Clé API SNCF / Navitia (obligatoire pour les départs TER en gare de Gerzat)
SNCF_API_KEY=votre_cle_api_sncf

# Optionnel : identifiant Navitia de la gare (défaut : gare de Gerzat)
# SNCF_STOP_AREA=stop_area:SNC:FR::LMO:...
```

Puis lancez le serveur de développement :

```bash
npm run dev
```

Ouvrez `http://localhost:3000`.

---

## 🔄 Mise à Jour GTFS Automatisée

```bash
npm run gtfs:update
```

Exécute séquentiellement :
1. `scripts/gtfs/check_gtfs_update.ts` : télécharge le GTFS SMTC avec retry exponentiel.
2. `scripts/gtfs/extract_lineE1_data.ts` : extrait les tracés et arrêts de la ligne E1.
3. `scripts/gtfs/generate_e1_stop_times.ts` : compile les horaires et trips détaillés.
4. `scripts/gtfs/generate_static_json.ts` : génère `src/data/static_schedule.json` (jusqu'à 90 jours).

Le workflow [`.github/workflows/update-gtfs.yml`](.github/workflows/update-gtfs.yml) met à jour ces données automatiquement deux fois par jour (`17 4,16 * * *`).

---

## 🧪 Qualité & CI

```bash
# Linter ESLint
npm run lint

# Vérification TypeScript
npm run typecheck

# Tests unitaires & intégration (14 suites, 126 tests)
npm test

# Build de production
npm run build
```

---

## 📱 Installation sur Smartphone (PWA)

* **iOS (Safari)** : Ouvrir [gerzatlive.desimone.fr](https://gerzatlive.desimone.fr) > *Partager* > **« Sur l'écran d'accueil »**.
* **Android (Chrome)** : Ouvrir le site > Menu `⋮` > **« Installer l'application »**.

---

## 📄 Licence & Auteur

Projet open-source sous licence [MIT](LICENSE).
Créé et maintenu par **[Nicolas De Simone](https://github.com/nickdesi)** à Gerzat (63360).
