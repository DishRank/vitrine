/**
 * Adresse envoyée à Vercel Web Analytics : sans jeton ni identifiant.
 *
 * Plusieurs liens portent un secret qui donne accès à quelque chose : vote d'une
 * sortie (/s/<jeton>), invitation de groupe (/g/<code>, /join/<code>), cadeau
 * allergènes (/pro/allergenes/<jeton>), connexion (?token_hash=…, ?code=…,
 * #access_token=…). Ces segments sont remplacés par leur modèle, et seuls les
 * paramètres utiles à la mesure sont gardés (campagnes utm_*, source d'un QR).
 */
const SECRET_SEGMENTS: ReadonlyArray<[RegExp, string]> = [
  [/^\/s\/[^/]+/, '/s/[token]'],
  [/^\/g\/[^/]+/, '/g/[code]'],
  [/^\/join\/[^/]+/, '/join/[code]'],
  [/^\/pro\/allergenes\/[^/]+/, '/pro/allergenes/[token]'],
];

const KEPT_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'src'];

export function redactAnalyticsUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw.split(/[?#]/)[0];
  }
  for (const [pattern, replacement] of SECRET_SEGMENTS) {
    if (pattern.test(url.pathname)) {
      url.pathname = url.pathname.replace(pattern, replacement);
      break;
    }
  }
  const kept = new URLSearchParams();
  for (const key of KEPT_PARAMS) {
    const value = url.searchParams.get(key);
    if (value !== null) kept.set(key, value);
  }
  url.search = kept.toString();
  url.hash = '';
  return url.toString();
}
