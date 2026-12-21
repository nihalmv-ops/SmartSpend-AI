// SmartSpend AI - Authentication Security & Integration Test Suite

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { createApp } from '../server.js';
import { createGoogleAuthHandler } from '../controllers/authController.js';
import { protect, requireOwnership } from '../middleware/authMiddleware.js';

dotenv.config();

const TEST_PREFIX = 'sec_test_p2p4_';
const EMAIL_A = `${TEST_PREFIX}user_a@example.com`;
const EMAIL_B = `${TEST_PREFIX}user_b@example.com`;
const EMAIL_LOCAL = `${TEST_PREFIX}local@example.com`;
const EMAIL_UNVERIFIED = `${TEST_PREFIX}unverified@example.com`;

let server;
let baseUrl;

const request = (path, { method = 'GET', headers = {}, body } = {}) =>
  new Promise((resolve, reject) => {
    const payload = body !== undefined ? JSON.stringify(body) : null;
    const reqHeaders = { ...headers };
    if (payload !== null) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(`${baseUrl}${path}`, { method, headers: reqHeaders }, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, body: data });
        }
      });
    });

    req.on('error', reject);
    if (payload !== null) {
      req.write(payload);
    }
    req.end();
  });

const invokeMockAuth = async (mockPayload, reqBody = { idToken: 'mock-id-token' }) => {
  const handler = createGoogleAuthHandler(async () => mockPayload);
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
  };
  await handler({ body: reqBody }, res);
  return res;
};

describe('SmartSpend AI Authentication Security Tests', () => {
  before(async () => {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET === 'YOUR_LONG_RANDOM_SECRET') {
      process.env.JWT_SECRET = 'test_only_jwt_secret_minimum_32_characters_long';
    }
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smartspend_ai');
    await User.syncIndexes();
    await User.deleteMany({ email: { $regex: `^${TEST_PREFIX}` } });

    const app = createApp((appInstance) => {
      appInstance.get(
        '/api/test-protected/resource/:ownerId',
        protect,
        requireOwnership((req) => req.params.ownerId),
        (req, res) => {
          res.status(200).json({ success: true, ownerId: req.userId });
        }
      );
    });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  after(async () => {
    await User.deleteMany({ email: { $regex: `^${TEST_PREFIX}` } });
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
  });

  it('1 & 11. Rejects accessing protected API without authentication credentials', async () => {
    const meRes = await request('/api/auth/me');
    assert.equal(meRes.status, 401);
    assert.equal(meRes.body.success, false);

    const logoutRes = await request('/api/auth/logout', { method: 'POST' });
    assert.equal(logoutRes.status, 401);
    assert.equal(logoutRes.body.success, false);
  });

  it('2. Rejects invalid JWT and wrong-secret tokens', async () => {
    const badFormat = await request('/api/auth/me', {
      headers: { Authorization: 'Bearer not.a.valid.jwt' },
    });
    assert.equal(badFormat.status, 401);

    const wrongSecretToken = jwt.sign(
      { email: EMAIL_A },
      'completely_wrong_secret_key_value',
      {
        algorithm: 'HS256',
        subject: new mongoose.Types.ObjectId().toString(),
        expiresIn: '1h',
        issuer: 'smartspend-ai-api',
        audience: 'smartspend-ai-client',
      }
    );
    const badSig = await request('/api/auth/me', {
      headers: { Authorization: `Bearer ${wrongSecretToken}` },
    });
    assert.equal(badSig.status, 401);
  });

  it('3. Rejects expired JWT with 401 Unauthorized', async () => {
    const expiredToken = jwt.sign(
      { email: EMAIL_A },
      process.env.JWT_SECRET,
      {
        algorithm: 'HS256',
        subject: new mongoose.Types.ObjectId().toString(),
        expiresIn: '-10s',
        issuer: 'smartspend-ai-api',
        audience: 'smartspend-ai-client',
      }
    );

    const res = await request('/api/auth/me', {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(res.status, 401);
    assert.match(res.body.message, /expired/i);
  });

  it('5 & 6. Rejects missing and invalid Google ID tokens on POST /api/auth/google', async () => {
    const missing = await request('/api/auth/google', { method: 'POST', body: {} });
    assert.equal(missing.status, 400);

    const blank = await request('/api/auth/google', {
      method: 'POST',
      body: { idToken: '   ' },
    });
    assert.equal(blank.status, 400);

    const invalid = await request('/api/auth/google', {
      method: 'POST',
      body: { idToken: 'fake.invalid.google.token' },
    });
    assert.equal(invalid.status, 401);
  });

  it('7. Rejects Google account with unverified email', async () => {
    const res = await invokeMockAuth({
      sub: `${TEST_PREFIX}gid_unverified`,
      email: EMAIL_UNVERIFIED,
      email_verified: false,
      name: 'Unverified User',
    });
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.success, false);
  });

  it('4, 8, 9, 10, 12, 13. Enforces new user creation, repeat login idempotency, password account safety, logout revocation, and User A vs B isolation', async () => {
    const googleSubA = `${TEST_PREFIX}gid_a`;
    const firstLogin = await invokeMockAuth({
      sub: googleSubA,
      email: EMAIL_A.toUpperCase(),
      email_verified: true,
      name: 'User Alpha',
      picture: 'https://example.com/alpha.png',
    });

    assert.equal(firstLogin.statusCode, 200);
    assert.equal(firstLogin.body.success, true);
    assert.equal(firstLogin.body.user.email, EMAIL_A);
    assert.ok(firstLogin.body.token);

    const tokenA = firstLogin.body.token;
    const userAId = firstLogin.body.user.id;

    const storedUserA = await User.findById(userAId).select('+password');
    assert.equal(storedUserA.password, undefined);
    assert.equal(storedUserA.authProvider, 'google');

    const meRes = await request('/api/auth/me', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.user.id, userAId);

    const repeatLogin = await invokeMockAuth({
      sub: googleSubA,
      email: EMAIL_A,
      email_verified: true,
      name: 'User Alpha',
      picture: 'https://example.com/alpha.png',
    });
    assert.equal(repeatLogin.statusCode, 200);
    assert.equal(repeatLogin.body.user.id, userAId);
    assert.equal(await User.countDocuments({ email: EMAIL_A }), 1);

    const conflictSub = await invokeMockAuth({
      sub: `${TEST_PREFIX}gid_spoof`,
      email: EMAIL_A,
      email_verified: true,
      name: 'Spoofed User',
    });
    assert.equal(conflictSub.statusCode, 409);

    await User.create({
      name: 'Local Password User',
      email: EMAIL_LOCAL,
      authProvider: 'local',
      password: 'hashed_test_value_placeholder',
    });

    const silentLinkAttempt = await invokeMockAuth({
      sub: `${TEST_PREFIX}gid_local_takeover`,
      email: EMAIL_LOCAL,
      email_verified: true,
      name: 'Attacker Google',
    });
    assert.equal(silentLinkAttempt.statusCode, 409);

    let mongoDupError = null;
    try {
      await User.create({
        name: 'Duplicate Email Direct',
        email: EMAIL_A,
        googleId: `${TEST_PREFIX}gid_other`,
      });
    } catch (err) {
      mongoDupError = err.code;
    }
    assert.equal(mongoDupError, 11000);

    const secondUserLogin = await invokeMockAuth({
      sub: `${TEST_PREFIX}gid_b`,
      email: EMAIL_B,
      email_verified: true,
      name: 'User Beta',
    });
    assert.equal(secondUserLogin.statusCode, 200);
    const userBId = secondUserLogin.body.user.id;

    const spoofedMe = await request(`/api/auth/me?userId=${userBId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(spoofedMe.status, 200);
    assert.equal(spoofedMe.body.user.id, userAId);

    const crossUserAccess = await request(`/api/test-protected/resource/${userBId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(crossUserAccess.status, 403);

    const ownAccess = await request(`/api/test-protected/resource/${userAId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(ownAccess.status, 200);
    assert.equal(ownAccess.body.ownerId, userAId);

    const logoutRes = await request('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(logoutRes.status, 200);

    const reuseOldToken = await request('/api/auth/me', {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(reuseOldToken.status, 401);
    assert.match(reuseOldToken.body.message, /logged out|revoked/i);
  });

  it('Returns clean JSON 403 for disallowed CORS origins and 400 for malformed JSON without stack traces', async () => {
    const corsRes = await request('/api/health', {
      headers: { Origin: 'https://malicious-site.example' },
    });
    assert.equal(corsRes.status, 403);
    assert.equal(corsRes.body.success, false);
    assert.equal(corsRes.body.stack, undefined);

    const malformedRes = await new Promise((resolve, reject) => {
      const badJson = '{"idToken": ';
      const req = http.request(
        `${baseUrl}/api/auth/google`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(badJson),
          },
        },
        (res) => {
          let data = '';
          res.on('data', (c) => {
            data += c;
          });
          res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(data) }));
        }
      );
      req.on('error', reject);
      req.write(badJson);
      req.end();
    });
    assert.equal(malformedRes.status, 400);
    assert.equal(malformedRes.body.success, false);
    assert.equal(malformedRes.body.stack, undefined);
  });
});
