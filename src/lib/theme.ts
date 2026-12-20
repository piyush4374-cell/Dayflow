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
    cardBg: 'bg-indigo-50/65',
    cardBorder: 'border-indigo-200/75',
    badgeBg: 'bg-indigo-100/80',
    badgeText: 'text-indigo-800',
    accentBar: 'bg-indigo-500',
  },
  Mathematics: {
    cardBg: 'bg-emerald-50/65',
    cardBorder: 'border-emerald-200/75',
    badgeBg: 'bg-emerald-100/80',
    badgeText: 'text-emerald-800',
    accentBar: 'bg-emerald-600',
  },
  Physics: {
    cardBg: 'bg-sky-50/65',
    cardBorder: 'border-sky-200/75',
    badgeBg: 'bg-sky-100/80',
    badgeText: 'text-sky-800',
    accentBar: 'bg-sky-500',
  },
  'Reading & Notes': {
    cardBg: 'bg-amber-50/65',
    cardBorder: 'border-amber-200/80',
    badgeBg: 'bg-amber-100/80',
    badgeText: 'text-amber-900',
    accentBar: 'bg-amber-500',
  },
  'Projects & Labs': {
    cardBg: 'bg-teal-50/65',
    cardBorder: 'border-teal-200/75',
    badgeBg: 'bg-teal-100/80',
    badgeText: 'text-teal-800',
    accentBar: 'bg-teal-600',
  },
  'Exam Revision': {
    cardBg: 'bg-rose-50/65',
    cardBorder: 'border-rose-200/75',
    badgeBg: 'bg-rose-100/80',
    badgeText: 'text-rose-800',
    accentBar: 'bg-rose-500',
  },
  Languages: {
    cardBg: 'bg-violet-50/65',
    cardBorder: 'border-violet-200/75',
    badgeBg: 'bg-violet-100/80',
    badgeText: 'text-violet-800',
    accentBar: 'bg-violet-500',
  },
  General: {
    cardBg: 'bg-stone-50/90',
    cardBorder: 'border-stone-200/85',
    badgeBg: 'bg-stone-200/70',
    badgeText: 'text-stone-800',
    accentBar: 'bg-stone-500',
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
  Urgent: 'bg-rose-50 text-rose-700 border-rose-200',
  High: 'bg-amber-50 text-amber-800 border-amber-200',
  Medium: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Low: 'bg-stone-100 text-stone-600 border-stone-200',
};

export const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Hard: 'text-rose-700',
  Medium: 'text-amber-700',
  Easy: 'text-emerald-700',
};
