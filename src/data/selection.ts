import type { ProjectSlug } from "./projects";

// The four pieces shown at full size on the home page and at the top of the index.
export const selection = {
  zenarios: {
    art: "forest",
    en: "A financial planner that tests your savings against 1,000 possible market futures.",
    de: "Ein Finanzplaner, der deine Ersparnisse in 1.000 möglichen Marktszenarien testet.",
  },
  undercurrent: {
    art: "current",
    en: "A trend detector that follows new ideas as they spread across 45 Reddit communities.",
    de: "Ein Trenddetektor, der verfolgt, wie sich neue Ideen in 45 Reddit-Communitys ausbreiten.",
  },
  paperscores: {
    art: "herbs",
    en: "A journal directory and a reporting check for biomedical papers, with quotes you can verify.",
    de: "Ein Zeitschriftenverzeichnis und eine Prüfung für biomedizinische Studien mit überprüfbaren Zitaten.",
  },
  apnoe: {
    art: "ocean",
    en: "A breath-hold trainer for iPhone that coaches you by sound and touch, even with your eyes closed.",
    de: "Ein Atemtrainer fürs iPhone, der dich mit Tönen und Vibrationen durch jede Übung führt.",
  },
} satisfies Partial<Record<ProjectSlug, {art:string;en:string;de:string}>>;

export type Selection = keyof typeof selection;
export function isSelected(slug: string): slug is Selection {
  return Object.hasOwn(selection,slug);
}
