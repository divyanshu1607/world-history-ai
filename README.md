# Historical Archives

Historical Archives is a historical research chatbot built with Node.js, Express, MongoDB/Mongoose and Google Gemini. The Express server also serves the responsive HTML/CSS/JavaScript frontend from `public/`.

## Features

- Register, sign in, sign out and manage a profile
- Email and password validation, password visibility controls and registration password confirmation
- Password reset by a single-use token with a 15-minute expiration
- Password-reset email through Resend's HTTPS API (recommended for Render Free) or optional SMTP fallback
- Password hashes stored with bcryptjs and authentication in an HttpOnly JWT cookie
- Private conversation history stored in MongoDB
- Create, open, rename, search and delete conversations
- Gemini answers with recent conversation context and balanced, short, detailed and learning modes
- Timeline, comparison and multiple-choice quiz tools
- Markdown-rendered assistant responses, copy, TXT export, responsive layout and dark/light appearance
- Rate limiting, Helmet headers, input limits and conversation ownership checks

## Runtime requirements

- Node.js 22 or newer (the installed `@google/genai` SDK requires Node 22+)
- MongoDB Atlas or a local MongoDB instance
- Google Gemini API key
- Resend API key for password-reset email on Render Free, or an SMTP provider on a host that allows SMTP

## Local setup

1. Extract the project and open the project directory in a terminal.
2. Install dependencies:

   ```bash
   npm ci
   ```

3. Copy `.env.example` to `.env` and set `MONGODB_URI`, `JWT_SECRET` and `GEMINI_API_KEY`.
4. For password-reset emails, add `RESEND_API_KEY`. For first-time Resend testing, the sender can be `Historical Archives <onboarding@resend.dev>`; Resend's test sender is restricted to the account owner's email. To send to arbitrary users, verify a sending domain in Resend and set `EMAIL_FROM` to an address on that verified domain.
5. Start the app:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:5000`.

## Environment variables

| Variable | Required | Description |
|---|---:|---|
| `PORT` | No | Local HTTP port; hosting platforms set this automatically. |
| `NODE_ENV` | Production | Set to `production` on Render so cookies use Secure. |
| `MONGODB_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Random secret of at least 32 characters. |
| `JWT_EXPIRES_IN` | No | JWT lifetime; defaults to `7d`. |
| `GEMINI_API_KEY` | Yes | Server-side Google Gemini key. |
| `GEMINI_MODEL` | No | Defaults to `gemini-2.5-flash`. |
| `FRONTEND_URL` | Yes in production | Public HTTPS origin used in password-reset links. |
| `RESEND_API_KEY` | Recommended | Resend API key; sends via HTTPS and works on Render Free. |
| `EMAIL_FROM` | Recommended | Resend sender. Use `onboarding@resend.dev` for account-owner testing, or a sender on a verified domain. |
| `SMTP_HOST` | Optional | SMTP host for local development or paid hosting. |
| `SMTP_PORT` | Optional | SMTP port; 465 uses implicit TLS, 587 uses STARTTLS. |
| `SMTP_USER` | Optional | SMTP username. |
| `SMTP_PASS` | Optional | SMTP app password/credential. |
| `SMTP_FROM` | Optional | SMTP sender address. |

Never commit `.env` or put secrets in frontend code. `.env` is excluded by `.gitignore`.

## Render deployment

Create a Render Web Service connected to the GitHub repository. Use these settings:

- Runtime: Node
- Build command: `npm ci`
- Start command: `npm start`
- Node: 22 or newer

Set these Render environment variables:

```env
NODE_ENV=production
MONGODB_URI=your_mongodb_atlas_uri
JWT_SECRET=your_new_random_secret_at_least_32_characters
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-2.5-flash
FRONTEND_URL=https://YOUR-RENDER-SERVICE.onrender.com
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=Historical Archives <onboarding@resend.dev>
```

Do not set `PORT` manually on Render; Render injects it.

### Important: Render Free and SMTP

Render Free web services block outbound SMTP on ports 25, 465 and 587. Gmail SMTP on port 587 will therefore time out on a Free Render service even when the Gmail App Password is correct. This project supports Resend's HTTPS API so email can be sent over port 443. On a paid Render instance, SMTP on 465/587 can be used if the email provider supports it.

For Resend testing, the `onboarding@resend.dev` sender can only deliver to the email address associated with the Resend account. To email other users, add and verify your own domain in Resend and use a sender on that domain.

## Health check

Open `/api/health`. It returns the service status and MongoDB connection state. A healthy result should show `status: "ok"` and `database: "connected"`.

## Main API routes

### Authentication
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`

### Conversations and chat
- `GET /api/chat/conversations`
- `POST /api/chat/conversations`
- `GET /api/chat/conversations/:id`
- `PUT /api/chat/conversations/:id`
- `DELETE /api/chat/conversations/:id`
- `POST /api/chat/send`

### User and tools
- `GET /api/users/profile`
- `PUT /api/users/profile`
- `PUT /api/users/change-password`
- `POST /api/ai/timeline`
- `POST /api/ai/compare`
- `POST /api/ai/quiz`

## Troubleshooting

- **MongoDB disconnected:** check the Atlas URI, DB user credentials and Atlas Network Access allowlist.
- **AI not configured:** confirm `GEMINI_API_KEY` and `GEMINI_MODEL` in the hosting environment.
- **Password reset fails on Render Free:** use `RESEND_API_KEY`; Gmail SMTP on port 587 is blocked on Render Free.
- **Resend returns 401/403:** verify the API key and sender. The default sandbox sender can only send to the Resend account owner's address until a domain is verified.
- **JWT errors:** confirm `JWT_SECRET` is at least 32 characters and redeploy; existing cookies signed by an old key will need a fresh login.
