import crypto from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { RoleName } from "@prisma/client";
import { prisma } from "@/lib/db";

export const SESSION_COOKIE_NAME = "drinkdesk_session";
const SESSION_TTL_DAYS = 365;

export function isKioskAutoLoginEnabled(): boolean {
  return process.env.KIOSK_AUTO_LOGIN === "true";
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: RoleName;
  roleId: string;
  isActive: boolean;
}

function hashSessionToken(rawToken: string): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET environment variable must be set in production.");
    }
    return crypto.createHmac("sha256", "dev-only-secret-change-me").update(rawToken).digest("hex");
  }
  return crypto.createHmac("sha256", secret).update(rawToken).digest("hex");
}

function shouldUseSecureCookie(hdrs: Headers): boolean {
  if (process.env.SESSION_COOKIE_SECURE === "true") return true;
  if (process.env.SESSION_COOKIE_SECURE === "false") return false;

  const forwardedProto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (forwardedProto) return forwardedProto === "https";

  const origin = hdrs.get("origin");
  if (origin?.startsWith("https://")) return true;
  if (origin?.startsWith("http://")) return false;

  return false;
}

/** Extracts client IP from reverse proxy headers when available. */
export async function getRequestIp(): Promise<string | null> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() ?? null;
  }
  return hdrs.get("x-real-ip") ?? null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Creates a database-backed session and sets an HTTP-only cookie.
 */
export async function createUserSession(userId: string): Promise<void> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const hdrs = await headers();
  const ipAddress = await getRequestIp();
  const userAgent = hdrs.get("user-agent") ?? null;

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      ipAddress,
      userAgent,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(hdrs),
    path: "/",
    expires: expiresAt,
  });
}

/** Revokes all other active sessions for a user after a password change. */
export async function revokeOtherUserSessions(userId: string): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const currentTokenHash = rawToken ? hashSessionToken(rawToken) : null;

  await prisma.session.deleteMany({
    where: currentTokenHash
      ? { userId, tokenHash: { not: currentTokenHash } }
      : { userId },
  });
}

/** Deletes the current session from PostgreSQL and clears the session cookie. */
export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await prisma.session.deleteMany({
      where: { tokenHash },
    });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Returns the authenticated user if the session cookie is valid, unexpired, and active.
 * In Kiosk Auto-Login mode (local shop tablet), falls back to the active shop owner account.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            role: true,
          },
        },
      },
    });

    if (session && session.expiresAt > new Date() && session.user.isActive) {
      return {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: session.user.role.name,
        roleId: session.user.roleId,
        isActive: session.user.isActive,
      };
    }
  }

  if (isKioskAutoLoginEnabled()) {
    const kioskUser = await prisma.user.findFirst({
      where: { isActive: true, role: { name: RoleName.ADMIN } },
      include: { role: true },
      orderBy: { createdAt: "asc" },
    });

    if (kioskUser) {
      return {
        id: kioskUser.id,
        name: kioskUser.name,
        email: kioskUser.email,
        role: kioskUser.role.name,
        roleId: kioskUser.roleId,
        isActive: kioskUser.isActive,
      };
    }
  }

  return null;
});

/**
 * Server Component / Server Action guard that redirects unauthenticated users to /login.
 */
export async function requireUser(allowedRoles?: RoleName[]): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    redirect("/");
  }
  return user;
}

/**
 * API Route guard returning either the authenticated user or a standard error status.
 */
export async function requireApiUser(
  allowedRoles?: RoleName[]
): Promise<{ user: AuthUser } | { error: string; status: 401 | 403 }> {
  const user = await getCurrentUser();
  if (!user) {
    return { error: "Unauthorized. Please sign in.", status: 401 };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return { error: "Forbidden. Insufficient permissions.", status: 403 };
  }
  return { user };
}
