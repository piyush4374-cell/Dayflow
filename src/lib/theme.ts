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
    cardBg: 'df-cat-alg-card',
    cardBorder: 'df-cat-alg-border',
    badgeBg: 'df-cat-alg-badge',
    badgeText: 'df-cat-alg-text',
    accentBar: 'df-cat-alg-bar',
  },
  Mathematics: {
    cardBg: 'df-cat-math-card',
    cardBorder: 'df-cat-math-border',
    badgeBg: 'df-cat-math-badge',
    badgeText: 'df-cat-math-text',
    accentBar: 'df-cat-math-bar',
  },
  Physics: {
    cardBg: 'df-cat-phys-card',
    cardBorder: 'df-cat-phys-border',
    badgeBg: 'df-cat-phys-badge',
    badgeText: 'df-cat-phys-text',
    accentBar: 'df-cat-phys-bar',
  },
  'Reading & Notes': {
    cardBg: 'df-cat-read-card',
    cardBorder: 'df-cat-read-border',
    badgeBg: 'df-cat-read-badge',
    badgeText: 'df-cat-read-text',
    accentBar: 'df-cat-read-bar',
  },
  'Projects & Labs': {
    cardBg: 'df-cat-proj-card',
    cardBorder: 'df-cat-proj-border',
    badgeBg: 'df-cat-proj-badge',
    badgeText: 'df-cat-proj-text',
    accentBar: 'df-cat-proj-bar',
  },
  'Exam Revision': {
    cardBg: 'df-cat-exam-card',
    cardBorder: 'df-cat-exam-border',
    badgeBg: 'df-cat-exam-badge',
    badgeText: 'df-cat-exam-text',
    accentBar: 'df-cat-exam-bar',
  },
  Languages: {
    cardBg: 'df-cat-lang-card',
    cardBorder: 'df-cat-lang-border',
    badgeBg: 'df-cat-lang-badge',
    badgeText: 'df-cat-lang-text',
    accentBar: 'df-cat-lang-bar',
  },
  General: {
    cardBg: 'df-cat-gen-card',
    cardBorder: 'df-cat-gen-border',
    badgeBg: 'df-cat-gen-badge',
    badgeText: 'df-cat-gen-text',
    accentBar: 'df-cat-gen-bar',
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
  Urgent: 'df-prio-urgent',
  High: 'df-prio-high',
  Medium: 'df-prio-medium',
  Low: 'df-prio-low',
};

export const PRIORITY_DOTS: Record<Priority, string> = {
  Urgent: 'df-prio-dot-urgent',
  High: 'df-prio-dot-high',
  Medium: 'df-prio-dot-medium',
  Low: 'df-prio-dot-low',
};

export const DIFFICULTY_STYLES: Record<Difficulty, string> = {
  Hard: 'df-diff-hard',
  Medium: 'df-diff-medium',
  Easy: 'df-diff-easy',
};
