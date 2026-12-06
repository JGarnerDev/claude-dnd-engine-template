// The trail: the last few DM pages walked, newest last, shown under the top bar.
// Going to a page already on it cuts the trail back to that page (as the browser's
// Back does), so the trail reads as the way back, never a loop.

export interface Crumb {
  to: string; // the page's path
  label: string;
}

export const TRAIL_MAX = 6;

export function stepTrail(trail: readonly Crumb[], crumb: Crumb): readonly Crumb[] {
  const last = trail[trail.length - 1];
  if (last?.to === crumb.to && last.label === crumb.label) return trail;
  const at = trail.findIndex((c) => c.to === crumb.to);
  if (at >= 0) return [...trail.slice(0, at), crumb];
  return [...trail, crumb].slice(-TRAIL_MAX);
}

// The crumbs of one campaign: its home, /<campaign>, and the pages under it.
export function campaignTrail(trail: readonly Crumb[], campaignId: string): readonly Crumb[] {
  const home = `/${campaignId}`;
  return trail.filter((c) => c.to === home || c.to.startsWith(`${home}/`));
}
