# Deploy Historical Archives to GitHub and Render

## Before pushing

- Keep `.env` out of Git. It is ignored by `.gitignore`.
- Do not include `node_modules` in the repository.
- The project requires Node.js 22 or newer.

## Git commands

Run these from the project root in VS Code:

```bash
git status
git add .
git commit -m "Fix Historical Archives and password reset"
git push origin main
```

If your active branch is not `main`, check it with `git branch --show-current` and push that branch instead. If `origin` is not configured, set it to your existing GitHub repository URL before pushing:

```bash
git remote -v
git remote set-url origin https://github.com/YOUR-USERNAME/world-history-ai.git
```

## Render settings

In the Render Web Service settings use:

- Build Command: `npm ci`
- Start Command: `npm start`
- Node version: 22 or newer (the package engine field requests this)

If Render is connected to the GitHub branch, pushing the commit should start an automatic deploy. Otherwise use Manual Deploy and select the latest commit.

## Required Render environment variables

```env
NODE_ENV=production
MONGODB_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_new_random_secret_at_least_32_characters
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
FRONTEND_URL=https://YOUR-RENDER-SERVICE.onrender.com
RESEND_API_KEY=your_resend_api_key
EMAIL_FROM=Historical Archives <onboarding@resend.dev>
```

Do not set `PORT` on Render; Render injects it. The `SMTP_*` variables can remain present, but the application prefers Resend whenever `RESEND_API_KEY` is set.

## Password-reset email provider

Render Free blocks outbound SMTP on ports 25, 465 and 587. This is why Gmail SMTP can time out from a Free web service. This build uses the Resend HTTPS API (port 443) when `RESEND_API_KEY` is configured.

For initial Resend testing, create an API key and use `onboarding@resend.dev` as the sender. Resend's test sender is restricted to the email address associated with your Resend account. To deliver to other recipients, verify a domain in Resend and set `EMAIL_FROM` to a sender on that verified domain.

## Post-deploy checks

1. Open `https://YOUR-RENDER-SERVICE.onrender.com/api/health`. Expected JSON includes `"status":"ok"` and `"database":"connected"`.
2. Register a test account, then sign out and sign in.
3. Test a regular history question and check that the assistant responds.
4. Open Forgot Password and request a reset for an account email permitted by your Resend sender.
5. Open the email, set a new password, then sign in with the new password.
6. Check Render Logs if any step fails. The updated server logs include the password-mail provider code without printing secrets.
