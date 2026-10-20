import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import type { Role, User } from "./types";

export const PASSWORD_MIN = 8;

const COOKIE = "lux_session";

export type Session = {
  id: string;
  role: Role;
  hotelId: string | null;
};

function secret() {
  const value = process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production" && (!value || value === "lux-dev-secret-key-change" || value === "replace-with-a-long-random-string")) {
    throw new Error("AUTH_SECRET must be a strong secret in production");
  }
  return new TextEncoder().encode(value || "lux-dev-secret-key-change");
}

export async function signSession(session: Session) {
  return new SignJWT({
    role: session.role,
    hotelId: session.hotelId ?? "",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.id)
    .setIssuedAt()
    .setExpirationTime("14d")
    .sign(secret());
}

async function sessionFromToken(token: string | undefined | null): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return {
      id: String(payload.sub),
      role: payload.role as Role,
      hotelId: String(payload.hotelId || "") || null,
    };
  } catch {
    return null;
  }
}

/** Cookie (web) or `Authorization: Bearer <jwt>` (Flutter / mobile). */
export async function readSession(): Promise<Session | null> {
  const headerList = await headers();
  const auth = headerList.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    const bearer = await sessionFromToken(auth.slice(7).trim());
    if (bearer) return bearer;
  }
  return sessionFromToken((await cookies()).get(COOKIE)?.value);
}

/** Sets httpOnly cookie for web and returns the JWT for mobile clients. */
export async function setSessionCookie(session: Session) {
  const token = await signSession(session);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  });
  return token;
}

export async function clearSessionCookie() {
  (await cookies()).delete(COOKIE);
}

export function publicUser(user: {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  role: string;
  hotelId: string | null;
  staffRole?: string | null;
  permissions?: string | null;
  lat?: number;
  lng?: number;
}): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    role: user.role as Role,
    hotelId: user.hotelId ?? undefined,
    staffRole: user.staffRole || undefined,
    permissions: user.permissions || undefined,
    lat: user.lat || undefined,
    lng: user.lng || undefined,
  };
}

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function requireSession(roles?: Role[]) {
  const session = await readSession();
  if (!session) {
    throw Object.assign(new Error("Please sign in"), { status: 401 });
  }
  if (roles && !roles.includes(session.role)) {
    throw Object.assign(new Error("Not allowed for this role"), { status: 403 });
  }
  return session;
}

export function catchRoute(error: unknown) {
  const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 500;
  const message = error instanceof Error ? error.message : "Server error";
  return jsonError(message, status || 500);
}
