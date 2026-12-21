export interface DreamCoverPreset {
  id: string;
  label: string;
  gradient: string;
  accent: string;
}

export const DREAM_COVER_PRESETS: DreamCoverPreset[] = [
  {
    id: 'emerald-horizon',
    label: 'Emerald Horizon',
    gradient:
      'radial-gradient(ellipse 80% 70% at 85% 15%, rgba(57,229,140,0.45), transparent 60%), linear-gradient(135deg, #062119 0%, #0d3a2c 52%, #071913 100%)',
    accent: '#39E58C',
  },
  {
    id: 'northern-aurora',
    label: 'Northern Aurora',
    gradient:
      'radial-gradient(ellipse 75% 70% at 20% 20%, rgba(167,139,250,0.42), transparent 58%), radial-gradient(ellipse 70% 65% at 85% 75%, rgba(34,211,238,0.4), transparent 58%), linear-gradient(135deg, #061820 0%, #0e2536 55%, #17122c 100%)',
    accent: '#22D3EE',
  },
  {
    id: 'golden-summit',
    label: 'Golden Summit',
    gradient:
      'radial-gradient(ellipse 78% 72% at 82% 22%, rgba(251,191,36,0.42), transparent 58%), radial-gradient(ellipse 65% 65% at 15% 88%, rgba(249,115,22,0.34), transparent 60%), linear-gradient(135deg, #1d1018 0%, #341a20 55%, #1a0f1e 100%)',
    accent: '#F59E0B',
  },
  {
    id: 'midnight-tide',
    label: 'Midnight Tide',
    gradient:
      'radial-gradient(ellipse 80% 70% at 78% 18%, rgba(66,165,255,0.46), transparent 60%), linear-gradient(135deg, #061428 0%, #0d2b52 55%, #061224 100%)',
    accent: '#42A5FF',
  },
  {
    id: 'forest-mist',
    label: 'Forest Mist',
    gradient:
      'radial-gradient(ellipse 75% 65% at 25% 25%, rgba(52,211,153,0.32), transparent 62%), radial-gradient(ellipse 70% 65% at 80% 80%, rgba(16,185,129,0.28), transparent 60%), linear-gradient(135deg, #0a1f1b 0%, #14382f 52%, #0c241d 100%)',
    accent: '#34D399',
  },
  {
    id: 'twilight-bloom',
    label: 'Twilight Bloom',
    gradient:
      'radial-gradient(ellipse 72% 72% at 80% 18%, rgba(244,114,182,0.38), transparent 58%), radial-gradient(ellipse 72% 68% at 18% 85%, rgba(129,140,248,0.38), transparent 60%), linear-gradient(135deg, #191026 0%, #2a183b 54%, #131124 100%)',
    accent: '#C084FC',
  },
];

export const DREAM_CATEGORIES = [
  'Career & Craft',
  'Learning & Mastery',
  'Health & Energy',
  'Creative Projects',
  'Financial Freedom',
  'Travel & Experience',
  'Personal Growth',
] as const;

export function getDreamCoverPreset(id: string): DreamCoverPreset {
  return DREAM_COVER_PRESETS.find((p) => p.id === id) ?? DREAM_COVER_PRESETS[0];
}
