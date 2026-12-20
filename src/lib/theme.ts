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
    cardBg: 'bg-[#12252A]/85',
    cardBorder: 'border-cyan-400/20',
    badgeBg: 'bg-cyan-400/12',
    badgeText: 'text-cyan-200',
    accentBar: 'bg-cyan-400',
  },
  Mathematics: {
    cardBg: 'bg-[#10261E]/85',
    cardBorder: 'border-[#39E58C]/22',
    badgeBg: 'bg-[#39E58C]/12',
    badgeText: 'text-[#8AF0BA]',
    accentBar: 'bg-[#39E58C]',
  },
  Physics: {
    cardBg: 'bg-[#12232B]/85',
    cardBorder: 'border-sky-400/20',
    badgeBg: 'bg-sky-400/12',
    badgeText: 'text-sky-200',
    accentBar: 'bg-sky-400',
  },
  'Reading & Notes': {
    cardBg: 'bg-[#232116]/85',
    cardBorder: 'border-amber-400/22',
    badgeBg: 'bg-amber-400/12',
    badgeText: 'text-amber-200',
    accentBar: 'bg-amber-400',
  },
  'Projects & Labs': {
    cardBg: 'bg-[#102522]/85',
    cardBorder: 'border-teal-400/22',
    badgeBg: 'bg-teal-400/12',
    badgeText: 'text-teal-200',
    accentBar: 'bg-teal-400',
  },
  'Exam Revision': {
    cardBg: 'bg-[#251A1C]/85',
    cardBorder: 'border-rose-400/22',
    badgeBg: 'bg-rose-400/12',
    badgeText: 'text-rose-200',
    accentBar: 'bg-rose-400',
  },
  Languages: {
    cardBg: 'bg-[#1E1C29]/85',
    cardBorder: 'border-violet-400/22',
    badgeBg: 'bg-violet-400/12',
    badgeText: 'text-violet-200',
    accentBar: 'bg-violet-400',
  },
  General: {
    cardBg: 'bg-[#152920]/85',
    cardBorder: 'border-[rgba(110,220,160,0.14)]',
    badgeBg: 'bg-[#91A69A]/15',
    badgeText: 'text-[#C6D8CE]',
    accentBar: 'bg-[#91A69A]',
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
  Urgent: 'bg-rose-500/15 text-rose-200 border-rose-400/30',
  High: 'bg-amber-500/15 text-amber-200 border-amber-400/30',
  Medium: 'bg-[#39E58C]/12 text-[#8AF0BA] border-[#39E58C]/25',
  Low: 'bg-[#91A69A]/12 text-[#B8C9BF] border-[#91A69A]/25',
};

export const PRIORITY_DOTS: Record<Priority, string> = {
  Urgent: 'bg-rose-400',
  High: 'bg-amber-400',
  Medium: 'bg-[#39E58C]',
  Low: 'bg-[#91A69A]',
};

export const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Hard: 'text-rose-300',
  Medium: 'text-amber-300',
  Easy: 'text-[#39E58C]',
};
