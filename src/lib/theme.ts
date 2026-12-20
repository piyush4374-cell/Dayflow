import type { Difficulty, Priority } from '../../shared/types';

export interface CategoryStyle {
  cardBg: string;
  cardBorder: string;
  badgeBg: string;
  badgeText: string;
  accentBar: string;
}

const PRESET_CATEGORY_STYLES: Record<string, CategoryStyle> = {
  Algorithms: {
    cardBg: 'bg-indigo-50/45',
    cardBorder: 'border-indigo-200/65',
    badgeBg: 'bg-indigo-500/10',
    badgeText: 'text-indigo-800',
    accentBar: 'bg-indigo-500',
  },
  Mathematics: {
    cardBg: 'bg-emerald-50/45',
    cardBorder: 'border-emerald-200/70',
    badgeBg: 'bg-emerald-600/10',
    badgeText: 'text-emerald-800',
    accentBar: 'bg-emerald-600',
  },
  Physics: {
    cardBg: 'bg-sky-50/45',
    cardBorder: 'border-sky-200/65',
    badgeBg: 'bg-sky-500/10',
    badgeText: 'text-sky-800',
    accentBar: 'bg-sky-500',
  },
  'Reading & Notes': {
    cardBg: 'bg-amber-50/45',
    cardBorder: 'border-amber-200/70',
    badgeBg: 'bg-amber-500/12',
    badgeText: 'text-amber-900',
    accentBar: 'bg-amber-500',
  },
  'Projects & Labs': {
    cardBg: 'bg-teal-50/45',
    cardBorder: 'border-teal-200/65',
    badgeBg: 'bg-teal-600/10',
    badgeText: 'text-teal-800',
    accentBar: 'bg-teal-600',
  },
  'Exam Revision': {
    cardBg: 'bg-rose-50/45',
    cardBorder: 'border-rose-200/65',
    badgeBg: 'bg-rose-500/10',
    badgeText: 'text-rose-800',
    accentBar: 'bg-rose-500',
  },
  Languages: {
    cardBg: 'bg-violet-50/45',
    cardBorder: 'border-violet-200/65',
    badgeBg: 'bg-violet-500/10',
    badgeText: 'text-violet-800',
    accentBar: 'bg-violet-500',
  },
  General: {
    cardBg: 'bg-stone-50/75',
    cardBorder: 'border-stone-200/80',
    badgeBg: 'bg-stone-500/10',
    badgeText: 'text-stone-700',
    accentBar: 'bg-stone-400',
  },
};

const PALETTE_LIST: CategoryStyle[] = Object.values(PRESET_CATEGORY_STYLES);

export const STUDY_CATEGORIES = Object.keys(PRESET_CATEGORY_STYLES);

export function getCategoryStyle(category: string): CategoryStyle {
  if (PRESET_CATEGORY_STYLES[category]) {
    return PRESET_CATEGORY_STYLES[category];
  }
  let hash = 0;
  for (let i = 0; i < category.length; i += 1) {
    hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
  }
  return PALETTE_LIST[hash % PALETTE_LIST.length];
}

export const PRIORITY_STYLES: Record<Priority, string> = {
  Urgent: 'bg-rose-50/90 text-rose-700 border-rose-200/80',
  High: 'bg-amber-50/90 text-amber-800 border-amber-200/80',
  Medium: 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80',
  Low: 'bg-stone-100/90 text-stone-600 border-stone-200/80',
};

export const PRIORITY_DOTS: Record<Priority, string> = {
  Urgent: 'bg-rose-500',
  High: 'bg-amber-500',
  Medium: 'bg-emerald-500',
  Low: 'bg-stone-400',
};

export const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Hard: 'text-rose-700',
  Medium: 'text-amber-700',
  Easy: 'text-emerald-700',
};
