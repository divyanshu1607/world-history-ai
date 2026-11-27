const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const jsFiles = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(fullPath);
    else if (entry.isFile() && entry.name.endsWith('.js')) jsFiles.push(fullPath);
  }
}

for (const folder of ['config', 'controllers', 'middleware', 'models', 'routes', 'services', 'public/js', 'scripts']) {
  walk(path.join(root, folder));
}
jsFiles.push(path.join(root, 'server.js'));

for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout);
    process.exit(result.status || 1);
  }
}

const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'public/js/app.js'), 'utf8');
const authRoutes = fs.readFileSync(path.join(root, 'routes/authRoutes.js'), 'utf8');
const expectedIds = [
  'authScreen', 'authForm', 'authEmail', 'authPassword', 'togglePassword',
  'forgotPasswordBtn', 'confirmPasswordField', 'confirmPassword', 'app',
  'profileName', 'profileEmail', 'avatar', 'conversationList', 'messageInput',
  'sendBtn', 'modal', 'modalBody', 'toast',
];

for (const id of expectedIds) {
  if (!html.includes(`id="${id}"`)) {
    throw new Error(`Missing required HTML element: #${id}`);
  }
}

for (const route of ['/register', '/login', '/forgot-password', '/reset-password', '/logout', '/me']) {
  if (!authRoutes.includes(`"${route}"`)) {
    throw new Error(`Missing authentication route: ${route}`);
  }
}

if (!app.includes('hashParams.get("resetToken")')) {
  throw new Error('The frontend is missing reset-token URL fragment handling.');
}

const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
for (const key of ['MONGODB_URI', 'JWT_SECRET', 'GEMINI_API_KEY', 'FRONTEND_URL', 'RESEND_API_KEY']) {
  if (!envExample.includes(`${key}=`)) throw new Error(`Missing ${key} in .env.example`);
}

console.log(`Project check passed: ${jsFiles.length} JavaScript files parsed; key frontend, auth-route and environment checks passed.`);
