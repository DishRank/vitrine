'use client';

import { Analytics } from '@vercel/analytics/next';
import { redactAnalyticsUrl } from '@/lib/analyticsUrl';

/**
 * Mesure d'audience (Vercel Web Analytics), à placer dans chaque <body> du site.
 *
 * Sans cookie ni identifiant stocké chez le visiteur : elle compte tout le
 * monde, sans bandeau, contrairement à Google Analytics (CookieConsent), qui ne
 * se charge qu'après « Accepter ». Script et envois restent sur dishrank.fr
 * (/_vercel/insights), donc compatibles avec la CSP de proxy.ts. Les jetons des
 * liens de partage et de connexion sont retirés avant envoi (lib/analyticsUrl).
 * Ne mesure rien tant que Web Analytics n'est pas activé sur le projet Vercel.
 */
export default function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: redactAnalyticsUrl(event.url) })} />;
}
