import { db } from './index.ts';
import { users } from './schema.ts';

const INITIAL_ADMIN_EMAIL = 'leor37397@gmail.com';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string
) {
  try {
    const cleanEmail = email.trim().toLowerCase();
    const fallbackName = cleanEmail.split('@')[0] || 'Studio Member';
    const resolvedName = (displayName || fallbackName).trim();
    const isInitialAdmin = cleanEmail === INITIAL_ADMIN_EMAIL;

    const result = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        displayName: resolvedName,
        role: isInitialAdmin ? 'admin' : 'member',
        department: isInitialAdmin ? 'Studio Operations' : 'Production',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          displayName: resolvedName,
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}
