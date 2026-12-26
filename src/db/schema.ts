import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Studio Member'),
  role: text('role').notNull().default('member'),
  department: text('department').notNull().default('Production'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const equipment = pgTable('equipment', {
  id: serial('id').primaryKey(),
  assetTag: text('asset_tag').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  brand: text('brand').notNull(),
  serialNumber: text('serial_number').notNull(),
  description: text('description').notNull(),
  kitContents: text('kit_contents').notNull(),
  imageUrl: text('image_url').notNull(),
  conditionGrade: text('condition_grade').notNull().default('Excellent'),
  operationalStatus: text('operational_status').notNull().default('available'),
  replacementValue: integer('replacement_value').notNull().default(0),
  locationBay: text('location_bay').notNull().default('Bay A-1'),
  lastConditionNotes: text('last_condition_notes').notNull().default(''),
  purchaseLink: text('purchase_link').notNull().default(''),
  purchaseLinks: text('purchase_links').notNull().default('[]'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reservations = pgTable('reservations', {
  id: serial('id').primaryKey(),
  equipmentId: integer('equipment_id')
    .references(() => equipment.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  projectTitle: text('project_title').notNull(),
  shootLocation: text('shoot_location').notNull().default('Stage A'),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  status: text('status').notNull().default('confirmed'),
  checkoutNotes: text('checkout_notes').notNull().default(''),
  checkedOutAt: timestamp('checked_out_at'),
  returnedAt: timestamp('returned_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const conditionLogs = pgTable('condition_logs', {
  id: serial('id').primaryKey(),
  equipmentId: integer('equipment_id')
    .references(() => equipment.id, { onDelete: 'cascade' })
    .notNull(),
  reservationId: integer('reservation_id').references(() => reservations.id, {
    onDelete: 'set null',
  }),
  loggedByUserId: integer('logged_by_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  eventType: text('event_type').notNull(),
  conditionGrade: text('condition_grade').notNull(),
  checklistSummary: text('checklist_summary').notNull().default(''),
  notes: text('notes').notNull(),
  issueFlagged: boolean('issue_flagged').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  reservations: many(reservations),
  conditionLogs: many(conditionLogs),
}));

export const equipmentRelations = relations(equipment, ({ many }) => ({
  reservations: many(reservations),
  conditionLogs: many(conditionLogs),
}));

export const reservationsRelations = relations(reservations, ({ one, many }) => ({
  equipment: one(equipment, {
    fields: [reservations.equipmentId],
    references: [equipment.id],
  }),
  member: one(users, {
    fields: [reservations.userId],
    references: [users.id],
  }),
  conditionLogs: many(conditionLogs),
}));

export const conditionLogsRelations = relations(conditionLogs, ({ one }) => ({
  equipment: one(equipment, {
    fields: [conditionLogs.equipmentId],
    references: [equipment.id],
  }),
  reservation: one(reservations, {
    fields: [conditionLogs.reservationId],
    references: [reservations.id],
  }),
  loggedBy: one(users, {
    fields: [conditionLogs.loggedByUserId],
    references: [users.id],
  }),
}));

export const affiliatePrograms = pgTable('affiliate_programs', {
  id: serial('id').primaryKey(),
  retailerKey: text('retailer_key').notNull().unique(),
  retailerName: text('retailer_name').notNull(),
  signupUrl: text('signup_url').notNull(),
  paramName: text('param_name').notNull(),
  affiliateTag: text('affiliate_tag').notNull().default(''),
  commissionRateBps: integer('commission_rate_bps').notNull().default(300),
  enrollmentStatus: text('enrollment_status').notNull().default('pending_signup'),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const affiliateConversions = pgTable('affiliate_conversions', {
  id: serial('id').primaryKey(),
  clickRef: text('click_ref').notNull().unique(),
  equipmentId: integer('equipment_id')
    .references(() => equipment.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  retailerName: text('retailer_name').notNull(),
  retailerKey: text('retailer_key').notNull(),
  affiliateTagUsed: text('affiliate_tag_used').notNull().default(''),
  targetUrl: text('target_url').notNull(),
  productPriceUsd: integer('product_price_usd').notNull().default(0),
  commissionRateBps: integer('commission_rate_bps').notNull().default(300),
  confirmedSaleAmountUsd: integer('confirmed_sale_amount_usd'),
  confirmedCommissionCents: integer('confirmed_commission_cents'),
  externalOrderRef: text('external_order_ref').notNull().default(''),
  status: text('status').notNull().default('clicked'),
  confirmedAt: timestamp('confirmed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const affiliateConversionsRelations = relations(affiliateConversions, ({ one }) => ({
  equipment: one(equipment, {
    fields: [affiliateConversions.equipmentId],
    references: [equipment.id],
  }),
  member: one(users, {
    fields: [affiliateConversions.userId],
    references: [users.id],
  }),
}));

export const businessAccounts = pgTable('business_accounts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  businessName: text('business_name').notNull().default('My Studio & Production LLC'),
  legalEntityType: text('legal_entity_type').notNull().default('Single-Member LLC'),
  taxIdEin: text('tax_id_ein').notNull().default('XX-XXX4109'),
  payoutProvider: text('payout_provider').notNull().default('Stripe Connect'),
  businessEmail: text('business_email').notNull().default(''),
  accountIdOrEmail: text('account_id_or_email').notNull().default('acct_1M9xConnectEnterprise'),
  bankRoutingSuffix: text('bank_routing_suffix').notNull().default('•••• 4092'),
  currency: text('currency').notNull().default('USD'),
  status: text('status').notNull().default('verified_active'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const businessAccountsRelations = relations(businessAccounts, ({ one }) => ({
  user: one(users, {
    fields: [businessAccounts.userId],
    references: [users.id],
  }),
}));


