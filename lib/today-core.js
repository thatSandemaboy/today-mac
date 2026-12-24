// Today's file format and the pure logic around it.
//
// Loaded three ways: by the window (index.html, as window.TodayCore), by the
// main process (archive writes) and by the tests. Nothing in here touches the
// DOM, the disk or the clock without being handed it, so it can be tested.

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TodayCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SECTION_TITLES = {
    goals: 'Monthly Goals',
    week: 'This Week',
    today: 'Today',
    done: 'Done',
    someday: 'Maybe Someday'
  };
  const TASK_COLUMNS = ['week', 'today', 'done', 'someday'];
  const SECTION_BY_HEADING = {};
  Object.keys(SECTION_TITLES).forEach((key) => {
    SECTION_BY_HEADING['# ' + SECTION_TITLES[key]] = key;
  });

  const MINUTE = 60000;
  const HOUR = 3600000;
  const DAY = 86400000;
  const WEEK = 604800000;

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function parseTimestamp(value) {
    if (!value) return null;
    const timestamp = Date.parse(value);
    return Number.isFinite(timestamp) ? timestamp : null;
  }

  function serializeTimestamp(timestamp) {
    return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
  }

  // Collapse newlines and tabs so a stray paste in a task or its notes can't
  // split one task into several on the next parse.
  function sanitizeLine(str) {
    return String(str == null ? '' : str).replace(/[\r\n\t]+/g, ' ').trim();
  }

  function formatRelativeTime(timestamp, now) {
    if (!timestamp) return '';
    const diff = (now == null ? Date.now() : now) - timestamp;
    const minutes = Math.floor(diff / MINUTE);
    const hours = Math.floor(diff / HOUR);
    const days = Math.floor(diff / DAY);

    if (minutes < 1) return 'just now';
    if (minutes < 60) return minutes + 'm ago';
    if (hours < 24) return hours + 'h ago';
    if (days === 1) return 'yesterday';
    if (days < 7) return days + 'd ago';
    return Math.floor(days / 7) + 'w ago';
  }

  // The "*2h ago*" suffix on a Done line. Only used when the line has no
  // exact "Completed:" stamp under it, such as one typed by hand.
  function parseRelativeTime(timeStr, now) {
    const base = now == null ? Date.now() : now;
    if (timeStr === 'just now') return base;
    const match = /^(\d+)([mhdw])\s*ago$/.exec(timeStr);
    if (match) {
      const unit = { m: MINUTE, h: HOUR, d: DAY, w: WEEK }[match[2]];
      return base - parseInt(match[1], 10) * unit;
    }
    return base - DAY;
  }

  function createTask(overrides) {
    const o = overrides || {};
    const has = (key) => Object.prototype.hasOwnProperty.call(o, key);
    return {
      id: o.id || generateId(),
      text: o.text || '',
      createdAt: has('createdAt') ? o.createdAt : Date.now(),
      notes: o.notes || '',
      goalId: o.goalId == null ? null : o.goalId,
      links: o.links ? o.links.slice() : [],
      editing: o.editing || false,
      _justCreated: o._justCreated || false,
      snoozedUntil: o.snoozedUntil == null ? null : o.snoozedUntil,
      completedAt: has('completedAt') ? o.completedAt : null
    };
  }

  // Parse a today.md file.
  //
  // Anything the app doesn't own is kept instead of dropped: text above the
  // first section (`preamble`, where Obsidian front matter lives) and whole
  // sections under a heading the app doesn't know (`extra`). Both are written
  // back untouched by stateToMarkdown.
  function parseMarkdown(content, options) {
    const now = options && options.now != null ? options.now : Date.now();
    const lines = String(content == null ? '' : content).replace(/\r\n/g, '\n').split('\n');
    const result = {
      monthlyGoals: [],
      tasks: { week: [], today: [], done: [], someday: [] },
      preamble: '',
      extra: ''
    };

    const preamble = [];
    const extra = [];
    let section = null; // a known key, 'unknown', or null before any heading
    let currentTask = null;
    let pendingGoalNames = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      if (Object.prototype.hasOwnProperty.call(SECTION_BY_HEADING, trimmed)) {
        section = SECTION_BY_HEADING[trimmed];
        currentTask = null;
        continue;
      }
      if (/^# \S/.test(line)) {
        section = 'unknown';
        currentTask = null;
        extra.push(line);
        continue;
      }
      if (section === null) {
        preamble.push(line);
        continue;
      }
      if (section === 'unknown') {
        extra.push(line);
        continue;
      }
      if (!trimmed) continue;

      if (section === 'goals') {
        if (trimmed.startsWith('- ')) {
          const text = trimmed.slice(2).trim();
          if (text) result.monthlyGoals.push({ id: generateId(), text: text });
        }
        continue;
      }

      if (trimmed.startsWith('- ')) {
        let text = trimmed.slice(2).trim();
        let completedAt = null;

        if (section === 'done') {
          const timed = /^~~(.+?)~~\s*\*(.+?)\*$/.exec(text);
          const plain = /^~~(.+?)~~$/.exec(text);
          if (timed) {
            text = timed[1];
            completedAt = parseRelativeTime(timed[2], now);
          } else if (plain) {
            text = plain[1];
          }
        }

        currentTask = createTask({ text: text, createdAt: null, completedAt: completedAt });
        result.tasks[section].push(currentTask);
        continue;
      }

      if (currentTask && /^\s{2,}/.test(line)) {
        if (trimmed.startsWith('> ')) {
          currentTask.notes = trimmed.slice(2);
        } else if (trimmed.startsWith('Goal: ')) {
          pendingGoalNames.push({ task: currentTask, name: trimmed.slice(6).trim() });
        } else if (trimmed.startsWith('Snoozed: ')) {
          currentTask.snoozedUntil = parseTimestamp(trimmed.slice(9));
        } else if (trimmed.startsWith('Related: ')) {
          currentTask.links = trimmed.slice(9).split(',').map((s) => s.trim()).filter(Boolean);
        } else if (trimmed.startsWith('ID: ')) {
          currentTask.id = trimmed.slice(4).trim() || currentTask.id;
        } else if (trimmed.startsWith('Created: ')) {
          currentTask.createdAt = parseTimestamp(trimmed.slice(9));
        } else if (trimmed.startsWith('Completed: ')) {
          const exact = parseTimestamp(trimmed.slice(11));
          if (exact) currentTask.completedAt = exact;
        }
      }
    }

    // Goals are matched by name once the whole file is read, so the Monthly
    // Goals section doesn't have to come first.
    pendingGoalNames.forEach((entry) => {
      const goal = result.monthlyGoals.find((g) => g.text === entry.name);
      if (goal) entry.task.goalId = goal.id;
    });

    result.preamble = trimBlankEdges(preamble).join('\n');
    result.extra = trimBlankEdges(extra).join('\n');
    return result;
  }

  function trimBlankEdges(lines) {
    let start = 0;
    let end = lines.length;
    while (start < end && !lines[start].trim()) start++;
    while (end > start && !lines[end - 1].trim()) end--;
    return lines.slice(start, end);
  }

  function taskLines(task, column, goals, now) {
    let md = '';
    if (column === 'done') {
      const timeStr = task.completedAt ? formatRelativeTime(task.completedAt, now) : '';
      md += '- ~~' + sanitizeLine(task.text) + '~~' + (timeStr ? ' *' + timeStr + '*' : '') + '\n';
    } else {
      md += '- ' + sanitizeLine(task.text) + '\n';
    }
    md += '  ID: ' + task.id + '\n';
    if (task.createdAt) md += '  Created: ' + serializeTimestamp(task.createdAt) + '\n';
    if (column === 'done' && task.completedAt) {
      md += '  Completed: ' + serializeTimestamp(task.completedAt) + '\n';
    }
    if (task.notes) md += '  > ' + sanitizeLine(task.notes) + '\n';
    if (task.goalId) {
      const goal = goals.find((g) => g.id === task.goalId);
      if (goal) md += '  Goal: ' + sanitizeLine(goal.text) + '\n';
    }
    if (task.snoozedUntil && (column === 'week' || column === 'today')) {
      md += '  Snoozed: ' + serializeTimestamp(task.snoozedUntil) + '\n';
    }
    if (task.links && task.links.length > 0) md += '  Related: ' + task.links.join(', ') + '\n';
    return md;
  }

  function stateToMarkdown(state, options) {
    const now = options && options.now != null ? options.now : Date.now();
    const goals = state.monthlyGoals || [];
    let md = '';

    if (state.preamble) md += state.preamble + '\n\n';

    md += '# ' + SECTION_TITLES.goals + '\n';
    goals.forEach((goal) => {
      md += '- ' + sanitizeLine(goal.text) + '\n';
    });

    ['week', 'today', 'done', 'someday'].forEach((column) => {
      md += '\n# ' + SECTION_TITLES[column] + '\n';
      (state.tasks[column] || []).forEach((task) => {
        md += taskLines(task, column, goals, now);
      });
    });

    if (state.extra) md += '\n' + state.extra + '\n';
    return md;
  }

  // "Fix login bug 2h", "Write tests 30m", "Plan launch 1h30m", "Review 1.5h".
  // The estimate is the last word of the task; the stored text keeps it.
  function parseEstimate(text) {
    const match = /^(.*\S)\s+(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m)?$/.exec(String(text || '').trim());
    if (!match || (match[2] == null && match[3] == null)) return null;
    const minutes = Math.round(parseFloat(match[2] || '0') * 60) + parseInt(match[3] || '0', 10);
    if (!minutes) return null;
    return { text: match[1], minutes: minutes };
  }

  function formatMinutes(minutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h && m) return h + 'h ' + m + 'm';
    if (h) return h + 'h';
    return m + 'm';
  }

  function sumEstimates(tasks) {
    return (tasks || []).reduce((total, task) => {
      if (task.snoozedUntil) return total;
      const estimate = parseEstimate(task.text);
      return total + (estimate ? estimate.minutes : 0);
    }, 0);
  }

  // Score how well `query` matches `text`, or null if it doesn't. A straight
  // substring wins; otherwise the letters have to appear in order, and
  // matches at the start of words or in a run score higher.
  function fuzzyScore(query, text) {
    const q = String(query || '').toLowerCase().replace(/\s+/g, '');
    const t = String(text || '').toLowerCase();
    if (!q) return null;

    const direct = t.indexOf(String(query).toLowerCase().trim());
    if (direct !== -1) return 1000 - Math.min(direct, 200);

    let score = 0;
    let qi = 0;
    let run = 0;
    let first = -1;
    for (let ti = 0; ti < t.length && qi < q.length; ti++) {
      if (t[ti] === q[qi]) {
        if (first === -1) first = ti;
        run++;
        score += 2 + run * 3;
        if (ti === 0 || /[\s\-_/.]/.test(t[ti - 1])) score += 8;
        qi++;
      } else {
        run = 0;
      }
    }
    if (qi < q.length) return null;
    return Math.max(1, score - Math.min(first, 30));
  }

  function localDateKey(timestamp) {
    const d = new Date(timestamp);
    const pad = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  // Split Done into what stays on the board and what is old enough to file.
  function splitArchivable(doneTasks, now, maxAgeMs) {
    const cutoff = now - (maxAgeMs == null ? WEEK : maxAgeMs);
    const keep = [];
    const archive = [];
    (doneTasks || []).forEach((task) => {
      if (task.completedAt && task.completedAt <= cutoff) archive.push(task);
      else keep.push(task);
    });
    return { keep: keep, archive: archive };
  }

  // Add finished tasks to the text of today-archive.md and return the new
  // text. Tasks are filed under the day they were finished, newest day
  // first, so the file reads as a log of what got done.
  function appendToArchive(existing, tasks, options) {
    const now = options && options.now != null ? options.now : Date.now();
    const goals = (options && options.goals) || [];
    const header = '# Archive';
    const days = [];
    const byDay = {};
    let intro = [];
    let current = null;

    String(existing || '').replace(/\r\n/g, '\n').split('\n').forEach((line) => {
      const heading = /^## (\d{4}-\d{2}-\d{2})\s*$/.exec(line);
      if (heading) {
        current = heading[1];
        if (!byDay[current]) {
          byDay[current] = [];
          days.push(current);
        }
      } else if (current) {
        byDay[current].push(line);
      } else if (line.trim() !== header) {
        intro.push(line);
      }
    });

    (tasks || []).forEach((task) => {
      const day = localDateKey(task.completedAt || now);
      if (!byDay[day]) {
        byDay[day] = [];
        days.push(day);
      }
      const block = ['- ' + sanitizeLine(task.text)];
      if (task.notes) block.push('  > ' + sanitizeLine(task.notes));
      const goal = task.goalId ? goals.find((g) => g.id === task.goalId) : null;
      if (goal) block.push('  Goal: ' + sanitizeLine(goal.text));
      // Newest first within the day too.
      byDay[day] = block.concat(trimBlankEdges(byDay[day]));
    });

    days.sort().reverse();
    intro = trimBlankEdges(intro);

    let out = header + '\n';
    if (intro.length) out += '\n' + intro.join('\n') + '\n';
    days.forEach((day) => {
      const body = trimBlankEdges(byDay[day]);
      if (!body.length) return;
      out += '\n## ' + day + '\n' + body.join('\n') + '\n';
    });
    return out;
  }

  return {
    SECTION_TITLES: SECTION_TITLES,
    TASK_COLUMNS: TASK_COLUMNS,
    generateId: generateId,
    parseTimestamp: parseTimestamp,
    serializeTimestamp: serializeTimestamp,
    sanitizeLine: sanitizeLine,
    formatRelativeTime: formatRelativeTime,
    parseRelativeTime: parseRelativeTime,
    createTask: createTask,
    parseMarkdown: parseMarkdown,
    stateToMarkdown: stateToMarkdown,
    parseEstimate: parseEstimate,
    formatMinutes: formatMinutes,
    sumEstimates: sumEstimates,
    fuzzyScore: fuzzyScore,
    localDateKey: localDateKey,
    splitArchivable: splitArchivable,
    appendToArchive: appendToArchive
  };
});
