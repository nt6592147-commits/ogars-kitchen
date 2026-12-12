import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db } from './db.ts';

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_FALLBACK_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export interface AdminTokenPayload {
  sub: number;
  email: string;
  name: string;
  role: string;
  exp: number;
}

export function signAdminToken(payload: Omit<AdminTokenPayload, 'exp'>): string {
  const fullPayload: AdminTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
}

export function getAdminAuthStatus(): {
  needs_setup: boolean;
  env_override: boolean;
  admin_email_hint: string;
} {
  const envConfigured = hasEnvAdminConfigured();
  if (envConfigured) {
    return {
      needs_setup: false,
      env_override: true,
      admin_email_hint: process.env.ADMIN_EMAIL?.trim() || 'admin@ogaskitchen.ng',
    };
  }
  const existing = db.prepare('SELECT email FROM admins ORDER BY id ASC LIMIT 1').get() as
    | { email: string }
    | undefined;
  return {
    needs_setup: !existing,
    env_override: false,
    admin_email_hint: existing?.email || 'admin@ogaskitchen.ng',
  };
}

export function claimInitialAdmin(name: string, email: string, password: string): AdminTokenPayload {
  if (hasEnvAdminConfigured()) {
    throw new Error('Admin credentials are managed via environment configuration.');
  }
  const existing = db.prepare('SELECT id FROM admins LIMIT 1').get();
  if (existing) {
    throw new Error('An administrator account has already been claimed.');
  }
  const passwordHash = hashPassword(password);
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim() || "Oga's Kitchen Admin";
  const result = db
    .prepare('INSERT INTO admins (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(cleanName, cleanEmail, passwordHash, 'owner');
  return {
    sub: Number(result.lastInsertRowid),
    email: cleanEmail,
    name: cleanName,
    role: 'owner',
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
}

export function authenticateAdmin(email: string, password: string): AdminTokenPayload | null {
  const cleanEmail = email.trim().toLowerCase();
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@ogaskitchen.ng').toLowerCase();

  if (envPassword) {
    if (cleanEmail !== envEmail) return null;
    const inputBuf = Buffer.from(password, 'utf8');
    const targetBuf = Buffer.from(envPassword, 'utf8');
    if (inputBuf.length !== targetBuf.length) return null;
    if (!crypto.timingSafeEqual(inputBuf, targetBuf)) return null;
    return {
      sub: 0,
      email: envEmail,
      name: "Oga's Kitchen Owner",
      role: 'owner',
      exp: Date.now() + 1000 * 60 * 60 * 12,
    };
  }

  const adminRow = db
    .prepare('SELECT id, name, email, password_hash, role FROM admins WHERE lower(email) = ?')
    .get(cleanEmail) as
    | { id: number; name: string; email: string; password_hash: string; role: string }
    | undefined;

  if (!adminRow) return null;
  if (!verifyPassword(password, adminRow.password_hash)) return null;

  return {
    sub: adminRow.id,
    email: adminRow.email,
    name: adminRow.name,
    role: adminRow.role,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
}

export interface AuthenticatedRequest extends Request {
  admin?: AdminTokenPayload;
}

export function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.admin = payload;
  next();
}
