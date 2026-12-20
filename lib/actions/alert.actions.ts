'use server';

import { isValidObjectId } from 'mongoose';
import { revalidatePath } from 'next/cache';
import { connectToDatabase } from '@/database/mongoose';
import { Alert, type AlertRecord } from '@/database/models/alert.model';
import { getCurrentUserId } from '@/lib/better-auth/session';

type ActionResult = { success: boolean; error?: string; id?: string };

const MAX_ALERTS_PER_USER = 20;

// Validate + normalise what the form sends (threshold arrives as a string)
function parseAlertInput(data: AlertData):
    | { ok: true; value: { symbol: string; company: string; alertName: string; alertType: 'upper' | 'lower'; threshold: number } }
    | { ok: false; error: string } {
    const symbol = data?.symbol?.trim().toUpperCase();
    const alertName = data?.alertName?.trim();
    const threshold = Number(data?.threshold);

    if (!symbol) return { ok: false, error: 'Invalid symbol' };
    if (!alertName) return { ok: false, error: 'Alert name is required' };
    if (alertName.length > 60) return { ok: false, error: 'Alert name must be 60 characters or less' };
    if (data?.alertType !== 'upper' && data?.alertType !== 'lower') {
        return { ok: false, error: 'Alert type must be upper or lower' };
    }
    if (!Number.isFinite(threshold) || threshold <= 0) {
        return { ok: false, error: 'Threshold must be a number greater than 0' };
    }

    return {
        ok: true,
        value: {
            symbol,
            company: data.company?.trim() || symbol,
            alertName,
            alertType: data.alertType,
            threshold,
        },
    };
}

export async function createAlert(data: AlertData): Promise<ActionResult> {
    const parsed = parseAlertInput(data);
    if (!parsed.ok) return { success: false, error: parsed.error };

    try {
        const userId = await getCurrentUserId();
        if (!userId) return { success: false, error: 'You need to be signed in' };

        await connectToDatabase();

        const count = await Alert.countDocuments({ userId });
        if (count >= MAX_ALERTS_PER_USER) {
            return { success: false, error: `You can have up to ${MAX_ALERTS_PER_USER} alerts. Delete one to add another.` };
        }

        const duplicate = await Alert.exists({
            userId,
            symbol: parsed.value.symbol,
            alertType: parsed.value.alertType,
            threshold: parsed.value.threshold,
            active: true,
        });
        if (duplicate) return { success: false, error: 'You already have an identical active alert' };

        const created = await Alert.create({ userId, ...parsed.value });

        revalidatePath('/watchlist');
        return { success: true, id: String(created._id) };
    } catch (err) {
        console.error('createAlert error:', err);
        return { success: false, error: 'Failed to create alert' };
    }
}

// Editing an alert also re-arms it (active again, trigger info cleared)
export async function updateAlert(alertId: string, data: AlertData): Promise<ActionResult> {
    if (!isValidObjectId(alertId)) return { success: false, error: 'Invalid alert' };

    const parsed = parseAlertInput(data);
    if (!parsed.ok) return { success: false, error: parsed.error };

    try {
        const userId = await getCurrentUserId();
        if (!userId) return { success: false, error: 'You need to be signed in' };

        await connectToDatabase();

        const result = await Alert.updateOne(
            { _id: alertId, userId },
            { $set: { ...parsed.value, active: true, triggeredAt: null, triggeredPrice: null } }
        );
        if (result.matchedCount === 0) return { success: false, error: 'Alert not found' };

        revalidatePath('/watchlist');
        return { success: true, id: alertId };
    } catch (err) {
        console.error('updateAlert error:', err);
        return { success: false, error: 'Failed to update alert' };
    }
}

export async function deleteAlert(alertId: string): Promise<ActionResult> {
    if (!isValidObjectId(alertId)) return { success: false, error: 'Invalid alert' };

    try {
        const userId = await getCurrentUserId();
        if (!userId) return { success: false, error: 'You need to be signed in' };

        await connectToDatabase();

        // Scoped to userId so one user can never delete another user's alert
        const result = await Alert.deleteOne({ _id: alertId, userId });
        if (result.deletedCount === 0) return { success: false, error: 'Alert not found' };

        revalidatePath('/watchlist');
        return { success: true };
    } catch (err) {
        console.error('deleteAlert error:', err);
        return { success: false, error: 'Failed to delete alert' };
    }
}

// Active alerts first, then the ones that already fired (newest first within each group)
export async function getUserAlerts(): Promise<AlertRecord[]> {
    try {
        const userId = await getCurrentUserId();
        if (!userId) return [];

        await connectToDatabase();
        const items = await Alert.find({ userId }).sort({ active: -1, createdAt: -1 }).lean();

        return items.map((a) => ({
            id: String(a._id),
            symbol: String(a.symbol),
            company: String(a.company),
            alertName: String(a.alertName),
            alertType: a.alertType,
            threshold: Number(a.threshold),
            active: !!a.active,
            triggeredAt: a.triggeredAt ?? null,
            triggeredPrice: a.triggeredPrice ?? null,
            createdAt: a.createdAt,
        }));
    } catch (err) {
        console.error('getUserAlerts error:', err);
        return [];
    }
}