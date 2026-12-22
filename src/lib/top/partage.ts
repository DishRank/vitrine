/** Feuille de partage du téléphone, sinon copie du lien, sinon lien à copier soi-même. */
export type ShareResult = 'partage' | 'copie' | 'annule' | 'manuel';

export async function shareLink(text: string, url: string): Promise<ShareResult> {
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return 'partage';
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'annule';
    }
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copie';
  } catch {
    window.prompt('Copie ce lien :', url);
    return 'manuel';
  }
}

export const COPIED = 'Lien copié. Colle-le dans ta conversation.';
