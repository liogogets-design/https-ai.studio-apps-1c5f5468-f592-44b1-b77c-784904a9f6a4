import type { AffiliateProgram } from '../types.ts';

export function getSafeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function detectRetailerKeyFromUrl(rawUrl: string, retailerLabel = ''): string {
  const combined = `${retailerLabel} ${rawUrl}`.toLowerCase();
  if (combined.includes('amazon')) return 'amazon';
  if (combined.includes('bhphotovideo') || combined.includes('b&h')) return 'bhphoto';
  if (combined.includes('adorama')) return 'adorama';
  return 'manufacturer';
}

export function getAffiliateTaggedUrl(
  rawUrl: string,
  retailerLabel: string,
  programs: AffiliateProgram[]
): string | null {
  const safe = getSafeExternalUrl(rawUrl);
  if (!safe) return null;
  const key = detectRetailerKeyFromUrl(safe, retailerLabel);
  const program = programs.find((p) => p.retailerKey === key);
  if (!program || program.enrollmentStatus !== 'active' || !program.affiliateTag.trim()) {
    return safe;
  }
  try {
    const parsed = new URL(safe);
    parsed.searchParams.set(program.paramName, program.affiliateTag.trim());
    return parsed.toString();
  } catch {
    return safe;
  }
}
