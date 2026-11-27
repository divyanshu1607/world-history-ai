# Historical Archives - Review and Fix Report

## Reviewed from the uploaded ZIP

The supplied project contains the Express/Mongoose backend, Gemini AI service, auth/chat/user routes, HTML/CSS/JavaScript frontend, package manifest and lockfile. It did not contain the live Render environment values, a `.env` file, Render runtime logs or GitHub credentials, so external services and production delivery cannot be verified from the archive alone.

## Findings addressed in this build

1. **Likely Render Free email failure:** the password-reset implementation used Gmail SMTP on port 587. Render documents that Free web services block outbound SMTP on ports 25, 465 and 587. The reset-mailer now prefers the Resend HTTP API over HTTPS when `RESEND_API_KEY` is configured, while keeping SMTP as an optional fallback for local development or hosting that allows SMTP.
2. **Misleading environment template:** `.env.example` and `README.md` described OpenAI variables even though the running chatbot service uses Google Gemini. They now document the actual Gemini and Resend configuration.
3. **Runtime version mismatch:** the manifest said Node 18+, while the installed `@google/genai` package in the lockfile requires Node 22+. The project now declares Node 22+.
4. **Expected logged-out 401:** `/api/auth/me` used mandatory authentication, so a normal signed-out visit showed a red 401 in the browser console. It now uses optional authentication and returns `user: null` for a signed-out visitor.
5. **Reset-token handling:** new reset links put the one-time token in the URL fragment (`#resetToken=...`) rather than the query string. The frontend still accepts older query-string reset links. Tokens are stored hashed, expire after 15 minutes, and are consumed atomically during reset.
6. **Password controls:** styling for show/hide password controls and the forgot-password link was missing and has been added.
7. **Deployment diagnostics:** added `/api/health`, clearer server-side email provider diagnostics, JSON responses for unknown API routes, and a `npm run check` static validation command.
8. **Gemini metadata/branding:** the saved model metadata now refers to `GEMINI_MODEL`, and the system prompt/server startup message use Historical Archives branding.

## Validation performed

- JavaScript syntax checks passed for project JavaScript files.
- `npm run check` equivalent (`node scripts/check-project.js`) passed: 24 JavaScript files parsed, key HTML element IDs found, auth routes found and environment template keys found.
- Relative local `require()` imports were checked; no unresolved local imports were found.
- A full `npm ci` / live database, Gemini and email integration test could not be completed in this execution environment. Do not interpret static checks as proof that external credentials are valid.

## Required step after extraction

Add a real `RESEND_API_KEY` to the Render environment. For initial Resend testing, `onboarding@resend.dev` is the default sender and can only deliver to the email associated with the Resend account. To deliver to other recipients, verify a sending domain with Resend and set `EMAIL_FROM` to an address on that domain.
