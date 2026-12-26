import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { businessAccounts } from './schema.ts';
import { ValidationError, NotFoundError } from './gear.ts';

export async function getBusinessAccountForUser(userId: number) {
  try {
    const [account] = await db
      .select()
      .from(businessAccounts)
      .where(eq(businessAccounts.userId, userId));

    if (!account) {
      const [created] = await db
        .insert(businessAccounts)
        .values({
          userId,
          businessName: 'My Studio & Production LLC',
          legalEntityType: 'Single-Member LLC',
          taxIdEin: 'XX-XXX4109',
          payoutProvider: 'Stripe Connect',
          businessEmail: 'studio@framelocker.business',
          accountIdOrEmail: 'acct_1M9xConnectEnterprise',
          bankRoutingSuffix: '•••• 4092',
          currency: 'USD',
          status: 'verified_active',
        })
        .returning();
      return created;
    }

    return account;
  } catch (error) {
    console.error('Failed to get business account:', error);
    throw new Error('Failed to load business account configuration.', { cause: error });
  }
}

export async function updateBusinessAccountForUser(
  userId: number,
  input: {
    businessName: string;
    legalEntityType: string;
    taxIdEin: string;
    payoutProvider: string;
    businessEmail: string;
    accountIdOrEmail: string;
    bankRoutingSuffix: string;
    currency: string;
    status: string;
  }
) {
  if (!input.businessName || !input.businessName.trim()) {
    throw new ValidationError('Business name or LLC name is required.');
  }

  try {
    const [existing] = await db
      .select()
      .from(businessAccounts)
      .where(eq(businessAccounts.userId, userId));

    if (!existing) {
      const [created] = await db
        .insert(businessAccounts)
        .values({
          userId,
          businessName: input.businessName.trim(),
          legalEntityType: input.legalEntityType.trim() || 'Single-Member LLC',
          taxIdEin: input.taxIdEin.trim() || 'XX-XXX0000',
          payoutProvider: input.payoutProvider.trim() || 'Stripe Connect',
          businessEmail: input.businessEmail.trim() || '',
          accountIdOrEmail: input.accountIdOrEmail.trim() || '',
          bankRoutingSuffix: input.bankRoutingSuffix.trim() || '•••• 0000',
          currency: input.currency.trim() || 'USD',
          status: input.status.trim() || 'verified_active',
        })
        .returning();
      return created;
    }

    const [updated] = await db
      .update(businessAccounts)
      .set({
        businessName: input.businessName.trim(),
        legalEntityType: input.legalEntityType.trim() || existing.legalEntityType,
        taxIdEin: input.taxIdEin.trim() || existing.taxIdEin,
        payoutProvider: input.payoutProvider.trim() || existing.payoutProvider,
        businessEmail: input.businessEmail.trim() || existing.businessEmail,
        accountIdOrEmail: input.accountIdOrEmail.trim() || existing.accountIdOrEmail,
        bankRoutingSuffix: input.bankRoutingSuffix.trim() || existing.bankRoutingSuffix,
        currency: input.currency.trim() || existing.currency,
        status: input.status.trim() || existing.status,
        updatedAt: new Date(),
      })
      .where(eq(businessAccounts.userId, userId))
      .returning();

    return updated;
  } catch (error) {
    if (error instanceof ValidationError) throw error;
    console.error('Failed to update business account:', error);
    throw new Error('Failed to save business account settings.', { cause: error });
  }
}
