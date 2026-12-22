'use client';
import { Analytics } from '@vercel/analytics/next';
import { redactAnalyticsUrl } from '@/lib/analyticsUrl';
import { isUncounted } from '@/lib/top/mesure';

/** Comme SiteAnalytics, mais muet sur les navigateurs marqués « famille ». */
export default function TopAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => (isUncounted() ? null : { ...event, url: redactAnalyticsUrl(event.url) })}
    />
  );
}
