import crypto from 'crypto';
import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { affiliateConversions, affiliatePrograms, equipment, users } from './schema.ts';
import { isValidHttpUrl, NotFoundError, ValidationError } from './gear.ts';

export function detectRetailerKey(urlOrRetailer: string): string {
  const lower = urlOrRetailer.toLowerCase();
  if (lower.includes('amazon')) return 'amazon';
  if (lower.includes('bhphotovideo') || lower.includes('b&h')) return 'bhphoto';
  if (lower.includes('adorama')) return 'adorama';
  return 'manufacturer';
}

export function appendAffiliateTagToUrl(
  rawUrl: string,
  paramName: string,
  affiliateTag: string
): string | null {
  const safe = isValidHttpUrl(rawUrl);
  if (!safe) return null;
  const cleanTag = affiliateTag.trim();
  const cleanParam = paramName.trim();
  if (!cleanTag || !cleanParam) return safe;

  try {
    const parsed = new URL(safe);
    parsed.searchParams.set(cleanParam, cleanTag);
    return parsed.toString();
  } catch {
    return safe;
  }
}

export async function listAffiliatePrograms() {
  try {
    return await db
      .select()
      .from(affiliatePrograms)
      .orderBy(affiliatePrograms.id);
  } catch (error) {
    console.error('Failed to list affiliate programs:', error);
    throw new Error('Failed to load affiliate programs.', { cause: error });
  }
}

export async function updateAffiliateProgramById(
  programId: number,
  input: {
    affiliateTag: string;
    paramName: string;
    commissionRateBps: number;
    enrollmentStatus: string;
    notes: string;
  }
) {
  const validStatuses = ['pending_signup', 'active', 'paused'];
  if (!validStatuses.includes(input.enrollmentStatus)) {
    throw new ValidationError('Invalid enrollment status.');
  }
  const cleanParam = input.paramName.trim();
  if (!cleanParam || !/^[a-zA-Z0-9_-]{1,32}$/.test(cleanParam)) {
    throw new ValidationError('Tracking parameter must be alphanumeric (e.g. tag, KBID, utm_source).');
  }
  const rateBps = Math.max(0, Math.min(5000, Math.round(input.commissionRateBps)));
  const cleanTag = input.affiliateTag.trim();

  if (input.enrollmentStatus === 'active' && !cleanTag) {
    throw new ValidationError('Enter your affiliate tag or ID before activating this program.');
  }

  try {
    const [updated] = await db
      .update(affiliatePrograms)
      .set({
        affiliateTag: cleanTag,
        paramName: cleanParam,
        commissionRateBps: rateBps,
        enrollmentStatus: input.enrollmentStatus,
        notes: input.notes.trim(),
        updatedAt: new Date(),
      })
      .where(eq(affiliatePrograms.id, programId))
      .returning();

    if (!updated) {
      throw new NotFoundError('Affiliate program not found.');
    }
    return updated;
  } catch (error) {
    if (error instanceof ValidationError || error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to update affiliate program:', error);
    throw new Error('Failed to update affiliate program.', { cause: error });
  }
}

export async function recordAffiliateOutboundClick(input: {
  equipmentId: number;
  userId: number;
  retailerName: string;
  rawUrl: string;
}) {
  const safeRawUrl = isValidHttpUrl(input.rawUrl);
  if (!safeRawUrl) {
    throw new ValidationError('Outbound retailer URL must use HTTP or HTTPS.');
  }

  try {
    const [gear] = await db
      .select()
      .from(equipment)
      .where(eq(equipment.id, input.equipmentId));

    if (!gear) {
      throw new NotFoundError('Equipment item not found.');
    }

    const retailerKey = detectRetailerKey(`${input.retailerName} ${safeRawUrl}`);
    const [program] = await db
      .select()
      .from(affiliatePrograms)
      .where(eq(affiliatePrograms.retailerKey, retailerKey));

    const activeTag =
      program && program.enrollmentStatus === 'active' && program.affiliateTag
        ? program.affiliateTag
        : '';

    const taggedUrl =
      program && activeTag
        ? appendAffiliateTagToUrl(safeRawUrl, program.paramName, activeTag) || safeRawUrl
        : safeRawUrl;

    const clickRef = `AFF-${new Date().getFullYear()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const [created] = await db
      .insert(affiliateConversions)
      .values({
        clickRef,
        equipmentId: gear.id,
        userId: input.userId,
        retailerName: input.retailerName.trim() || program?.retailerName || 'Retailer',
        retailerKey,
        affiliateTagUsed: activeTag,
        targetUrl: taggedUrl,
        productPriceUsd: gear.replacementValue,
        commissionRateBps: program?.commissionRateBps ?? 300,
        status: 'clicked',
      })
      .returning();

    return { conversion: created, taggedUrl };
  } catch (error) {
    if (error instanceof ValidationError || error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to record affiliate click:', error);
    throw new Error('Failed to log affiliate link click.', { cause: error });
  }
}

export async function listAffiliateConversions() {
  try {
    return await db
      .select({
        id: affiliateConversions.id,
        clickRef: affiliateConversions.clickRef,
        equipmentId: affiliateConversions.equipmentId,
        userId: affiliateConversions.userId,
        retailerName: affiliateConversions.retailerName,
        retailerKey: affiliateConversions.retailerKey,
        affiliateTagUsed: affiliateConversions.affiliateTagUsed,
        targetUrl: affiliateConversions.targetUrl,
        productPriceUsd: affiliateConversions.productPriceUsd,
        commissionRateBps: affiliateConversions.commissionRateBps,
        confirmedSaleAmountUsd: affiliateConversions.confirmedSaleAmountUsd,
        confirmedCommissionCents: affiliateConversions.confirmedCommissionCents,
        externalOrderRef: affiliateConversions.externalOrderRef,
        status: affiliateConversions.status,
        confirmedAt: affiliateConversions.confirmedAt,
        createdAt: affiliateConversions.createdAt,
        assetTag: equipment.assetTag,
        equipmentName: equipment.name,
        memberName: users.displayName,
      })
      .from(affiliateConversions)
      .innerJoin(equipment, eq(affiliateConversions.equipmentId, equipment.id))
      .leftJoin(users, eq(affiliateConversions.userId, users.id))
      .orderBy(desc(affiliateConversions.createdAt))
      .limit(120);
  } catch (error) {
    console.error('Failed to list affiliate conversions:', error);
    throw new Error('Failed to load affiliate conversion ledger.', { cause: error });
  }
}

export async function confirmAffiliateConversionById(
  conversionId: number,
  input: {
    status: string;
    confirmedSaleAmountUsd: number;
    commissionRateBps: number;
    externalOrderRef: string;
  }
) {
  const validStatuses = ['clicked', 'confirmed_sale', 'paid_out', 'voided'];
  if (!validStatuses.includes(input.status)) {
    throw new ValidationError('Invalid conversion status.');
  }

  const rateBps = Math.max(0, Math.min(5000, Math.round(input.commissionRateBps)));
  const saleAmountUsd = Math.max(0, Math.round(input.confirmedSaleAmountUsd));
  const isConfirmed = input.status === 'confirmed_sale' || input.status === 'paid_out';
  const commissionCents = isConfirmed
    ? Math.round((saleAmountUsd * 100 * rateBps) / 10000)
    : 0;

  try {
    const [updated] = await db
      .update(affiliateConversions)
      .set({
        status: input.status,
        commissionRateBps: rateBps,
        confirmedSaleAmountUsd: isConfirmed ? saleAmountUsd : null,
        confirmedCommissionCents: isConfirmed ? commissionCents : null,
        externalOrderRef: input.externalOrderRef.trim(),
        confirmedAt: isConfirmed ? new Date() : null,
      })
      .where(eq(affiliateConversions.id, conversionId))
      .returning();

    if (!updated) {
      throw new NotFoundError('Affiliate click record not found.');
    }
    return updated;
  } catch (error) {
    if (error instanceof ValidationError || error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to confirm affiliate conversion:', error);
    throw new Error('Failed to update conversion confirmation.', { cause: error });
  }
}
