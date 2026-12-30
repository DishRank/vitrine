import type { Dish } from './duels';

/**
 * « Devine mon top » : on montre deux plats du top d'un ami, il faut deviner
 * lequel il préfère. Le corrigé est dans le lien (rien côté serveur) : quelqu'un
 * de motivé peut le lire, ce n'est qu'un jeu entre amis.
 */
export const MAX_QUESTIONS = 8;

/** À 3 plats, un sans-faute sur six tombe par hasard ; à 4, un sur vingt-quatre. */
export const tooEasy = (dishes: number) => dishes < 4;

export type Question = { pair: [Dish, Dish]; correct: 0 | 1 };

/** Tirage reproductible : même lien, mêmes questions, donc scores comparables. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Toutes les paires, mélangées, 8 au plus ; le bon côté est lui aussi tiré. */
export function makeQuestions(dishes: Dish[], seed: string): Question[] {
  const rand = seeded(seed);
  const all: Question[] = [];
  for (let i = 0; i < dishes.length; i++) {
    for (let j = i + 1; j < dishes.length; j++) {
      const correct = rand() < 0.5 ? 0 : 1;
      all.push({ pair: correct === 0 ? [dishes[i], dishes[j]] : [dishes[j], dishes[i]], correct });
    }
  }
  for (let i = all.length - 1; i > 0; i--) {
    const k = Math.floor(rand() * (i + 1));
    [all[i], all[k]] = [all[k], all[i]];
  }
  return all.slice(0, MAX_QUESTIONS);
}

export const countRight = (questions: Question[], guesses: number[]) =>
  questions.filter((q, i) => q.correct === guesses[i]).length;

/** Au hasard, on tombe juste une fois sur deux : la moitié n'est pas un bon score. */
export function verdict(right: number, total: number, who: string): string {
  if (right === total) return `Tu connais ${who} par cœur.`;
  if (right / total >= 0.75) return `Tu connais bien ${who}.`;
  if (right / total > 0.5) return `Tu connais un peu ${who}.`;
  return `Tu ne connais pas ${who}, tu tires au sort.`;
}

/** « de Léa », « d’Inès ». */
export const de = (name: string) => (/^[aeiouyhàâäéèêëîïôöùûüœæ]/i.test(name) ? `d’${name}` : `de ${name}`);
