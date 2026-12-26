import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  cancelReservationById,
  checkinReservationById,
  checkoutReservationById,
  ConflictError,
  createConflictFreeReservation,
  createEquipmentItem,
  getEquipmentDetail,
  listAllConditionLogs,
  listAllReservations,
  listEquipmentWithBookings,
  listQuarterlyServiceAlerts,
  logStandaloneInspection,
  NotFoundError,
  updateEquipmentOperationalStatus,
  updateEquipmentPurchaseLinks,
  ValidationError,
} from './src/db/gear.ts';
import {
  confirmAffiliateConversionById,
  listAffiliateConversions,
  listAffiliatePrograms,
  recordAffiliateOutboundClick,
  updateAffiliateProgramById,
} from './src/db/affiliates.ts';
import {
  getBusinessAccountForUser,
  updateBusinessAccountForUser,
} from './src/db/business.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

// Authenticated current user profile
app.get('/api/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.dbUser });
});

// Equipment catalog & schedule
app.get('/api/equipment', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const items = await listEquipmentWithBookings();
    res.json({ equipment: items });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch equipment.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/equipment/:id', requireAuth, async (req: AuthRequest, res) => {
  const equipmentId = Number(req.params.id);
  if (!Number.isInteger(equipmentId) || equipmentId <= 0) {
    return res.status(400).json({ error: 'Invalid equipment ID.' });
  }
  try {
    const detail = await getEquipmentDetail(equipmentId);
    res.json({ equipment: detail });
  } catch (error: unknown) {
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to fetch equipment details.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/equipment', requireAuth, async (req: AuthRequest, res) => {
  const {
    assetTag,
    name,
    category,
    brand,
    serialNumber,
    description,
    kitContents,
    imageUrl,
    conditionGrade,
    replacementValue,
    locationBay,
    purchaseLink,
    purchaseLinks,
  } = req.body ?? {};

  if (!assetTag || !name || !category || !brand || !serialNumber) {
    return res.status(400).json({
      error: 'Asset tag, name, category, brand, and serial number are required.',
    });
  }

  const allowedImages = new Set([
    '/src/assets/images/gear_cinema_camera_1795715870506.jpg',
    '/src/assets/images/gear_mirrorless_kit_1795715870829.jpg',
    '/src/assets/images/gear_prime_lens_set_1795715872483.jpg',
    '/src/assets/images/gear_studio_lighting_1795715871460.jpg',
    '/src/assets/images/gear_field_audio_1795715873327.jpg',
    '/src/assets/images/product_gimbal_stabilizer_1796555231313.jpg',
    '/src/assets/images/product_cinema_monitor_1796555232355.jpg',
    '/src/assets/images/product_tripod_fluidhead_1796555231661.jpg',
    '/src/assets/images/product_cinema_drone_1796555232029.jpg',
    '/src/assets/images/product_anamorphic_lens_1796555233684.jpg',
    '/src/assets/images/product_led_tubes_1796555232881.jpg',
    '/src/assets/images/product_wireless_lavalier_1796555233617.jpg',
    '/src/assets/images/product_power_media_1796555233453.jpg',
    '/src/assets/images/product_dolly_slider_1796555234496.jpg',
    '/src/assets/images/product_telephoto_zoom_1796555236619.jpg',
  ]);
  const categoryDefaultImage: Record<string, string> = {
    'Cinema Kit': '/src/assets/images/gear_cinema_camera_1795715870506.jpg',
    'Camera Body': '/src/assets/images/gear_mirrorless_kit_1795715870829.jpg',
    Lens: '/src/assets/images/gear_prime_lens_set_1795715872483.jpg',
    Lighting: '/src/assets/images/gear_studio_lighting_1795715871460.jpg',
    Audio: '/src/assets/images/gear_field_audio_1795715873327.jpg',
    Stabilizer: '/src/assets/images/product_gimbal_stabilizer_1796555231313.jpg',
    'Monitor & Video': '/src/assets/images/product_cinema_monitor_1796555232355.jpg',
    'Grip & Support': '/src/assets/images/product_tripod_fluidhead_1796555231661.jpg',
    'Aerial & Drone': '/src/assets/images/product_cinema_drone_1796555232029.jpg',
    'Power & Media': '/src/assets/images/product_power_media_1796555233453.jpg',
  };
  const safeImageUrl =
    typeof imageUrl === 'string' && allowedImages.has(imageUrl)
      ? imageUrl
      : categoryDefaultImage[String(category)] ||
        '/src/assets/images/gear_cinema_camera_1795715870506.jpg';

  try {
    const created = await createEquipmentItem({
      assetTag: String(assetTag),
      name: String(name),
      category: String(category),
      brand: String(brand),
      serialNumber: String(serialNumber),
      description: String(description || ''),
      kitContents: String(kitContents || ''),
      imageUrl: safeImageUrl,
      conditionGrade: String(conditionGrade || 'Excellent'),
      replacementValue: Number(replacementValue || 0),
      locationBay: String(locationBay || 'Vault A · Shelf 1'),
      purchaseLink: typeof purchaseLink === 'string' ? purchaseLink : undefined,
      purchaseLinks: Array.isArray(purchaseLinks) ? purchaseLinks : undefined,
    });
    res.status(201).json({ equipment: created });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create equipment.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/equipment/:id/purchase-links', requireAuth, async (req: AuthRequest, res) => {
  const equipmentId = Number(req.params.id);
  if (!Number.isInteger(equipmentId) || equipmentId <= 0) {
    return res.status(400).json({ error: 'Invalid equipment ID.' });
  }
  const { purchaseLink, purchaseLinks } = req.body ?? {};
  try {
    const updated = await updateEquipmentPurchaseLinks(
      equipmentId,
      purchaseLinks,
      purchaseLink
    );
    res.json({ equipment: updated });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to update purchase links.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/equipment/:id/status', requireAuth, async (req: AuthRequest, res) => {
  const equipmentId = Number(req.params.id);
  if (!Number.isInteger(equipmentId) || equipmentId <= 0) {
    return res.status(400).json({ error: 'Invalid equipment ID.' });
  }
  const { operationalStatus, locationBay } = req.body ?? {};
  try {
    const updated = await updateEquipmentOperationalStatus(
      equipmentId,
      String(operationalStatus || ''),
      typeof locationBay === 'string' ? locationBay : undefined
    );
    res.json({ equipment: updated });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to update equipment status.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/equipment/:id/inspections', requireAuth, async (req: AuthRequest, res) => {
  const equipmentId = Number(req.params.id);
  if (!Number.isInteger(equipmentId) || equipmentId <= 0) {
    return res.status(400).json({ error: 'Invalid equipment ID.' });
  }
  if (!req.dbUser) {
    return res.status(401).json({ error: 'User profile not synchronized.' });
  }
  const {
    eventType,
    conditionGrade,
    checklistSummary,
    notes,
    issueFlagged,
    operationalStatus,
  } = req.body ?? {};

  try {
    const log = await logStandaloneInspection(equipmentId, req.dbUser.id, {
      eventType: eventType === 'service' ? 'service' : 'inspection',
      conditionGrade: String(conditionGrade || 'Excellent'),
      checklistSummary: String(checklistSummary || ''),
      notes: String(notes || ''),
      issueFlagged: Boolean(issueFlagged),
      operationalStatus: String(operationalStatus || ''),
    });
    const alerts = await listQuarterlyServiceAlerts(equipmentId);
    res.status(201).json({ conditionLog: log, serviceAlert: alerts[0] ?? null });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to record inspection.';
    res.status(500).json({ error: message });
  }
});

// Reservations & Conflict-Free Booking
app.get('/api/reservations', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const items = await listAllReservations();
    res.json({ reservations: items });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load reservations.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/reservations', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'User profile not synchronized.' });
  }
  const { equipmentId, projectTitle, shootLocation, startDate, endDate, checkoutNotes } =
    req.body ?? {};

  const parsedEquipmentId = Number(equipmentId);
  if (!Number.isInteger(parsedEquipmentId) || parsedEquipmentId <= 0) {
    return res.status(400).json({ error: 'Valid equipment selection is required.' });
  }

  try {
    const created = await createConflictFreeReservation({
      equipmentId: parsedEquipmentId,
      userId: req.dbUser.id,
      projectTitle: String(projectTitle || ''),
      shootLocation: String(shootLocation || 'Stage A'),
      startDate: String(startDate || ''),
      endDate: String(endDate || ''),
      checkoutNotes: String(checkoutNotes || ''),
    });
    res.status(201).json({ reservation: created });
  } catch (error: unknown) {
    if (error instanceof ConflictError) {
      return res.status(409).json({
        error: error.message,
        conflict: error.conflictingReservation || null,
      });
    }
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to reserve equipment.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/reservations/:id/checkout', requireAuth, async (req: AuthRequest, res) => {
  const reservationId = Number(req.params.id);
  if (!Number.isInteger(reservationId) || reservationId <= 0) {
    return res.status(400).json({ error: 'Invalid reservation ID.' });
  }
  if (!req.dbUser) {
    return res.status(401).json({ error: 'User profile not synchronized.' });
  }
  const { checkoutNotes } = req.body ?? {};
  try {
    const updated = await checkoutReservationById(
      reservationId,
      req.dbUser.id,
      String(checkoutNotes || '')
    );
    res.json({ reservation: updated });
  } catch (error: unknown) {
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to check out equipment.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/reservations/:id/checkin', requireAuth, async (req: AuthRequest, res) => {
  const reservationId = Number(req.params.id);
  if (!Number.isInteger(reservationId) || reservationId <= 0) {
    return res.status(400).json({ error: 'Invalid reservation ID.' });
  }
  if (!req.dbUser) {
    return res.status(401).json({ error: 'User profile not synchronized.' });
  }
  const {
    conditionGrade,
    checklistSummary,
    notes,
    issueFlagged,
    flagForMaintenance,
  } = req.body ?? {};

  try {
    const result = await checkinReservationById(reservationId, req.dbUser.id, {
      conditionGrade: String(conditionGrade || 'Excellent'),
      checklistSummary: String(checklistSummary || ''),
      notes: String(notes || ''),
      issueFlagged: Boolean(issueFlagged),
      flagForMaintenance: Boolean(flagForMaintenance),
    });
    const alerts = await listQuarterlyServiceAlerts(result.reservation.equipmentId);
    res.json({ ...result, serviceAlert: alerts[0] ?? null });
  } catch (error: unknown) {
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to log check-in.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/reservations/:id/cancel', requireAuth, async (req: AuthRequest, res) => {
  const reservationId = Number(req.params.id);
  if (!Number.isInteger(reservationId) || reservationId <= 0) {
    return res.status(400).json({ error: 'Invalid reservation ID.' });
  }
  if (!req.dbUser) {
    return res.status(401).json({ error: 'User profile not synchronized.' });
  }
  try {
    const updated = await cancelReservationById(
      reservationId,
      req.dbUser.id,
      req.dbUser.role
    );
    res.json({ reservation: updated });
  } catch (error: unknown) {
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to cancel reservation.';
    res.status(500).json({ error: message });
  }
});

// Condition Logs ledger & Automated Quarterly Service Alerts
app.get('/api/condition-logs', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const [logs, serviceAlerts] = await Promise.all([
      listAllConditionLogs(),
      listQuarterlyServiceAlerts(),
    ]);
    res.json({ conditionLogs: logs, serviceAlerts });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load condition logs.';
    res.status(500).json({ error: message });
  }
});

// Affiliate Programs & Commission Confirmation Ledger
app.get('/api/affiliates/programs', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const programs = await listAffiliatePrograms();
    res.json({ programs });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load affiliate programs.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/affiliates/programs/:id', requireAuth, async (req: AuthRequest, res) => {
  if (req.dbUser?.role !== 'admin') {
    return res.status(403).json({ error: 'Only studio admins can update affiliate settings.' });
  }
  const programId = Number(req.params.id);
  if (!Number.isInteger(programId) || programId <= 0) {
    return res.status(400).json({ error: 'Invalid affiliate program ID.' });
  }
  const { affiliateTag, paramName, commissionRateBps, enrollmentStatus, notes } = req.body ?? {};
  try {
    const updated = await updateAffiliateProgramById(programId, {
      affiliateTag: String(affiliateTag || ''),
      paramName: String(paramName || ''),
      commissionRateBps: Number(commissionRateBps ?? 0),
      enrollmentStatus: String(enrollmentStatus || 'pending_signup'),
      notes: String(notes || ''),
    });
    res.json({ program: updated });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to update affiliate program.';
    res.status(500).json({ error: message });
  }
});

app.get('/api/affiliates/conversions', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const conversions = await listAffiliateConversions();
    res.json({ conversions });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to load affiliate conversions.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/affiliates/clicks', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'User profile not synchronized.' });
  }
  const { equipmentId, retailerName, targetUrl } = req.body ?? {};
  const parsedEquipmentId = Number(equipmentId);
  if (!Number.isInteger(parsedEquipmentId) || parsedEquipmentId <= 0) {
    return res.status(400).json({ error: 'Valid equipment ID is required.' });
  }
  try {
    const result = await recordAffiliateOutboundClick({
      equipmentId: parsedEquipmentId,
      userId: req.dbUser.id,
      retailerName: String(retailerName || ''),
      rawUrl: String(targetUrl || ''),
    });
    res.status(201).json(result);
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to record outbound click.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/affiliates/conversions/:id', requireAuth, async (req: AuthRequest, res) => {
  if (req.dbUser?.role !== 'admin') {
    return res
      .status(403)
      .json({ error: 'Only studio admins can confirm affiliate commissions.' });
  }
  const conversionId = Number(req.params.id);
  if (!Number.isInteger(conversionId) || conversionId <= 0) {
    return res.status(400).json({ error: 'Invalid conversion ID.' });
  }
  const { status, confirmedSaleAmountUsd, commissionRateBps, externalOrderRef } = req.body ?? {};
  try {
    const updated = await confirmAffiliateConversionById(conversionId, {
      status: String(status || 'clicked'),
      confirmedSaleAmountUsd: Number(confirmedSaleAmountUsd ?? 0),
      commissionRateBps: Number(commissionRateBps ?? 0),
      externalOrderRef: String(externalOrderRef || ''),
    });
    res.json({ conversion: updated });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    if (error instanceof NotFoundError) {
      return res.status(404).json({ error: error.message });
    }
    const message =
      error instanceof Error ? error.message : 'Failed to update conversion status.';
    res.status(500).json({ error: message });
  }
});

// Business & Payout Account Integration
app.get('/api/business-account', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'User profile not synchronized.' });
  }
  try {
    const account = await getBusinessAccountForUser(req.dbUser.id);
    res.json({ businessAccount: account });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to fetch business account.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/business-account', requireAuth, async (req: AuthRequest, res) => {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'User profile not synchronized.' });
  }
  const {
    businessName,
    legalEntityType,
    taxIdEin,
    payoutProvider,
    businessEmail,
    accountIdOrEmail,
    bankRoutingSuffix,
    currency,
    status,
  } = req.body ?? {};

  try {
    const updated = await updateBusinessAccountForUser(req.dbUser.id, {
      businessName: String(businessName || ''),
      legalEntityType: String(legalEntityType || ''),
      taxIdEin: String(taxIdEin || ''),
      payoutProvider: String(payoutProvider || ''),
      businessEmail: String(businessEmail || ''),
      accountIdOrEmail: String(accountIdOrEmail || ''),
      bankRoutingSuffix: String(bankRoutingSuffix || ''),
      currency: String(currency || 'USD'),
      status: String(status || 'verified_active'),
    });
    res.json({ businessAccount: updated });
  } catch (error: unknown) {
    if (error instanceof ValidationError) {
      return res.status(400).json({ error: error.message });
    }
    const message = error instanceof Error ? error.message : 'Failed to update business account.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FrameLocker server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
