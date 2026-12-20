import type { ResultReceipt } from '@usr-games/kit';

/**
 * The quiet line under a results card: what the Hall gave for the run. Parts that did not happen
 * are left out, and a run that earned nothing says nothing.
 */
export function receiptLine(
  receipt: ResultReceipt | null | undefined,
  titleOf: (packageId: string) => string,
): string {
  if (!receipt) return '';
  const parts: string[] = [];
  if (receipt.xpGained > 0) parts.push(`+${receipt.xpGained} XP`);
  for (const id of receipt.packagesInstalled) parts.push(`${titleOf(id)} installed`);
  if (receipt.rankChange) parts.push(`Rank: ${receipt.rankChange.from} → ${receipt.rankChange.to}`);
  return parts.join(' · ');
}
