export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  department: string;
  createdAt: string;
}

export interface ActiveBookingSummary {
  id: number;
  equipmentId: number;
  userId: number;
  projectTitle: string;
  shootLocation: string;
  startDate: string;
  endDate: string;
  status: string;
  memberName: string;
  memberEmail: string;
}

export interface ConditionLogSummary {
  id: number;
  equipmentId: number;
  eventType: string;
  conditionGrade: string;
  checklistSummary: string;
  notes: string;
  issueFlagged: boolean;
  createdAt: string;
  loggedByName: string;
}

export interface PurchaseLink {
  retailer: string;
  url: string;
  primeEligible?: boolean;
}

export interface EquipmentItem {
  id: number;
  assetTag: string;
  name: string;
  category: string;
  brand: string;
  serialNumber: string;
  description: string;
  kitContents: string;
  imageUrl: string;
  conditionGrade: string;
  operationalStatus: string;
  replacementValue: number;
  locationBay: string;
  lastConditionNotes: string;
  purchaseLink: string;
  purchaseLinks: PurchaseLink[];
  createdAt: string;
  updatedAt: string;
  activeBookings: ActiveBookingSummary[];
  recentLogs: ConditionLogSummary[];
}

export interface ReservationItem {
  id: number;
  equipmentId: number;
  userId: number;
  projectTitle: string;
  shootLocation: string;
  startDate: string;
  endDate: string;
  status: string;
  checkoutNotes: string;
  checkedOutAt: string | null;
  returnedAt: string | null;
  createdAt: string;
  assetTag: string;
  equipmentName: string;
  equipmentCategory: string;
  equipmentImageUrl: string;
  equipmentCondition: string;
  equipmentLocationBay: string;
  memberName: string;
  memberEmail: string;
}

export interface ConditionLogEntry {
  id: number;
  equipmentId: number;
  reservationId: number | null;
  eventType: string;
  conditionGrade: string;
  checklistSummary: string;
  notes: string;
  issueFlagged: boolean;
  createdAt: string;
  assetTag: string;
  equipmentName: string;
  equipmentCategory: string;
  loggedByName: string;
  loggedByEmail: string;
}

export interface EquipmentDetail extends Omit<EquipmentItem, 'activeBookings' | 'recentLogs'> {
  reservations: Array<{
    id: number;
    equipmentId: number;
    userId: number;
    projectTitle: string;
    shootLocation: string;
    startDate: string;
    endDate: string;
    status: string;
    checkoutNotes: string;
    checkedOutAt: string | null;
    returnedAt: string | null;
    createdAt: string;
    memberName: string;
    memberEmail: string;
  }>;
  conditionLogs: Array<{
    id: number;
    equipmentId: number;
    reservationId: number | null;
    eventType: string;
    conditionGrade: string;
    checklistSummary: string;
    notes: string;
    issueFlagged: boolean;
    createdAt: string;
    loggedByName: string;
    loggedByEmail: string;
  }>;
}

export interface AffiliateProgram {
  id: number;
  retailerKey: string;
  retailerName: string;
  signupUrl: string;
  paramName: string;
  affiliateTag: string;
  commissionRateBps: number;
  enrollmentStatus: string;
  notes: string;
  updatedAt: string;
}

export interface AffiliateConversion {
  id: number;
  clickRef: string;
  equipmentId: number;
  userId: number | null;
  retailerName: string;
  retailerKey: string;
  affiliateTagUsed: string;
  targetUrl: string;
  productPriceUsd: number;
  commissionRateBps: number;
  confirmedSaleAmountUsd: number | null;
  confirmedCommissionCents: number | null;
  externalOrderRef: string;
  status: string;
  confirmedAt: string | null;
  createdAt: string;
  assetTag: string;
  equipmentName: string;
  memberName: string | null;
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
