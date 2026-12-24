// End-to-end check of the real app: `npm run smoke` (CI runs it on macOS).
//
// Starts Today against a throwaway home folder, then checks the things that
// only a running app can prove: the window can reach the desktop bridge, it
// shows what is in today.md, an edit lands in the file, and old finished
// tasks are filed in today-archive.md.

const fs = require('fs');
const os = require('os');
const path = require('path');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'today-smoke-'));
process.env.HOME = home;
process.env.USERPROFILE = home;

const notes = path.join(home, 'notes');
const tasksFile = path.join(notes, 'today.md');
const archiveFile = path.join(notes, 'today-archive.md');
fs.mkdirSync(path.join(home, '.today'), { recursive: true });
fs.mkdirSync(notes, { recursive: true });
fs.writeFileSync(path.join(home, '.today', 'settings.json'), JSON.stringify({
  tasksFilePath: tasksFile,
  setupComplete: true,
  openAtLogin: false
}));
const longAgo = new Date(Date.now() - 10 * 86400000).toISOString();
fs.writeFileSync(tasksFile, `---
kept: yes
---

# Monthly Goals
- Ship it

# This Week
- Plan the launch 1h

# Today
- Write the tests 30m

# Done
- ~~Old finished thing~~ *1w ago*
  Completed: ${longAgo}

# Scratchpad
mine, not the app's
`);

const { app } = require('electron');
app.setPath('userData', path.join(home, 'userData'));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const failures = [];
function check(name, ok, detail) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok || detail == null ? '' : ` (${detail})`}`);
  if (!ok) failures.push(name);
}

const timeout = setTimeout(() => {
  console.log('FAIL timed out after 60s');
  app.exit(1);
}, 60000);

app.on('browser-window-created', (event, win) => {
  win.webContents.once('did-finish-load', async () => {
    if (!win.webContents.getURL().endsWith('index.html')) return;
    try {
      const run = (code) => win.webContents.executeJavaScript(code);
      await sleep(1500);

      check('window can reach the desktop bridge', await run('typeof window.todayAPI') === 'object');
      check('not running as the browser demo', await run('isWebDemo') === false);
      check('shows the tasks in today.md',
        JSON.stringify(await run('state.tasks.today.map(t => t.text)')) === '["Write the tests 30m"]');
      check('adds up the time planned', await run('document.getElementById("todayEstimate").textContent') === '30m planned');

      const archive = fs.existsSync(archiveFile) ? fs.readFileSync(archiveFile, 'utf8') : '';
      check('old finished task is filed in today-archive.md', archive.includes('- Old finished thing'), archive);
      check('and has left the board', await run('state.tasks.done.length') === 0);

      await run(`state.tasks.today.unshift(createTask({ text: 'Added by the smoke test' })); saveState(); renderAll();`);
      await sleep(500);
      const saved = fs.readFileSync(tasksFile, 'utf8');
      check('an edit is written to today.md', saved.includes('- Added by the smoke test'));
      check('front matter is kept', saved.startsWith('---\nkept: yes\n---\n'));
      check('a section the app does not own is kept', saved.includes("# Scratchpad\nmine, not the app's"));

      fs.writeFileSync(tasksFile, saved.replace('Added by the smoke test', 'Edited outside the app'));
      await sleep(1500);
      check('an edit made outside the app shows up',
        (await run('state.tasks.today.map(t => t.text)')).includes('Edited outside the app'));
    } catch (e) {
      check('smoke test ran', false, e.message);
    }
    clearTimeout(timeout);
    console.log(failures.length ? `\n${failures.length} failed` : '\nall passed');
    app.exit(failures.length ? 1 : 0);
  });
});

require('../main.js');
