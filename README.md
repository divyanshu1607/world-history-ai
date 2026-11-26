# World History AI

A full-stack historical chatbot built with Node.js, Express, MongoDB/Mongoose, and the OpenAI API. The frontend is plain HTML/CSS/JavaScript and is served by Express.

## Features

- Register, log in, log out, and manage a profile
- Password hashing with bcryptjs and JWT in an HttpOnly cookie
- Private conversation history stored in MongoDB
- Create, open, rename, search, and delete conversations
- AI answers with conversation context and answer modes (balanced, short, detailed, learning)
- Timeline, comparison, and multiple-choice quiz tools
- Markdown-rendered assistant responses, copy, TXT export, responsive layout, dark/light appearance
- Rate limiting, Helmet security headers, input length checks, and ownership checks

## Requirements

- Node.js 18.17+ (Node 20 LTS recommended)
- MongoDB local service or MongoDB Atlas database
- OpenAI API key

## Setup

1. Extract the project ZIP and open the `world-history-ai` directory in a terminal.
2. Install packages:

   ```bash
   npm install
   ```

3. Create your environment file:

   **Windows PowerShell**
   ```powershell
   Copy-Item .env.example .env
   ```

   **Windows CMD**
   ```cmd
   copy .env.example .env
   ```

   **macOS/Linux**
   ```bash
   cp .env.example .env
   ```

4. Edit `.env`:
   - `MONGODB_URI`: use the local URI shown in `.env.example`, or paste your MongoDB Atlas connection string.
   - `JWT_SECRET`: replace with a long random secret (at least 32 characters).
   - `OPENAI_API_KEY`: add your API key.
   - `AI_MODEL`: choose a model available to your OpenAI API account.

5. Start MongoDB if using a local database. For Atlas, make sure your IP is allowed and the database user has access.
6. Start the server:

   ```bash
   npm run dev
   ```

   Or:

   ```bash
   npm start
   ```

7. Open **http://localhost:5000**.

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | Express port (default 5000) |
| `NODE_ENV` | Set `production` for secure cookies |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Private JWT signing secret |
| `JWT_EXPIRES_IN` | JWT expiry (default 7d) |
| `OPENAI_API_KEY` | Server-side OpenAI API key |
| `AI_MODEL` | OpenAI chat model |
| `CLIENT_URL` | Reserved for a separately hosted frontend |

## API endpoints

### Authentication
- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

### Conversations and chat
- `GET /api/chat/conversations`
- `POST /api/chat/conversations`
- `GET /api/chat/conversations/:id`
- `PUT /api/chat/conversations/:id`
- `DELETE /api/chat/conversations/:id`
- `POST /api/chat/send` — `{ "message": "...", "conversationId": "...", "mode": "normal" }`

### Messages
- `GET /api/messages/:conversationId`
- `DELETE /api/messages/:id`

### User
- `GET /api/users/profile`
- `PUT /api/users/profile`
- `PUT /api/users/change-password`

### AI tools
- `POST /api/ai/ask` — same body shape as `/api/chat/send`
- `POST /api/ai/timeline` — `{ "topic": "..." }`
- `POST /api/ai/compare` — `{ "first": "...", "second": "..." }`
- `POST /api/ai/quiz` — `{ "topic": "..." }`

## Project structure

```text
world-history-ai/
├── config/
├── controllers/
├── middleware/
├── models/
├── routes/
├── services/
├── public/
│   ├── css/style.css
│   ├── js/app.js
│   └── index.html
├── .env.example
├── .gitignore
├── package.json
├── server.js
└── README.md
```

## Important security notes before deployment

- Never commit `.env` or expose `OPENAI_API_KEY` in frontend code.
- Use a unique, strong `JWT_SECRET`.
- Use HTTPS in production. Set `NODE_ENV=production` so the authentication cookie is marked Secure.
- Configure rate limits, backups, MongoDB access controls, and monitoring for your deployment.
- The app currently uses a same-origin frontend/backend deployment. If you host the frontend separately, configure a strict CORS allowlist and cookie settings before doing so.
- AI responses can be wrong or incomplete. The app prompts the model not to invent citations; it does not independently verify every answer or automatically retrieve external source references.

## Troubleshooting

- **MongoDB connection error:** confirm MongoDB is running or verify the Atlas URI, credentials, and IP allowlist.
- **AI not configured:** add a valid `OPENAI_API_KEY` to `.env`, then restart the server.
- **Invalid model:** set `AI_MODEL` to a model enabled for your API project.
- **Port in use:** change `PORT` in `.env`.
- **Login fails after changing JWT secret:** log in again; existing cookies were signed with the previous secret.

## Notes

The project is a complete runnable baseline with real persistence and AI integration, not a static mockup. You still need to provide your own MongoDB database and OpenAI API credentials. Run it locally and test registration, chat, and ownership behavior before deployment.
