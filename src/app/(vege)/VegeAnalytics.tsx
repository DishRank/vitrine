'use client';
import { Analytics } from '@vercel/analytics/next';

/**
 * Pages vues, sans cookie :
 *   /vege              arrivées
 *   /vege/envoye       arrivées par « Envoyer au groupe »
 *   /vege/etape/avis   premier avis donné sur ce navigateur
 */
export default function VegeAnalytics() {
  return (
    <Analytics
      beforeSend={(e) => {
        const [url, query = ''] = e.url.split('?');
        return { ...e, url: new URLSearchParams(query).has('r') ? `${url}/envoye` : url };
      }}
    />
  );
}
