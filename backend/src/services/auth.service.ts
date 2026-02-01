import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db } from '../db/index.js';
import { users } from '../db/schema.js';
import { eq, or, like } from 'drizzle-orm';
import { ConflictError, NotFoundError, UnauthorizedError } from '../utils/errors.js';
import crypto from 'crypto';

export const authService = {
    async register(email: string, password: string, name: string) {
        // Check if user exists
        const existingUser = await db.query.users.findFirst({
            where: eq(users.email, email.toLowerCase()),
        });

        if (existingUser) {
            throw new ConflictError('Email already registered');
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);
        
        // Generate unique friend code
        const friendCode = crypto.randomBytes(4).toString('hex');

        // Create user
        const [newUser] = await db.insert(users).values({
            email: email.toLowerCase(),
            passwordHash,
            name,
            friendCode,
        }).returning();

        // Generate token
        const token = generateToken(newUser.id, newUser.email);

        return {
            user: sanitizeUser(newUser),
            token,
        };
    },

    async search(query: string) {
        const results = await db.query.users.findMany({
            where: or(
                like(users.email, `%${query.toLowerCase()}%`),
                like(users.name, `%${query}%`),
                eq(users.friendCode, query)
            ),
            limit: 10,
        });

        return results.map(sanitizeUser);
    },

    async login(email: string, password: string) {
        // Find user
        const user = await db.query.users.findFirst({
            where: eq(users.email, email.toLowerCase()),
        });

        if (!user) {
            throw new UnauthorizedError('Invalid email or password');
        }

        // Check password
        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
            throw new UnauthorizedError('Invalid email or password');
        }

        // Generate token
        const token = generateToken(user.id, user.email);

        return {
            user: sanitizeUser(user),
            token,
        };
    },

    async getUserById(userId: string) {
        const user = await db.query.users.findFirst({
            where: eq(users.id, userId),
        });

        if (!user) {
            throw new NotFoundError('User');
        }

        return sanitizeUser(user);
    },

    async updateProfile(userId: string, data: { name?: string }) {
        const user = await db.query.users.findFirst({
            where: eq(users.id, userId),
        });

        if (!user) {
            throw new NotFoundError('User');
        }

        const updateData: Partial<typeof users.$inferInsert> = {
            updatedAt: new Date(),
        };

        if (data.name) {
            updateData.name = data.name;
        }

        const [updated] = await db.update(users)
            .set(updateData)
            .where(eq(users.id, userId))
            .returning();

        return sanitizeUser(updated);
    },

    async changePassword(userId: string, currentPassword: string, newPassword: string) {
        const user = await db.query.users.findFirst({
            where: eq(users.id, userId),
        });

        if (!user) {
            throw new NotFoundError('User');
        }

        const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isValid) {
            throw new UnauthorizedError('Current password is incorrect');
        }

        const newHash = await bcrypt.hash(newPassword, 12);
        await db.update(users)
            .set({ passwordHash: newHash, updatedAt: new Date() })
            .where(eq(users.id, userId));
    },
};

function generateToken(userId: string, email: string): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('JWT_SECRET not configured');
    }

    return jwt.sign({ userId, email }, secret, { expiresIn: '7d' });
}

function sanitizeUser(user: typeof users.$inferSelect) {
    return {
        id: user.id,
        email: user.email,
        name: user.name,
        friendCode: user.friendCode,
        tier: user.tier,
        monthlyUploads: parseInt(user.monthlyUploads, 10),
        createdAt: user.createdAt.toISOString(),
    };
}
