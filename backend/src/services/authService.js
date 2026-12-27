import bcrypt from 'bcryptjs';
import { createUser, findUserByEmail, findUserById } from '../models/userModel.js';

const BCRYPT_COST = 12;

export async function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function registerUser({ username, email, password }) {
  const existing = await findUserByEmail(email);
  if (existing) {
    const error = new Error('An account with that email already exists');
    error.status = 409;
    error.code = 'EMAIL_IN_USE';
    throw error;
  }

  const passwordHash = await hashPassword(password);
  return createUser({ username, email, passwordHash });
}

export async function authenticateUser({ email, password }) {
  const user = await findUserByEmail(email);
  if (!user) {
    const error = new Error('Invalid email or password');
    error.status = 401;
    error.code = 'INVALID_CREDENTIALS';
    throw error;
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    const error = new Error('Invalid email or password');
    error.status = 401;
    error.code = 'INVALID_CREDENTIALS';
    throw error;
  }

  if (!Boolean(user.email_verified)) {
    const error = new Error('Verify your email before signing in');
    error.status = 403;
    error.code = 'EMAIL_NOT_VERIFIED';
    throw error;
  }

  if (user.account_status !== 'active') {
    const error = new Error('This account is unavailable');
    error.status = 403;
    error.code = 'ACCOUNT_UNAVAILABLE';
    throw error;
  }

  return findUserById(user.id);
}
