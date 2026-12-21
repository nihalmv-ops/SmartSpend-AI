// SmartSpend AI - Backend Google OAuth Configuration

import { OAuth2Client } from 'google-auth-library';

const VALID_GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

export const getGoogleClientId = () => process.env.GOOGLE_CLIENT_ID || '';

export const isGoogleOAuthConfigured = () => {
  const clientId = getGoogleClientId();
  return Boolean(clientId && clientId !== 'YOUR_GOOGLE_CLIENT_ID');
};

export const createGoogleOAuthClient = () => {
  const clientId = getGoogleClientId();
  if (!clientId || clientId === 'YOUR_GOOGLE_CLIENT_ID') {
    throw new Error('GOOGLE_CLIENT_ID is not configured in environment variables');
  }
  return new OAuth2Client(clientId);
};

export const verifyGoogleIdToken = async (idToken) => {
  const clientId = getGoogleClientId();
  if (!clientId || clientId === 'YOUR_GOOGLE_CLIENT_ID') {
    throw new Error('GOOGLE_CLIENT_ID is not configured in environment variables');
  }

  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({
    idToken,
    audience: clientId,
  });

  const payload = ticket.getPayload();
  if (!payload || !VALID_GOOGLE_ISSUERS.includes(payload.iss) || payload.aud !== clientId) {
    throw new Error('Invalid Google ID token payload');
  }

  return payload;
};
