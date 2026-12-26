import { and, desc, eq, gte, inArray, lte, or } from 'drizzle-orm';
import { db } from './index.ts';
import { conditionLogs, equipment, reservations, users } from './schema.ts';

export class ConflictError extends Error {
  conflictingReservation?: {
    id: number;
    projectTitle: string;
    startDate: string;
    endDate: string;
    memberName: string;
  };

  constructor(
    message: string,
    conflictingReservation?: {
      id: number;
      projectTitle: string;
      startDate: string;
      endDate: string;
      memberName: string;
    }
  ) {
    super(message);
    this.name = 'ConflictError';
    this.conflictingReservation = conflictingReservation;
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotFoundError';
  }
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export interface PurchaseLinkRecord {
  retailer: string;
  url: string;
  primeEligible?: boolean;
}

export function isValidHttpUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function buildDefaultPurchaseLinks(name: string, brand: string): PurchaseLinkRecord[] {
  const query = encodeURIComponent(`${brand} ${name}`.trim());
  return [
    {
      retailer: 'Amazon Prime',
      url: `https://www.amazon.com/s?k=${query}&rh=p_85%3A2470955011`,
      primeEligible: true,
    },
    {
      retailer: 'B&H Photo Video',
      url: `https://www.bhphotovideo.com/c/search?q=${query}`,
      primeEligible: false,
    },
    {
      retailer: 'Adorama',
      url: `https://www.adorama.com/l/?searchinfo=${query}`,
      primeEligible: false,
    },
  ];
}

export function sanitizePurchaseLinks(
  rawLinks: unknown,
  fallbackName = '',
  fallbackBrand = ''
): PurchaseLinkRecord[] {
  if (!Array.isArray(rawLinks)) {
    return fallbackName ? buildDefaultPurchaseLinks(fallbackName, fallbackBrand) : [];
  }
  const cleaned: PurchaseLinkRecord[] = [];
  for (const entry of rawLinks) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as { retailer?: unknown; url?: unknown; primeEligible?: unknown };
    const retailer = typeof rec.retailer === 'string' ? rec.retailer.trim() : '';
    const safeUrl = typeof rec.url === 'string' ? isValidHttpUrl(rec.url) : null;
    if (!retailer || !safeUrl) continue;
    cleaned.push({
      retailer: retailer.slice(0, 60),
      url: safeUrl,
      primeEligible: Boolean(rec.primeEligible) || retailer.toLowerCase().includes('prime'),
    });
  }
  if (cleaned.length === 0 && fallbackName) {
    return buildDefaultPurchaseLinks(fallbackName, fallbackBrand);
  }
  return cleaned;
}

function parsePurchaseLinksColumn(
  rawJson: string | null | undefined,
  name: string,
  brand: string
): PurchaseLinkRecord[] {
  if (!rawJson) return buildDefaultPurchaseLinks(name, brand);
  try {
    const parsed = JSON.parse(rawJson);
    return sanitizePurchaseLinks(parsed, name, brand);
  } catch {
    return buildDefaultPurchaseLinks(name, brand);
  }
}

export async function listEquipmentWithBookings() {
  try {
    const items = await db
      .select()
      .from(equipment)
      .orderBy(equipment.id);

    const activeBookings = await db
      .select({
        id: reservations.id,
        equipmentId: reservations.equipmentId,
        userId: reservations.userId,
        projectTitle: reservations.projectTitle,
        shootLocation: reservations.shootLocation,
        startDate: reservations.startDate,
        endDate: reservations.endDate,
        status: reservations.status,
        memberName: users.displayName,
        memberEmail: users.email,
      })
      .from(reservations)
      .innerJoin(users, eq(reservations.userId, users.id))
      .where(inArray(reservations.status, ['confirmed', 'checked_out']))
      .orderBy(reservations.startDate);

    const recentLogs = await db
      .select({
        id: conditionLogs.id,
        equipmentId: conditionLogs.equipmentId,
        eventType: conditionLogs.eventType,
        conditionGrade: conditionLogs.conditionGrade,
        checklistSummary: conditionLogs.checklistSummary,
        notes: conditionLogs.notes,
        issueFlagged: conditionLogs.issueFlagged,
        createdAt: conditionLogs.createdAt,
        loggedByName: users.displayName,
      })
      .from(conditionLogs)
      .innerJoin(users, eq(conditionLogs.loggedByUserId, users.id))
      .orderBy(desc(conditionLogs.createdAt))
      .limit(100);

    const bookingsByEquipment = new Map<number, typeof activeBookings>();
    for (const booking of activeBookings) {
      const list = bookingsByEquipment.get(booking.equipmentId);
      if (list) {
        list.push(booking);
      } else {
        bookingsByEquipment.set(booking.equipmentId, [booking]);
      }
    }

    const logsByEquipment = new Map<number, typeof recentLogs>();
    for (const log of recentLogs) {
      const list = logsByEquipment.get(log.equipmentId);
      if (!list) {
        logsByEquipment.set(log.equipmentId, [log]);
      } else if (list.length < 5) {
        list.push(log);
      }
    }

    const enriched = items.map((item) => {
      const parsedLinks = parsePurchaseLinksColumn(
        item.purchaseLinks,
        item.name,
        item.brand
      );
      const resolvedLink =
        (item.purchaseLink ? isValidHttpUrl(item.purchaseLink) : null) ||
        parsedLinks[0]?.url ||
        '';
      return {
        ...item,
        purchaseLink: resolvedLink,
        purchaseLinks: parsedLinks,
        activeBookings: bookingsByEquipment.get(item.id) || [],
        recentLogs: logsByEquipment.get(item.id) || [],
      };
    });

    // Mix equipment types across categories & photo sub-types for Featured browsing
    const categoryOrder = [
      'Cinema Kit',
      'Stabilizer',
      'Lens',
      'Monitor & Video',
      'Camera Body',
      'Lighting',
      'Grip & Support',
      'Aerial & Drone',
      'Audio',
      'Power & Media',
    ];
    const buckets = new Map<string, typeof enriched>();
    for (const cat of categoryOrder) {
      buckets.set(cat, []);
    }
    for (const entry of enriched) {
      const list = buckets.get(entry.category);
      if (list) {
        list.push(entry);
      } else {
        buckets.set(entry.category, [entry]);
      }
    }

    // Within each category, interleave by imageUrl so sub-types (e.g. anamorphic/zoom/prime, tripod/slider) alternate
    for (const [cat, list] of buckets.entries()) {
      if (list.length <= 2) continue;
      const byImg = new Map<string, typeof enriched>();
      for (const item of list) {
        const group = byImg.get(item.imageUrl);
        if (group) group.push(item);
        else byImg.set(item.imageUrl, [item]);
      }
      if (byImg.size > 1) {
        const subQueues = Array.from(byImg.values());
        const interleaved: typeof enriched = [];
        let remaining = true;
        let idx = 0;
        while (remaining) {
          remaining = false;
          for (const q of subQueues) {
            if (idx < q.length) {
              interleaved.push(q[idx]);
              remaining = true;
            }
          }
          idx += 1;
        }
        buckets.set(cat, interleaved);
      }
    }

    const mixed: typeof enriched = [];
    const orderedBuckets = Array.from(buckets.values());
    let round = 0;
    let hasMore = true;
    while (hasMore) {
      hasMore = false;
      for (const bucket of orderedBuckets) {
        if (round < bucket.length) {
          mixed.push(bucket[round]);
          hasMore = true;
        }
      }
      round += 1;
    }

    return mixed;
  } catch (error) {
    console.error('Failed to list studio equipment:', error);
    throw new Error('Failed to load studio equipment catalog.', { cause: error });
  }
}

export async function getEquipmentDetail(equipmentId: number) {
  try {
    const [item] = await db
      .select()
      .from(equipment)
      .where(eq(equipment.id, equipmentId));

    if (!item) {
      throw new NotFoundError('Equipment item not found.');
    }

    const itemReservations = await db
      .select({
        id: reservations.id,
        equipmentId: reservations.equipmentId,
        userId: reservations.userId,
        projectTitle: reservations.projectTitle,
        shootLocation: reservations.shootLocation,
        startDate: reservations.startDate,
        endDate: reservations.endDate,
        status: reservations.status,
        checkoutNotes: reservations.checkoutNotes,
        checkedOutAt: reservations.checkedOutAt,
        returnedAt: reservations.returnedAt,
        createdAt: reservations.createdAt,
        memberName: users.displayName,
        memberEmail: users.email,
      })
      .from(reservations)
      .innerJoin(users, eq(reservations.userId, users.id))
      .where(eq(reservations.equipmentId, equipmentId))
      .orderBy(desc(reservations.startDate));

    const itemLogs = await db
      .select({
        id: conditionLogs.id,
        equipmentId: conditionLogs.equipmentId,
        reservationId: conditionLogs.reservationId,
        eventType: conditionLogs.eventType,
        conditionGrade: conditionLogs.conditionGrade,
        checklistSummary: conditionLogs.checklistSummary,
        notes: conditionLogs.notes,
        issueFlagged: conditionLogs.issueFlagged,
        createdAt: conditionLogs.createdAt,
        loggedByName: users.displayName,
        loggedByEmail: users.email,
      })
      .from(conditionLogs)
      .innerJoin(users, eq(conditionLogs.loggedByUserId, users.id))
      .where(eq(conditionLogs.equipmentId, equipmentId))
      .orderBy(desc(conditionLogs.createdAt));

    const parsedLinks = parsePurchaseLinksColumn(
      item.purchaseLinks,
      item.name,
      item.brand
    );
    const resolvedLink =
      (item.purchaseLink ? isValidHttpUrl(item.purchaseLink) : null) ||
      parsedLinks[0]?.url ||
      '';

    return {
      ...item,
      purchaseLink: resolvedLink,
      purchaseLinks: parsedLinks,
      reservations: itemReservations,
      conditionLogs: itemLogs,
    };
  } catch (error) {
    if (error instanceof NotFoundError) throw error;
    console.error('Failed to get equipment detail:', error);
    throw new Error('Failed to load equipment details.', { cause: error });
  }
}

export interface CreateEquipmentInput {
  assetTag: string;
  name: string;
  category: string;
  brand: string;
  serialNumber: string;
  description: string;
  kitContents: string;
  imageUrl: string;
  conditionGrade: string;
  replacementValue: number;
  locationBay: string;
  purchaseLink?: string;
  purchaseLinks?: PurchaseLinkRecord[];
}

export async function createEquipmentItem(input: CreateEquipmentInput) {
  try {
    const safePrimaryLink =
      typeof input.purchaseLink === 'string' && input.purchaseLink.trim()
        ? isValidHttpUrl(input.purchaseLink)
        : null;

    let normalizedLinks = sanitizePurchaseLinks(
      input.purchaseLinks,
      input.name,
      input.brand
    );
    if (safePrimaryLink && !normalizedLinks.some((l) => l.url === safePrimaryLink)) {
      normalizedLinks = [
        {
          retailer: safePrimaryLink.includes('amazon.') ? 'Amazon Prime' : 'Purchase Link',
          url: safePrimaryLink,
          primeEligible: safePrimaryLink.includes('amazon.'),
        },
        ...normalizedLinks,
      ];
    }

    const resolvedPrimaryLink = safePrimaryLink || normalizedLinks[0]?.url || '';

    const [created] = await db
      .insert(equipment)
      .values({
        assetTag: input.assetTag.trim().toUpperCase(),
        name: input.name.trim(),
        category: input.category.trim(),
        brand: input.brand.trim(),
        serialNumber: input.serialNumber.trim(),
        description: input.description.trim(),
        kitContents: input.kitContents.trim(),
        imageUrl: input.imageUrl,
        conditionGrade: input.conditionGrade || 'Excellent',
        operationalStatus: 'available',
        replacementValue: Number.isFinite(input.replacementValue)
          ? Math.max(0, Math.round(input.replacementValue))
          : 0,
        locationBay: input.locationBay.trim() || 'Vault A · Shelf 1',
        lastConditionNotes: 'Cataloged and verified ready for studio check-out.',
        purchaseLink: resolvedPrimaryLink,
        purchaseLinks: JSON.stringify(normalizedLinks),
      })
      .returning();

    return {
      ...created,
      purchaseLink: resolvedPrimaryLink,
      purchaseLinks: normalizedLinks,
    };
  } catch (error) {
    console.error('Failed to create equipment item:', error);
    throw new Error('Failed to add equipment to studio inventory.', { cause: error });
  }
}

export async function updateEquipmentPurchaseLinks(
  equipmentId: number,
  rawLinks: unknown,
  rawPurchaseLink?: unknown
) {
  const sanitized = sanitizePurchaseLinks(rawLinks);
  const safePrimary =
    typeof rawPurchaseLink === 'string' && rawPurchaseLink.trim()
      ? isValidHttpUrl(rawPurchaseLink)
      : null;

  if (typeof rawPurchaseLink === 'string' && rawPurchaseLink.trim() && !safePrimary) {
    throw new ValidationError('Purchase Link must be a valid HTTP or HTTPS URL.');
  }

  if (sanitized.length === 0 && !safePrimary) {
    throw new ValidationError('Provide at least one valid HTTP/HTTPS retailer URL.');
  }

  const finalPrimary = safePrimary || sanitized[0]?.url || '';

  try {
    const [updated] = await db
      .update(equipment)
      .set({
        purchaseLink: finalPrimary,
        purchaseLinks: JSON.stringify(sanitized),
        updatedAt: new Date(),
      })
      .where(eq(equipment.id, equipmentId))
      .returning();

    if (!updated) {
      throw new NotFoundError('Equipment item not found.');
    }

    return {
      ...updated,
      purchaseLink: finalPrimary,
      purchaseLinks: sanitized,
    };
  } catch (error) {
    if (error instanceof ValidationError || error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to update purchase links:', error);
    throw new Error('Failed to save retailer links.', { cause: error });
  }
}

export async function updateEquipmentOperationalStatus(
  equipmentId: number,
  operationalStatus: string,
  locationBay?: string
) {
  try {
    const validStatuses = ['available', 'maintenance', 'retired'];
    if (!validStatuses.includes(operationalStatus)) {
      throw new ValidationError('Invalid operational status.');
    }

    const updatePayload: {
      operationalStatus: string;
      updatedAt: Date;
      locationBay?: string;
    } = {
      operationalStatus,
      updatedAt: new Date(),
    };
    if (locationBay && locationBay.trim()) {
      updatePayload.locationBay = locationBay.trim();
    }

    const [updated] = await db
      .update(equipment)
      .set(updatePayload)
      .where(eq(equipment.id, equipmentId))
      .returning();

    if (!updated) {
      throw new NotFoundError('Equipment item not found.');
    }
    return updated;
  } catch (error) {
    if (error instanceof ValidationError || error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to update equipment status:', error);
    throw new Error('Failed to update equipment status.', { cause: error });
  }
}

export interface CreateReservationInput {
  equipmentId: number;
  userId: number;
  projectTitle: string;
  shootLocation: string;
  startDate: string;
  endDate: string;
  checkoutNotes: string;
}

export async function createConflictFreeReservation(input: CreateReservationInput) {
  if (!isValidIsoDate(input.startDate) || !isValidIsoDate(input.endDate)) {
    throw new ValidationError('Dates must be valid YYYY-MM-DD calendar dates.');
  }
  if (input.startDate > input.endDate) {
    throw new ValidationError('Return date must be on or after the pickup date.');
  }
  if (!input.projectTitle.trim()) {
    throw new ValidationError('Project or production title is required.');
  }

  try {
    return await db.transaction(async (tx) => {
      // Lock the equipment row so concurrent reservations serialize cleanly
      const [gear] = await tx
        .select()
        .from(equipment)
        .where(eq(equipment.id, input.equipmentId))
        .for('update');

      if (!gear) {
        throw new NotFoundError('Requested equipment item does not exist.');
      }

      if (gear.operationalStatus !== 'available') {
        throw new ConflictError(
          `${gear.name} is currently marked "${gear.operationalStatus}" and cannot be reserved.`
        );
      }

      const overlapping = await tx
        .select({
          id: reservations.id,
          projectTitle: reservations.projectTitle,
          startDate: reservations.startDate,
          endDate: reservations.endDate,
          memberName: users.displayName,
        })
        .from(reservations)
        .innerJoin(users, eq(reservations.userId, users.id))
        .where(
          and(
            eq(reservations.equipmentId, input.equipmentId),
            inArray(reservations.status, ['confirmed', 'checked_out']),
            lte(reservations.startDate, input.endDate),
            gte(reservations.endDate, input.startDate)
          )
        )
        .limit(1);

      if (overlapping.length > 0) {
        const hit = overlapping[0];
        throw new ConflictError(
          `Date conflict with "${hit.projectTitle}" (${hit.startDate} to ${hit.endDate}, booked by ${hit.memberName}).`,
          hit
        );
      }

      const [created] = await tx
        .insert(reservations)
        .values({
          equipmentId: input.equipmentId,
          userId: input.userId,
          projectTitle: input.projectTitle.trim(),
          shootLocation: input.shootLocation.trim() || 'Stage A',
          startDate: input.startDate,
          endDate: input.endDate,
          status: 'confirmed',
          checkoutNotes: input.checkoutNotes.trim(),
        })
        .returning();

      return created;
    });
  } catch (error) {
    if (
      error instanceof ConflictError ||
      error instanceof ValidationError ||
      error instanceof NotFoundError
    ) {
      throw error;
    }
    console.error('Reservation transaction failed:', error);
    throw new Error('Failed to create reservation. Please try again.', { cause: error });
  }
}

export async function listAllReservations() {
  try {
    return await db
      .select({
        id: reservations.id,
        equipmentId: reservations.equipmentId,
        userId: reservations.userId,
        projectTitle: reservations.projectTitle,
        shootLocation: reservations.shootLocation,
        startDate: reservations.startDate,
        endDate: reservations.endDate,
        status: reservations.status,
        checkoutNotes: reservations.checkoutNotes,
        checkedOutAt: reservations.checkedOutAt,
        returnedAt: reservations.returnedAt,
        createdAt: reservations.createdAt,
        assetTag: equipment.assetTag,
        equipmentName: equipment.name,
        equipmentCategory: equipment.category,
        equipmentImageUrl: equipment.imageUrl,
        equipmentCondition: equipment.conditionGrade,
        equipmentLocationBay: equipment.locationBay,
        memberName: users.displayName,
        memberEmail: users.email,
      })
      .from(reservations)
      .innerJoin(equipment, eq(reservations.equipmentId, equipment.id))
      .innerJoin(users, eq(reservations.userId, users.id))
      .orderBy(desc(reservations.createdAt));
  } catch (error) {
    console.error('Failed to list reservations:', error);
    throw new Error('Failed to load reservations.', { cause: error });
  }
}

export async function checkoutReservationById(
  reservationId: number,
  actorUserId: number,
  checkoutNotes: string
) {
  try {
    return await db.transaction(async (tx) => {
      const [booking] = await tx
        .select()
        .from(reservations)
        .where(eq(reservations.id, reservationId))
        .for('update');

      if (!booking) {
        throw new NotFoundError('Reservation not found.');
      }
      if (booking.status !== 'confirmed') {
        throw new ValidationError(
          `Only confirmed reservations can be checked out (current status: ${booking.status}).`
        );
      }

      const [gear] = await tx
        .select()
        .from(equipment)
        .where(eq(equipment.id, booking.equipmentId));

      const [updated] = await tx
        .update(reservations)
        .set({
          status: 'checked_out',
          checkedOutAt: new Date(),
          checkoutNotes: checkoutNotes.trim() || booking.checkoutNotes,
        })
        .where(eq(reservations.id, reservationId))
        .returning();

      await tx.insert(conditionLogs).values({
        equipmentId: booking.equipmentId,
        reservationId: booking.id,
        loggedByUserId: actorUserId,
        eventType: 'check_out',
        conditionGrade: gear?.conditionGrade || 'Excellent',
        checklistSummary: 'Kit verified at release',
        notes: checkoutNotes.trim() || 'Equipment handed off for shoot.',
        issueFlagged: false,
      });

      return updated;
    });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ValidationError) {
      throw error;
    }
    console.error('Checkout transaction failed:', error);
    throw new Error('Failed to mark reservation as checked out.', { cause: error });
  }
}

export interface CheckinPayload {
  conditionGrade: string;
  checklistSummary: string;
  notes: string;
  issueFlagged: boolean;
  flagForMaintenance: boolean;
}

export async function checkinReservationById(
  reservationId: number,
  actorUserId: number,
  payload: CheckinPayload
) {
  const validGrades = ['Excellent', 'Good', 'Fair', 'Needs Service'];
  if (!validGrades.includes(payload.conditionGrade)) {
    throw new ValidationError('Invalid condition grade.');
  }
  if (!payload.notes.trim()) {
    throw new ValidationError('Check-in condition notes are required.');
  }

  try {
    return await db.transaction(async (tx) => {
      const [booking] = await tx
        .select()
        .from(reservations)
        .where(eq(reservations.id, reservationId))
        .for('update');

      if (!booking) {
        throw new NotFoundError('Reservation not found.');
      }
      if (booking.status !== 'checked_out' && booking.status !== 'confirmed') {
        throw new ValidationError(
          `Reservation cannot be checked in from status "${booking.status}".`
        );
      }

      const [updatedReservation] = await tx
        .update(reservations)
        .set({
          status: 'returned',
          returnedAt: new Date(),
        })
        .where(eq(reservations.id, reservationId))
        .returning();

      const [createdLog] = await tx
        .insert(conditionLogs)
        .values({
          equipmentId: booking.equipmentId,
          reservationId: booking.id,
          loggedByUserId: actorUserId,
          eventType: 'check_in',
          conditionGrade: payload.conditionGrade,
          checklistSummary: payload.checklistSummary.trim(),
          notes: payload.notes.trim(),
          issueFlagged: Boolean(payload.issueFlagged),
        })
        .returning();

      const nextStatus =
        payload.flagForMaintenance || payload.conditionGrade === 'Needs Service'
          ? 'maintenance'
          : 'available';

      await tx
        .update(equipment)
        .set({
          conditionGrade: payload.conditionGrade,
          lastConditionNotes: payload.notes.trim(),
          operationalStatus: nextStatus,
          updatedAt: new Date(),
        })
        .where(eq(equipment.id, booking.equipmentId));

      return { reservation: updatedReservation, conditionLog: createdLog };
    });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ValidationError) {
      throw error;
    }
    console.error('Check-in transaction failed:', error);
    throw new Error('Failed to log check-in condition notes.', { cause: error });
  }
}

export async function cancelReservationById(
  reservationId: number,
  actorUserId: number,
  actorRole: string
) {
  try {
    return await db.transaction(async (tx) => {
      const [booking] = await tx
        .select()
        .from(reservations)
        .where(eq(reservations.id, reservationId))
        .for('update');

      if (!booking) {
        throw new NotFoundError('Reservation not found.');
      }
      if (booking.userId !== actorUserId && actorRole !== 'admin') {
        throw new ValidationError('Only the booking owner or a studio admin can cancel this booking.');
      }
      if (booking.status !== 'confirmed') {
        throw new ValidationError(
          `Only upcoming confirmed bookings can be cancelled (current status: ${booking.status}).`
        );
      }

      const [updated] = await tx
        .update(reservations)
        .set({ status: 'cancelled' })
        .where(eq(reservations.id, reservationId))
        .returning();

      return updated;
    });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ValidationError) {
      throw error;
    }
    console.error('Cancel reservation failed:', error);
    throw new Error('Failed to cancel reservation.', { cause: error });
  }
}

export async function logStandaloneInspection(
  equipmentId: number,
  actorUserId: number,
  payload: {
    eventType: 'inspection' | 'service';
    conditionGrade: string;
    checklistSummary: string;
    notes: string;
    issueFlagged: boolean;
    operationalStatus: string;
  }
) {
  if (!payload.notes.trim()) {
    throw new ValidationError('Inspection notes are required.');
  }
  try {
    return await db.transaction(async (tx) => {
      const [gear] = await tx
        .select()
        .from(equipment)
        .where(eq(equipment.id, equipmentId))
        .for('update');

      if (!gear) {
        throw new NotFoundError('Equipment item not found.');
      }

      const [createdLog] = await tx
        .insert(conditionLogs)
        .values({
          equipmentId,
          loggedByUserId: actorUserId,
          eventType: payload.eventType,
          conditionGrade: payload.conditionGrade,
          checklistSummary: payload.checklistSummary.trim(),
          notes: payload.notes.trim(),
          issueFlagged: Boolean(payload.issueFlagged),
        })
        .returning();

      await tx
        .update(equipment)
        .set({
          conditionGrade: payload.conditionGrade,
          lastConditionNotes: payload.notes.trim(),
          operationalStatus: payload.operationalStatus || gear.operationalStatus,
          updatedAt: new Date(),
        })
        .where(eq(equipment.id, equipmentId));

      return createdLog;
    });
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ValidationError) {
      throw error;
    }
    console.error('Failed to log inspection:', error);
    throw new Error('Failed to log equipment condition note.', { cause: error });
  }
}

export async function listAllConditionLogs() {
  try {
    return await db
      .select({
        id: conditionLogs.id,
        equipmentId: conditionLogs.equipmentId,
        reservationId: conditionLogs.reservationId,
        eventType: conditionLogs.eventType,
        conditionGrade: conditionLogs.conditionGrade,
        checklistSummary: conditionLogs.checklistSummary,
        notes: conditionLogs.notes,
        issueFlagged: conditionLogs.issueFlagged,
        createdAt: conditionLogs.createdAt,
        assetTag: equipment.assetTag,
        equipmentName: equipment.name,
        equipmentCategory: equipment.category,
        loggedByName: users.displayName,
        loggedByEmail: users.email,
      })
      .from(conditionLogs)
      .innerJoin(equipment, eq(conditionLogs.equipmentId, equipment.id))
      .innerJoin(users, eq(conditionLogs.loggedByUserId, users.id))
      .orderBy(desc(conditionLogs.createdAt))
      .limit(100);
  } catch (error) {
    console.error('Failed to list condition logs:', error);
    throw new Error('Failed to load condition log ledger.', { cause: error });
  }
}

export interface QuarterlyServiceAlert {
  equipmentId: number;
  assetTag: string;
  equipmentName: string;
  equipmentCategory: string;
  operationalStatus: string;
  quarter: string;
  quarterKey: string;
  incidentCount: number;
  needsServiceCount: number;
  flaggedCount: number;
  latestIncidentAt: string;
  latestNotes: string;
}

export async function listQuarterlyServiceAlerts(
  equipmentIdFilter?: number
): Promise<QuarterlyServiceAlert[]> {
  try {
    const incidentCondition = or(
      eq(conditionLogs.issueFlagged, true),
      eq(conditionLogs.conditionGrade, 'Needs Service')
    );
    const whereClause =
      typeof equipmentIdFilter === 'number'
        ? and(eq(conditionLogs.equipmentId, equipmentIdFilter), incidentCondition)
        : incidentCondition;

    const rows = await db
      .select({
        equipmentId: conditionLogs.equipmentId,
        conditionGrade: conditionLogs.conditionGrade,
        issueFlagged: conditionLogs.issueFlagged,
        notes: conditionLogs.notes,
        createdAt: conditionLogs.createdAt,
        assetTag: equipment.assetTag,
        equipmentName: equipment.name,
        equipmentCategory: equipment.category,
        operationalStatus: equipment.operationalStatus,
      })
      .from(conditionLogs)
      .innerJoin(equipment, eq(conditionLogs.equipmentId, equipment.id))
      .where(whereClause)
      .orderBy(desc(conditionLogs.createdAt));

    const groups = new Map<string, QuarterlyServiceAlert>();

    for (const row of rows) {
      const created = new Date(row.createdAt);
      const year = created.getUTCFullYear();
      const q = Math.floor(created.getUTCMonth() / 3) + 1;
      const quarterKey = `${year}-Q${q}`;
      const quarter = `${year} Q${q}`;
      const mapKey = `${row.equipmentId}:${quarterKey}`;

      const existing = groups.get(mapKey);
      const isNeedsService = row.conditionGrade === 'Needs Service' ? 1 : 0;
      const isFlagged = row.issueFlagged ? 1 : 0;

      if (!existing) {
        groups.set(mapKey, {
          equipmentId: row.equipmentId,
          assetTag: row.assetTag,
          equipmentName: row.equipmentName,
          equipmentCategory: row.equipmentCategory,
          operationalStatus: row.operationalStatus,
          quarter,
          quarterKey,
          incidentCount: 1,
          needsServiceCount: isNeedsService,
          flaggedCount: isFlagged,
          latestIncidentAt: created.toISOString(),
          latestNotes: row.notes,
        });
      } else {
        existing.incidentCount += 1;
        existing.needsServiceCount += isNeedsService;
        existing.flaggedCount += isFlagged;
      }
    }

    return Array.from(groups.values())
      .filter((entry) => entry.incidentCount >= 3)
      .sort((a, b) => {
        if (a.quarterKey !== b.quarterKey) {
          return b.quarterKey.localeCompare(a.quarterKey);
        }
        return b.incidentCount - a.incidentCount;
      });
  } catch (error) {
    console.error('Failed to compute quarterly service alerts:', error);
    throw new Error('Failed to evaluate quarterly service alerts.', { cause: error });
  }
}

