import type { MetadataRoute } from "next";

const LAST_MODIFIED = new Date("2026-12-22T14:30:00.000Z");

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://gerzatlive.desimone.fr";

  return [
    { url: baseUrl, lastModified: LAST_MODIFIED, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/app`, lastModified: LAST_MODIFIED, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/gare-de-gerzat`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/bus-t2c-gerzat`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/app/arrivees`, lastModified: LAST_MODIFIED, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/app/itineraires`, lastModified: LAST_MODIFIED, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/app/carte`, lastModified: LAST_MODIFIED, changeFrequency: "hourly", priority: 0.8 },
    { url: `${baseUrl}/arrets/champfleuri`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/arrets/patural`, lastModified: LAST_MODIFIED, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/infos-pratiques`, lastModified: LAST_MODIFIED, changeFrequency: "monthly", priority: 0.7 },
  ];
}
