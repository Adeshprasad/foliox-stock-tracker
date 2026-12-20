'use server';

import { connectToDatabase } from "@/database/mongoose";
import { isValidObjectId, Types } from "mongoose";

export const getAllUsersForNewsEmail = async () => {
    try {
        const mongoose = await connectToDatabase();
        const db = mongoose.connection.db;
        if (!db) throw new Error('Mongoose connection not connected');

        const users = await db.collection('user').find(
            { email: { $exists: true, $ne: null } },
            { projection: { _id: 1, id: 1, email: 1, name: 1, country: 1 } }
        ).toArray();

        return users.filter((user) => user.email && user.name).map((user) => ({
            id: user.id || user._id?.toString() || '',
            email: user.email,
            name: user.name
        }))
    } catch (e) {
        console.error('Error fetching users for news email:', e)
        return []
    }
}

// Look up a user's email/name from their Better Auth user id (used by background jobs)
export const getUserContactById = async (userId: string): Promise<{ email: string; name: string } | null> => {
    try {
        if (!userId) return null;

        const mongoose = await connectToDatabase();
        const db = mongoose.connection.db;
        if (!db) throw new Error('Mongoose connection not connected');

        const filters: Record<string, unknown>[] = [{ id: userId }];
        if (isValidObjectId(userId)) filters.push({ _id: new Types.ObjectId(userId) });

        const user = await db.collection('user').findOne(
            { $or: filters },
            { projection: { email: 1, name: 1 } }
        );

        if (!user?.email) return null;
        return { email: String(user.email), name: String(user.name ?? '') };
    } catch (e) {
        console.error('Error fetching user contact:', e)
        return null;
    }
}