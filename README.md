# Today

A keyboard-first Kanban to-do app for Mac that respects how you actually think about work.

**[Try it in your browser](https://today.sandemalabs.com/app/)** · [Website](https://today.sandemalabs.com) · [Download](../../releases/latest)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/app-dark.png">
  <img src="docs/assets/app-light.png" alt="Today's window: three tasks planned for today with time estimates, this week's list under it, and monthly goals across the top." width="800">
</picture>

The browser demo is the same code as the Mac app. It keeps its board in the browser instead of a file.

![Today App](https://img.shields.io/badge/platform-macOS-lightgrey) ![Electron](https://img.shields.io/badge/electron-28.0.0-blue) ![Version](https://img.shields.io/badge/version-2.1.0-green)

## Philosophy

Most to-do apps fail because they treat all tasks equally. But that's not how our brains work.

**Today** is built around a simple truth: you don't need to see everything at once. You need to see what matters *right now*.

### The Three-Bracket System

Your tasks live in three mental spaces:

1. **This Week** — What you're committed to accomplishing this week. Not a backlog. Not "someday." This week.

2. **Today** — The tasks you've pulled from your week into today's focus. This is your battlefield.

3. **Done** — Completed work. Visible proof of progress. After 7 days a task moves to a dated log in `today-archive.md`.

Plus **Monthly Goals** always visible at the top — your north star that keeps daily tasks aligned with bigger objectives.

### Why This Works

- **No infinite backlogs** — If it's not happening this week, it doesn't belong here
- **Daily intention-setting** — Each morning, pull tasks from "This Week" into "Today"
- **Visible progress** — Done items show *when* you completed them
- **Plain text storage** — Your tasks live in a `today.md` file you control, editable anywhere

## Features

- **Guided setup** — Choose where your tasks file lives on first launch (Obsidian vault, iCloud, anywhere)
- **Keyboard-first** — Vim-style navigation, shortcuts for everything
- **Time estimates** — End a task with `2h` or `30m` and each lane adds up what you have planned
- **Ghost Capture** — Global hotkey (`Cmd+Option+N`) to capture tasks from anywhere
- **Focus Mode** — One task fills the window with a 25-minute timer that keeps time while the window is hidden
- **Standup report** — One shortcut copies what you finished and what is on today
- **Task linking** — Connect related tasks across lanes
- **Search** — Fuzzy search across all tasks and notes with `/`
- **Maybe Someday** — A collapsed lane for things that are not this week
- **Daily carryover** — Prompts you each morning to review yesterday's unfinished tasks
- **Weekly review** — Summary of the week, with one button to file Done in the archive
- **An archive, not a shredder** — Finished work is kept by day in `today-archive.md`
- **Native Mac feel** — Dark mode, traffic light positioning, minimal design
- **Plain Markdown backend** — Edit your tasks in any text editor; the app picks up the change
- **Tactile sounds** — Subtle audio feedback

## Getting Started

### Option 1: Download a Release

If you just want to install the app, go to [Releases](../../releases) and download:

- `Today-<version>.dmg` — recommended for most people
- `Today-<version>-mac.zip` — use this only if you specifically want the zipped app bundle instead of the installer disk image

#### Recommended install steps (`.dmg`)

1. Download the latest `Today-<version>.dmg`
2. Open the DMG
3. Drag **Today.app** into **Applications**
4. Open **Applications** and launch **Today**
5. If macOS warns that the app is from an unidentified developer, right-click **Today.app** and choose **Open**, then click **Open** again

#### If you downloaded the `.zip` instead

1. Download `Today-<version>-mac.zip`
2. Unzip it
3. Move **Today.app** into **Applications**
4. Launch it from **Applications**
5. If macOS blocks the first launch, right-click **Today.app** and choose **Open**

### Option 2: Build from Source

```bash
git clone https://github.com/thatSandemaboy/today-mac.git
cd today-mac
npm install
npm start
```

To build installable release files yourself:

```bash
npm run build
```

This creates macOS release files such as:

- `.dmg` installer
- `.zip` app archive

### First Run

On first launch, Today guides you through a quick setup:

1. **Choose a location** for your `today.md` file — pick any folder (your Obsidian vault, iCloud Drive, Dropbox, or use the default `~/.today/`)
2. **Add your first task** — or skip to start with an empty board

Your choice is saved in `~/.today/settings.json`. If the file is ever moved or deleted, setup will re-appear so you can pick a new location.

## Keyboard Shortcuts

Press `?` in the app for this list.

### Navigation
| Key | Action |
|-----|--------|
| `j` / `↓` | Move down |
| `k` / `↑` | Move up |
| `l` / `→` | Move task right: This Week → Today → Done |
| `h` / `←` | Move task left: Done → Today → This Week → Maybe Someday |
| `Shift+J` / `Shift+K` | Reorder task within its lane |
| `1` `2` `3` `4` | Jump to Today, This Week, Done, Maybe Someday |

### Task Management
| Key | Action |
|-----|--------|
| `a` | Add task to current lane |
| `Enter` | Edit selected task (while editing: save and start the next one) |
| `Tab` | Show notes, goal and links (while editing: save and edit notes) |
| `Backspace` | Delete task |
| `Space` | Start or stop a 25-minute timer on the task |
| `s` or `z` | Snooze a Today task until tomorrow |
| `x` | Send a Done task back to Today |
| `u` / `Cmd+Z` | Undo |

### Features
| Key | Action |
|-----|--------|
| `/` or `Cmd+F` | Search tasks |
| `f` or `Cmd+.` | Focus mode (single task + timer) |
| `Cmd+M` | Link mode (connect related tasks) |
| `Cmd+N` | New task in This Week |
| `Cmd+T` | New task in Today |
| `Cmd+Shift+M` | Add a monthly goal |
| `Cmd+R` | Weekly review |
| `Cmd+Shift+C` | Copy standup report |
| `Cmd+E` | Open `today.md` in your default editor |
| `Cmd+,` | Settings |
| `Cmd+Shift+Space` | Quick capture from any app (brings Today to the front) |
| `Cmd+Option+N` | Ghost capture from any app (floating input) |
| `?` | Show all shortcuts |

## Data Storage

### Settings

App settings live at `~/.today/settings.json`:

```json
{
  "tasksFilePath": "/Users/you/Documents/today.md",
  "setupComplete": true
}
```

### Task File

Your tasks are stored as plain Markdown at the location you chose during setup:

```markdown
# Monthly Goals
- Ship the new feature
- Exercise 3x per week

# This Week
- Review pull requests
- Prepare presentation
  > Add slides for Q3 metrics
  Goal: Ship the new feature

# Today
- Morning standup
- Fix login bug 2h

# Done
- ~~Update documentation~~ *2h ago*
- ~~Deploy to staging~~ *yesterday*

# Maybe Someday
- Learn Rust
```

### Task Syntax
| Syntax | Meaning |
|--------|---------|
| `- Task name` | Basic task |
| `- Task name 2h` | Task with time estimate (`30m`, `1h30m` and `1.5h` also work) |
| `  > Note text` | Task notes (indented, on next line) |
| `  Goal: Goal name` | Linked to a monthly goal |
| `- ~~Task name~~ *time*` | Completed task with timestamp |

The app also writes a few indented lines of its own under each task (`ID:`, `Created:`, `Completed:`, `Snoozed:`, `Related:`). You can leave them out when you add a task by hand.

Anything in the file that the app does not own is left alone: text above the first section, such as Obsidian front matter, and whole sections under any other `# Heading`.

### Archive

Finished tasks stay in Done for a week. After that, or when you archive from the weekly review, they move to `today-archive.md` in the same folder:

```markdown
# Archive

## 2026-03-03
- Update documentation

## 2026-03-02
- Deploy to staging
  > Went out without a rollback
  Goal: Ship the new feature
```

A task is removed from the board only after the archive has been written.

## Development

```bash
npm start          # Run the app
npm test           # Test the file format (no install needed, Node 18+)
npm run smoke      # Start the real app against a throwaway folder and check it reads and writes
npm run build      # Package for macOS (.dmg + .zip)
npm run pack       # Unpacked build (faster, for testing)
npm run build:site # Copy the app into docs/app for the website's live demo
```

Every pull request runs the tests on Linux, then starts and packages the app on macOS. Pushing a tag such as `v2.1.0` builds the installers and attaches them to a draft release.

### Project Structure

```
today-mac/
├── main.js              # Electron main process (settings, IPC, file I/O)
├── preload.js           # The bridge between the window and main.js
├── index.html           # Main window (UI + renderer logic)
├── ghost.html           # Ghost capture floating window
├── lib/today-core.js    # The file format: parse, write, estimates, search, archive
├── test/                # Tests for lib/today-core.js
├── scripts/             # Site build and the smoke test
└── docs/                # The website (today.sandemalabs.com)
```

With no desktop bridge present, `index.html` runs as the website's demo and keeps its board in `localStorage`. That is the only difference between the demo and the app.

## License

MIT

---

*Built for people who think in weeks, work in days, and ship in hours.*
