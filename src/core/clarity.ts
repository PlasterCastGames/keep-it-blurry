import type { ClarityTierKey, HeadlinesData, PolaroidSummary } from './types';

export function getClarityTier(waveClarity: number, totalClarity: number): ClarityTierKey {
  if (totalClarity >= 100) return 'exposed';
  if (waveClarity <= 10) return 'potato';
  if (waveClarity <= 40) return 'blurry';
  return 'tooClose';
}

export function buildPolaroidSummary(params: {
  waveNumber: number;
  waveTitle: string;
  waveClarity: number;
  totalClarity: number;
  headlines: HeadlinesData;
  featuredCryptidId: string;
}): PolaroidSummary {
  const { waveNumber, waveTitle, waveClarity, totalClarity, headlines, featuredCryptidId } = params;
  const clampedWave = Math.max(0, Math.min(100, Math.round(waveClarity)));
  const clampedTotal = Math.max(0, Math.min(100, Math.round(totalClarity)));
  const tier = getClarityTier(clampedWave, clampedTotal);
  const tierDef = headlines[tier];
  const headline = tierDef.headlines[(waveNumber - 1) % tierDef.headlines.length];

  return {
    waveNumber,
    waveTitle,
    waveClarity: clampedWave,
    totalClarity: clampedTotal,
    tier,
    stars: tierDef.stars,
    rating: tierDef.rating,
    rarity: tierDef.rarity,
    headline,
    bonusPinecones: tierDef.bonusPinecones,
    featuredCryptidId,
  };
}
