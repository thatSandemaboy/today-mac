// Builds the website's live demo: the real app, copied into docs/app/.
//
// The demo is not a second version of the app. It is the same index.html the
// Mac app loads; with no desktop bridge present it keeps its board in the
// browser's localStorage. Vercel runs this on every deploy (see vercel.json),
// so the site can never show an app that differs from the one in the repo.

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'docs', 'app');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'lib'), { recursive: true });

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace('<title>Today</title>', [
    '<title>Today for Mac: live demo</title>',
    '  <meta name="description" content="Try Today, a keyboard-first task app for Mac, in your browser.">',
    '  <link rel="icon" type="image/png" href="../assets/icon.png">'
  ].join('\n'));
fs.writeFileSync(path.join(out, 'index.html'), html);

for (const file of fs.readdirSync(path.join(root, 'lib'))) {
  if (file.endsWith('.js')) {
    fs.copyFileSync(path.join(root, 'lib', file), path.join(out, 'lib', file));
  }
}

console.log('Built docs/app from index.html');
