import { headers } from 'next/headers';
import { getAuth } from '@/lib/better-auth/auth';

// Resolve the logged-in user's id from the Better Auth session (null if signed out)
export async function getCurrentUserId(): Promise<string | null> {
    const auth = await getAuth();
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
}