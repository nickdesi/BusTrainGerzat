import React from 'react';

export const GERZAT_FAQS = [
  {
    question: 'Quelle ligne de bus relie Gerzat à Clermont-Ferrand ?',
    answer:
      'La ligne Express E1 du réseau T2C dessert Gerzat (notamment les arrêts Champfleuri et Patural) vers Clermont-Ferrand, Aubière (Place des Ramacles) et Romagnat (La Gazelle).',
  },
  {
    question: 'Combien de temps dure le trajet en train TER entre Gerzat et Clermont-Ferrand ?',
    answer:
      'Le trajet direct en TER SNCF entre la gare de Gerzat et Clermont-Ferrand dure environ 7 minutes, avec des liaisons régulières également vers Riom, Vichy et Moulins.',
  },
  {
    question: 'Les horaires affichés sur Gerzat Live sont-ils en temps réel ?',
    answer:
      'Oui. Gerzat Live agrège les flux temps réel GTFS-RT de la T2C et l’API temps réel SNCF TER pour afficher les retards, suppressions, quais et positions des bus sur la carte.',
  },
  {
    question: 'Que se passe-t-il si le flux temps réel T2C ou SNCF est indisponible ?',
    answer:
      'L’application bascule automatiquement sur les horaires théoriques officiels tout en affichant un bandeau d’information afin de ne jamais bloquer la consultation.',
  },
] as const;

/**
 * High-precision Schema.org JSON-LD structured data graph for Gerzat Live.
 * Validated for Google Search Console, Google Rich Results, and GEO/AI engines.
 */
export default function StructuredData() {
  const schemaGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://gerzatlive.desimone.fr/#website',
        url: 'https://gerzatlive.desimone.fr/',
        name: 'Gerzat Live',
        alternateName: ['GerzatLive', 'Bus Train Gerzat', 'Horaires Gerzat T2C TER'],
        description: 'Horaires en direct des bus T2C (ligne E1) et trains TER SNCF à Gerzat.',
        inLanguage: 'fr-FR',
        publisher: {
          '@type': 'Person',
          '@id': 'https://gerzatlive.desimone.fr/#author',
          name: 'Nicolas De Simone',
          url: 'https://github.com/nickdesi',
        },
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
          'Application web progressive (PWA) de suivi en temps réel des bus T2C Ligne E1 et des trains TER en gare de Gerzat.',
        featureList: [
          'Horaires bus T2C en direct (Ligne Express E1)',
          'Horaires TER SNCF en gare de Gerzat',
          'Carte interactive des véhicules en circulation',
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
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 45.8236,
          longitude: 3.1444,
        },
      },
      {
        '@type': 'BusStop',
        '@id': 'https://gerzatlive.desimone.fr/#busstop-champfleuri',
        name: 'Gerzat Champfleuri (Ligne T2C E1)',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
        geo: {
          '@type': 'GeoCoordinates',
          latitude: 45.8335,
          longitude: 3.1432,
        },
      },
      {
        '@type': 'BusStop',
        '@id': 'https://gerzatlive.desimone.fr/#busstop-patural',
        name: 'Gerzat Patural (Ligne T2C E1)',
        address: {
          '@type': 'PostalAddress',
          addressLocality: 'Gerzat',
          postalCode: '63360',
          addressRegion: 'Auvergne-Rhône-Alpes',
          addressCountry: 'FR',
        },
      },
      {
        '@type': 'FAQPage',
        '@id': 'https://gerzatlive.desimone.fr/#faq',
        mainEntity: GERZAT_FAQS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': 'https://gerzatlive.desimone.fr/#breadcrumb',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Accueil',
            item: 'https://gerzatlive.desimone.fr/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Tableau des Départs',
            item: 'https://gerzatlive.desimone.fr/app',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: 'Arrivées',
            item: 'https://gerzatlive.desimone.fr/app/arrivees',
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: 'Carte Interactive',
            item: 'https://gerzatlive.desimone.fr/app/carte',
          },
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaGraph) }}
    />
  );
}
