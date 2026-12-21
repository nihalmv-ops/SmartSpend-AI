# SmartSpend AI — Backend API

Backend Express + MongoDB + Google OAuth 2.0 authentication service for SmartSpend AI.

---

## Tech Stack

- **Node.js** (ES Modules)
- **Express.js**
- **MongoDB & Mongoose**
- **Google Auth Library** (`google-auth-library`)
- **JWT** (`jsonwebtoken`)
- **CORS & dotenv**

---

## Installation

```bash
cd backend
npm install
```

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and configure your local values (never commit `backend/.env`):

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/smartspend_ai
GOOGLE_CLIENT_ID=YOUR_GOOGLE_CLIENT_ID
JWT_SECRET=YOUR_LONG_RANDOM_SECRET
CLIENT_URL=http://localhost:5173
PRODUCTION_CLIENT_URL=https://smart-spend-ai-livid.vercel.app
```

- `JWT_SECRET` must be at least 16 characters (use 64+ random hex bytes in production).
- `GOOGLE_CLIENT_ID` must match the Web Application OAuth Client ID configured in Google Cloud Console.

---

## MongoDB Connection

[config/db.js](./config/db.js) connects to MongoDB via `mongoose.connect(process.env.MONGO_URI)`.

- Start your local MongoDB service (`127.0.0.1:27017`) before starting the backend.
- Database credentials are never hardcoded in source files or exposed in error responses.

---

## Google OAuth Setup

1. Open **Google Cloud Console → APIs & Services → Credentials**.
2. Configure the **OAuth consent screen** (`SmartSpend AI`) with `openid`, `email`, and `profile` scopes.
3. Create an **OAuth 2.0 Client ID** (`Web application`).
4. Add **Authorized JavaScript origins** (without trailing slashes):
   - Development: `http://localhost:5173`
   - Production: `https://smart-spend-ai-livid.vercel.app`
5. Set the generated Client ID in both `backend/.env` (`GOOGLE_CLIENT_ID`) and the frontend `.env` (`VITE_GOOGLE_CLIENT_ID`).

---

## How Authentication Works

1. **Client Sign-In**: The React frontend renders the official Google Identity Services button and receives a Google `idToken`.
2. **Backend Verification (`POST /api/auth/google`)**:
   - Validates `idToken` presence.
   - Verifies signature, expiration, issuer (`accounts.google.com` / `https://accounts.google.com`), and audience (`GOOGLE_CLIENT_ID`) via `OAuth2Client.verifyIdToken`.
   - Rejects unverified emails (`email_verified !== true`).
   - Extracts user identity **strictly from the verified Google token** (never from frontend request body fields).
   - Finds or creates the MongoDB user (`User` model) without linking existing local password accounts silently.
   - Issues a signed `HS256` application JWT containing `sub` (MongoDB user ID), `tokenVersion`, `issuer`, `audience`, and expiration (`7d`).
3. **Session Protection (`middleware/authMiddleware.js`)**:
   - Reads `Authorization: Bearer <token>`.
   - Verifies signature (`HS256`), issuer, audience, expiration, MongoDB user existence, and `tokenVersion`.
   - Attaches `req.userId` and `req.user` to the request.
4. **Logout Revocation (`POST /api/auth/logout`)**:
   - Increments `user.tokenVersion` in MongoDB so previously issued JWTs cannot be reused after logout.

### Token Storage & Security Notes

- The frontend currently stores the signed application JWT in `localStorage` (`smartspend_token`) and sends it via the `Authorization: Bearer` header in [src/services/api.js](../src/services/api.js).
- **Security consideration**: `localStorage` is accessible to same-origin JavaScript if an XSS vulnerability occurs. Keeping strict input validation, zero unsafe HTML rendering, short JWT lifetimes, and server-side `tokenVersion` revocation minimizes exposure. Future hardening can migrate the session token to `HttpOnly; Secure; SameSite` cookies if desired.

---

## Running the Backend

```bash
cd backend
npm run dev
```

Or production start:

```bash
npm start
```

---

## API Endpoints & Testing Protected Routes

### Health Check

```bash
curl http://localhost:5000/api/health
```

### Google Login

```bash
curl -X POST http://localhost:5000/api/auth/google \
  -H "Content-Type: application/json" \
  -d '{"idToken":"<GOOGLE_ID_TOKEN>"}'
```

### Protected Profile Check (`GET /api/auth/me`)

Without token (returns `401`):

```bash
curl http://localhost:5000/api/auth/me
```

With valid JWT (returns `200`):

```bash
curl http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <APPLICATION_JWT>"
```

### Logout & Session Revocation (`POST /api/auth/logout`)

```bash
curl -X POST http://localhost:5000/api/auth/logout \
  -H "Authorization: Bearer <APPLICATION_JWT>"
```

---

## Running Automated Security Tests

```bash
cd backend
npm test
```
