/**
 * FleetDrive — Authentication & Role Guards (js/auth.js)
 *
 * NOTE (Academic Demo): Passwords are stored as SHA-256 hashes in localStorage
 * for demonstration only. A production system would use a backend server with
 * bcrypt/Argon2 password hashing and HTTP-only server-side sessions.
 */

import { getAll, insert, update, nextId, logActivity } from './db.js';

const SESSION_KEYS = {
  user: 'fd_session_user',
  admin: 'fd_session_admin',
};

/**
 * Pure-JS SHA-256 fallback used when window.crypto.subtle is unavailable
 * (e.g. when testing over an HTTP LAN IP on a mobile device).
 */
function sha256Fallback(ascii) {
  function rightRotate(value, amount) {
    return (value >>> amount) | (value << (32 - amount));
  }
  const maxWord = Math.pow(2, 32);
  const result = [];
  const words = [];
  const asciiBitLength = ascii.length * 8;
  let hash = (sha256Fallback.h = sha256Fallback.h || []);
  let k = (sha256Fallback.k = sha256Fallback.k || []);
  let primeCounter = k.length;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  hash = hash.slice(0, 8);

  const utf8 = unescape(encodeURIComponent(ascii));
  const len = utf8.length;
  for (let i = 0; i < len; i++) {
    const j = utf8.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[len >> 2] |= 0x80 << (((3 - len) % 4) * 8);
  words[((len + 8) >> 6 << 4) + 15] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result.push((b < 16 ? '0' : '') + b.toString(16));
    }
  }
  return result.join('');
}

/**
 * Hash a password using Web Crypto SHA-256 when available, with a
 * deterministic pure-JS SHA-256 fallback for non-HTTPS LAN origins.
 */
export async function hashPassword(password) {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    try {
      const encoded = new TextEncoder().encode(password);
      const buf = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      return sha256Fallback(password);
    }
  }
  return sha256Fallback(password);
}

/**
 * Synchronous SHA-256 helper used by seed.js on initial load.
 */
export function hashPasswordSync(password) {
  return sha256Fallback(password);
}

export function getSession(role = null) {
  const targetRole =
    role || (typeof window !== 'undefined' && window.location.pathname.includes('/admin/') ? 'admin' : 'user');
  const key = SESSION_KEYS[targetRole] || SESSION_KEYS.user;
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(user) {
  const key = SESSION_KEYS[user.role] || SESSION_KEYS.user;
  const session = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    loginAt: new Date().toISOString(),
  };
  localStorage.setItem(key, JSON.stringify(session));
  return session;
}

/**
 * Resolve root-relative paths whether current page is at /, /auth/, /user/, or /admin/.
 */
export function getRootPrefix() {
  const path = window.location.pathname;
  if (path.includes('/auth/') || path.includes('/user/') || path.includes('/admin/')) {
    return '../';
  }
  return './';
}

export function logout(redirectTo = null, role = null) {
  const targetRole =
    role || (typeof window !== 'undefined' && window.location.pathname.includes('/admin/') ? 'admin' : 'user');
  const key = SESSION_KEYS[targetRole] || SESSION_KEYS.user;
  const session = getSession(targetRole);
  localStorage.removeItem(key);
  if (session) {
    logActivity(`${session.name} logged out`, session.name, 'auth');
  }
  const prefix = getRootPrefix();
  const target = redirectTo || (targetRole === 'admin' ? `${prefix}admin/login.html` : `${prefix}index.html`);
  window.location.href = target;
}

/**
 * Authenticate a user or admin for a specific portal role.
 */
export async function login(email, password, expectedRole = 'user') {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const users = getAll('users');
  const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (!user) {
    return { ok: false, error: 'No account found with that email address.' };
  }
  if (user.role !== expectedRole) {
    return {
      ok: false,
      error:
        expectedRole === 'admin'
          ? 'This account does not have administrator privileges.'
          : 'Please use the Staff Login portal for administrator accounts.',
    };
  }
  if (user.blocked) {
    return { ok: false, error: 'Your account has been suspended. Please contact support.' };
  }

  const hash = await hashPassword(password);
  if (hash !== user.passwordHash) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }

  const session = saveSession(user);
  logActivity(`${user.name} signed in (${user.role})`, user.name, 'auth');
  return { ok: true, session, user };
}

/**
 * Register a new customer account.
 */
export async function registerCustomer({ name, email, phone, password }) {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const users = getAll('users');
  if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    return { ok: false, error: 'An account with this email already exists.' };
  }

  const passwordHash = await hashPassword(password);
  const newUser = {
    id: nextId('users', 'CUST-', 3),
    name: name.trim(),
    email: normalizedEmail,
    phone: phone.trim(),
    passwordHash,
    role: 'user',
    dlNumber: '',
    dlExpiry: '',
    kycStatus: 'pending',
    address: 'Mathura, Uttar Pradesh',
    preferredHub: 'Mathura Cantt',
    createdAt: new Date().toISOString(),
    blocked: false,
  };

  insert('users', newUser);
  const session = saveSession(newUser);
  logActivity(`New customer registered: ${newUser.name}`, newUser.name, 'user');
  return { ok: true, session, user: newUser };
}

/**
 * Update password for the currently logged-in user.
 */
export async function changePassword(userId, currentPassword, newPassword) {
  const users = getAll('users');
  const user = users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: 'User not found.' };

  const currentHash = await hashPassword(currentPassword);
  if (currentHash !== user.passwordHash) {
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const newHash = await hashPassword(newPassword);
  update('users', userId, { passwordHash: newHash });
  return { ok: true };
}

/**
 * Enforce role-based route protection.
 * Reads only the session key for the requested role so customer and admin
 * can stay signed in simultaneously in separate browser tabs.
 */
export function requireRole(role) {
  const session = getSession(role);
  const prefix = getRootPrefix();
  const currentUrl = encodeURIComponent(window.location.pathname + window.location.search);

  if (!session || session.role !== role) {
    const loginPage = role === 'admin' ? `${prefix}admin/login.html` : `${prefix}auth/login.html`;
    window.location.replace(`${loginPage}?redirect=${currentUrl}`);
    return null;
  }

  return session;
}

