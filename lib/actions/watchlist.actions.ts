'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/database/mongoose';
import { Watchlist } from '@/database/models/watchlist.model';
import { getAuth } from '@/lib/better-auth/auth';

type ActionResult = { success: boolean; error?: string };

const normalizeSymbol = (symbol: string) => symbol?.trim().toUpperCase();

// Resolve the logged-in user's id from the Better Auth session
async function getCurrentUserId(): Promise<string | null> {
    const auth = await getAuth();
    const session = await auth.api.getSession({ headers: await headers() });
    return session?.user?.id ?? null;
}

// Used by the daily news email (looks the user up by email, no session available)
export async function getWatchlistSymbolsByEmail(email: string): Promise<string[]> {
    if (!email) return [];

    try {
        const mongoose = await connectToDatabase();
        const db = mongoose.connection.db;
        if (!db) throw new Error('MongoDB connection not found');

        // Better Auth stores users in the "user" collection
        const user = await db.collection('user').findOne<{ _id?: unknown; id?: string; email?: string }>({ email });

        if (!user) return [];

        const userId = (user.id as string) || String(user._id || '');
        if (!userId) return [];

        const items = await Watchlist.find({ userId }, { symbol: 1 }).lean();
        return items.map((i) => String(i.symbol));
    } catch (err) {
        console.error('getWatchlistSymbolsByEmail error:', err);
        return [];
    }
}

export async function addToWatchlist(symbol: string, company: string): Promise<ActionResult> {
    const clean = normalizeSymbol(symbol);
    if (!clean) return { success: false, error: 'Invalid symbol' };

    try {
        const userId = await getCurrentUserId();
        if (!userId) return { success: false, error: 'You need to be signed in' };

        await connectToDatabase();
        // Upsert so double-clicks / duplicates are harmless (unique index on userId+symbol)
        await Watchlist.updateOne(
            { userId, symbol: clean },
            { $setOnInsert: { userId, symbol: clean, company: company?.trim() || clean, addedAt: new Date() } },
            { upsert: true }
        );

        revalidatePath('/watchlist');
        return { success: true };
    } catch (err) {
        console.error('addToWatchlist error:', err);
        return { success: false, error: 'Failed to add to watchlist' };
    }
}

export async function removeFromWatchlist(symbol: string): Promise<ActionResult> {
    const clean = normalizeSymbol(symbol);
    if (!clean) return { success: false, error: 'Invalid symbol' };

    try {
        const userId = await getCurrentUserId();
        if (!userId) return { success: false, error: 'You need to be signed in' };

        await connectToDatabase();
        await Watchlist.deleteOne({ userId, symbol: clean });

        revalidatePath('/watchlist');
        return { success: true };
    } catch (err) {
        console.error('removeFromWatchlist error:', err);
        return { success: false, error: 'Failed to remove from watchlist' };
    }
}

export async function isInWatchlist(symbol: string): Promise<boolean> {
    const clean = normalizeSymbol(symbol);
    if (!clean) return false;

    try {
        const userId = await getCurrentUserId();
        if (!userId) return false;

        await connectToDatabase();
        return !!(await Watchlist.exists({ userId, symbol: clean }));
    } catch (err) {
        console.error('isInWatchlist error:', err);
        return false;
    }
}

export async function getUserWatchlist(): Promise<{ symbol: string; company: string; addedAt: Date }[]> {
    try {
        const userId = await getCurrentUserId();
        if (!userId) return [];

        await connectToDatabase();
        const items = await Watchlist.find({ userId }).sort({ addedAt: -1 }).lean();
        return items.map((i) => ({
            symbol: String(i.symbol),
            company: String(i.company),
            addedAt: i.addedAt,
        }));
    } catch (err) {
        console.error('getUserWatchlist error:', err);
        return [];
    }
}