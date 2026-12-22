import React from 'react';

export interface FaqItem {
  readonly question: string;
  readonly answer: string;
}

export interface BreadcrumbItem {
  readonly name: string;
  readonly url: string;
}

export const GERZAT_FAQS: readonly FaqItem[] = [
  {
    question: 'Quelle ligne de bus relie Gerzat à Clermont-Ferrand ?',
    answer:
      'La ligne Express E1 du réseau T2C (qui succède à l’ancienne ligne 20) dessert Gerzat via les arrêts Champfleuri et Patural vers Clermont-Ferrand, Aubière (Place des Ramacles) et Romagnat (La Gazelle).',
  },
  {
    question: 'Combien de temps dure le trajet en train TER entre Gerzat et Clermont-Ferrand ?',
    answer:
      'Le trajet direct en TER SNCF entre la gare de Gerzat et Clermont-Ferrand dure environ 7 minutes, avec des liaisons régulières également vers Riom-Châtel-Guyon, Vichy et Moulins.',
  },
  {
    question: 'Les horaires affichés sur Gerzat Live sont-ils en temps réel ?',
    answer:
      'Oui. Gerzat Live agrège les flux temps réel GTFS-RT multi-lignes de la T2C (retards, avances, suppressions sur 23 lignes dont E1 et Tram A) et l’API temps réel SNCF TER sur les tableaux de départs, arrivées, la carte GPS et le calculateur d’itinéraires.',
  },
  {
    question: 'Peut-on calculer un itinéraire T2C depuis Gerzat sur Gerzat Live ?',
    answer:
      'Oui. Le module Itinéraires (/app/itineraires) interroge tout le réseau T2C (bus et tram) et la Base Adresse Nationale avec retards temps réel GTFS-RT, alertes trafic en direct, tracé Leaflet, filtre sans correspondance, vérification PMR des arrêts et alternative express TER (~7 min) entre Gerzat et Clermont-Ferrand.',
  },
  {
    question: 'Que se passe-t-il si le flux temps réel T2C ou SNCF est indisponible ?',
    answer:
      'L’application bascule automatiquement sur les horaires théoriques officiels tout en affichant un bandeau d’information afin de ne jamais bloquer la consultation.',
  },
];

const GERZAT_CITY = {
  '@type': 'City',
  name: 'Gerzat',
  postalCode: '63360',
  addressCountry: 'FR',
};

function buildBreadcrumbList(id: string, items: readonly BreadcrumbItem[]) {
  return {
    '@type': 'BreadcrumbList',
    '@id': id,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function buildFaqPage(id: string, faqs: readonly FaqItem[]) {
  return {
    '@type': 'FAQPage',
    '@id': id,
    mainEntity: faqs.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };
}

const WEBSITE_ENTITY = {
  '@type': 'WebSite',
  '@id': 'https://gerzatlive.desimone.fr/#website',
  url: 'https://gerzatlive.desimone.fr',
  name: 'Gerzat Live',
  alternateName: ['GerzatLive', 'gerzat live', 'gerzatlive', 'Bus Train Gerzat'],
  description: 'Horaires en direct des bus T2C (ligne E1), trains TER SNCF et calculateur d’itinéraires à Gerzat.',
  inLanguage: 'fr-FR',
  publisher: {
    '@type': 'Organization',
    '@id': 'https://gerzatlive.desimone.fr/#organization',
    name: 'Gerzat Live',
    alternateName: ['GerzatLive', 'gerzat live'],
    url: 'https://gerzatlive.desimone.fr',
    logo: 'https://gerzatlive.desimone.fr/icon-512.png',
  },
};

/**
 * Schema.org JSON-LD graph exclusively for the homepage (`/`).
 */
export function HomeStructuredData() {
  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      WEBSITE_ENTITY,
      {
        '@type': 'Person',
        '@id': 'https://gerzatlive.desimone.fr/#author',
        name: 'Nicolas De Simone',
        url: 'https://github.com/nickdesi',
      },
      {
        '@type': 'WebApplication',
        '@id': 'https://gerzatlive.desimone.fr/#webapp',
        isPartOf: { '@id': 'https://gerzatlive.desimone.fr/#website' },
        name: 'Gerzat Live - Transports en direct',
        url: 'https://gerzatlive.desimone.fr/app',
        applicationCategory: 'TravelApplication',
        operatingSystem: 'All',
        browserRequirements: 'Requires JavaScript. Requires HTML5.',
        inLanguage: 'fr-FR',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
        },
        description:
          'Application web progressive (PWA) de suivi en temps réel des bus T2C (Ligne E1 et réseau complet), calculateur d’itinéraires et trains TER en gare de Gerzat.',
        featureList: [
          'Horaires bus T2C en direct (Ligne Express E1)',
          'Calculateur d’itinéraires T2C multi-lignes (bus & tram) avec retards GTFS-RT',
          'Horaires TER SNCF en gare de Gerzat et alternative express (~7 min)',
          'Alertes trafic T2C, filtre direct et vérification d’accessibilité PMR',
          'Carte interactive des véhicules et des tracés d’itinéraires',
          'Tableau des départs et arrivées façon aéroport',
          'Fonctionnement hors-ligne et notifications',
        ],
        screenshot: 'https://gerzatlive.desimone.fr/opengraph-image',
        author: { '@id': 'https://gerzatlive.desimone.fr/#author' },
      },
      {
        '@type': 'TrainStation',
        '@id': 'https://gerzatlive.desimone.fr/#station-gerzat',
        name: 'Gare de Gerzat',
        url: 'https://gerzatlive.desimone.fr/gare-de-gerzat',
        sameAs: ['https://fr.wikipedia.org/wiki/Gare_de_Gerzat'],
        containedInPlace: GERZAT_CITY,
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 45.833705,
          longitude: 3.143445,
        },
      },
      {
        '@type': 'BusStop',
        '@id': 'https://gerzatlive.desimone.fr/#busstop-champfleuri',
        name: 'Gerzat Champfleuri (Ligne T2C E1)',
        url: 'https://gerzatlive.desimone.fr/arrets/champfleuri',
        containedInPlace: GERZAT_CITY,
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 45.835345,
          longitude: 3.147658,
        },
      },
      {
        '@type': 'BusStop',
        '@id': 'https://gerzatlive.desimone.fr/#busstop-patural',
        name: 'Gerzat Patural (Ligne T2C E1)',
        url: 'https://gerzatlive.desimone.fr/arrets/patural',
        containedInPlace: GERZAT_CITY,
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 45.825836,
          longitude: 3.145781,
        },
      },
      buildFaqPage('https://gerzatlive.desimone.fr/#faq', GERZAT_FAQS),
      buildBreadcrumbList('https://gerzatlive.desimone.fr/#breadcrumb', [
        { name: 'Accueil', url: 'https://gerzatlive.desimone.fr' },
      ]),
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaGraph) }}
    />
  );
}

/**
 * Per-page JSON-LD for subpages: emits an accurate BreadcrumbList and optional visible FAQPage.
 */
export function PageStructuredData({
  pageUrl,
  breadcrumbs,
  faqs,
}: {
  pageUrl: string;
  breadcrumbs: readonly BreadcrumbItem[];
  faqs?: readonly FaqItem[];
}) {
  const graph: Record<string, unknown>[] = [
    WEBSITE_ENTITY,
    buildBreadcrumbList(`${pageUrl}#breadcrumb`, breadcrumbs),
  ];

  if (faqs && faqs.length > 0) {
    graph.push(buildFaqPage(`${pageUrl}#faq`, faqs));
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          '@context': 'https://schema.org',
          '@graph': graph,
        }),
      }}
    />
  );
}
