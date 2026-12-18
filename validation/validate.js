#!/usr/bin/env node
// Padho Bolke validation harness.
//
// One question: does our words per minute and our level agree with a teacher who
// scored the same recordings by hand?
//
// It scores every recording with the app's own app.js (see lib/load-app.js), so
// the numbers here are the numbers the app would show. With a teacher CSV it
// prints the agreement statistics; without one it prints the per-recording table
// and says plainly that it cannot compute agreement.
//
//   node validation/validate.js
//   node validation/validate.js --data validation/data --teacher validation/teacher.csv
//   node validation/validate.js --top 10 --json
const fs = require('fs');
const path = require('path');
const { loadApp } = require('./lib/load-app');
const stats = require('./lib/stats');

const DEFAULT_DATA = path.join(__dirname, 'data');
const DEFAULT_TEACHER = path.join(__dirname, 'teacher.csv');
const LEVEL_ALIASES = {
  beginner: 'beginner', शुरुआती: 'beginner', starter: 'beginner',
  letter: 'letter', अक्षर: 'letter',
  word: 'word', शब्द: 'word',
  para: 'para', paragraph: 'para', अनुच्छेद: 'para',
  story: 'story', कहानी: 'story'
};

function parseArgs(argv) {
  const args = { data: DEFAULT_DATA, teacher: DEFAULT_TEACHER, top: 5, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--data') args.data = path.resolve(argv[++i]);
    else if (a === '--teacher') args.teacher = path.resolve(argv[++i]);
    else if (a === '--top') args.top = Math.max(1, parseInt(argv[++i], 10) || 5);
    else if (a === '--json') args.json = true;
    else if (a === '--help' || a === '-h') args.help = true;
    else throw new Error('unknown argument: ' + a);
  }
  return args;
}

function readRecordings(dir) {
  if (!fs.existsSync(dir)) throw new Error('no data folder at ' + dir);
  const files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.json')).sort();
  return files.map((file) => {
    const full = path.join(dir, file);
    let rec;
    try {
      rec = JSON.parse(fs.readFileSync(full, 'utf8'));
    } catch (e) {
      throw new Error(file + ': not valid JSON (' + e.message + ')');
    }
    const id = String(rec.id || path.basename(file, '.json'));
    if (typeof rec.passage !== 'string' || !rec.passage.trim()) throw new Error(id + ': no passage');
    if (typeof rec.transcript !== 'string') throw new Error(id + ': no transcript (use "" for a silent recording)');
    const seconds = Number(rec.seconds);
    if (!isFinite(seconds) || seconds <= 0) throw new Error(id + ': seconds must be a positive number');
    return { id, file, passage: rec.passage, transcript: rec.transcript, seconds, audio: rec.audio || null };
  });
}

function splitCsvLine(line) {
  const out = [];
  let cell = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { out.push(cell); cell = ''; }
    else cell += ch;
  }
  out.push(cell);
  return out.map((c) => c.trim());
}

function readTeacherCsv(file) {
  if (!fs.existsSync(file)) return { rows: [], missing: true, file };
  const text = fs.readFileSync(file, 'utf8').replace(/^\ufeff/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  if (!lines.length) return { rows: [], missing: false, file, empty: true };
  const header = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/\s+/g, '_'));
  const find = (names) => header.findIndex((h) => names.indexOf(h) >= 0);
  const idCol = find(['id', 'recording', 'recording_id', 'file', 'audio']);
  const wcpmCol = find(['wcpm', 'teacher_wcpm', 'words_correct_per_minute', 'wpm']);
  const attemptedCol = find(['attempted', 'words_attempted', 'attempted_words']);
  const levelCol = find(['level', 'aser_level', 'teacher_level']);
  if (idCol < 0 || wcpmCol < 0) {
    throw new Error('teacher CSV needs an id column and a wcpm column; found: ' + header.join(', '));
  }
  const rows = [];
  const problems = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    const id = cells[idCol];
    if (!id) { problems.push({ line: i + 1, reason: 'no id' }); continue; }
    const wcpm = Number(cells[wcpmCol]);
    if (!isFinite(wcpm) || wcpm < 0) { problems.push({ line: i + 1, id, reason: 'wcpm is not a number' }); continue; }
    const attemptedRaw = attemptedCol >= 0 ? Number(cells[attemptedCol]) : NaN;
    const levelRaw = levelCol >= 0 ? String(cells[levelCol] || '').toLowerCase().trim() : '';
    const level = LEVEL_ALIASES[levelRaw] || null;
    rows.push({
      id,
      wcpm,
      attempted: isFinite(attemptedRaw) ? attemptedRaw : null,
      level,
      levelRaw
    });
  }
  return { rows, problems, missing: false, file, header };
}

// The teacher CSV records words correct per minute and words attempted, so the
// teacher's accuracy follows from the recording length.
function teacherAccuracy(pair) {
  const attempted = pair.teacher.attempted;
  if (!attempted || !isFinite(attempted) || attempted <= 0) return null;
  const correct = pair.teacher.wcpm * (pair.app.rec.seconds / 60);
  return Math.min(1, correct / attempted);
}

function scoreAll(app, recordings) {
  return recordings.map((rec) => {
    const result = app.scoreRun(rec.passage, rec.transcript, rec.seconds);
    return {
      rec,
      result,
      wpm: result.wpm,
      level: result.level,
      group: result.group,
      accuracy: result.acc,
      coverage: result.coverage,
      stuck: result.stuck
    };
  });
}

// A substitution just under the match threshold is the interesting failure: it
// is usually a fold that did not cover a real misreading. A skipped word has no
// similarity at all, so it is counted rather than ranked.
function wordDetail(app, rec, limit) {
  const tokens = app.tokenize(rec.passage);
  const spoken = app.tokenize(rec.transcript);
  const aligned = app.align(tokens, spoken);
  const nearMisses = [];
  let skipped = 0;
  for (let i = 0; i < tokens.length; i++) {
    const status = aligned.status[i];
    if (status === 'match') continue;
    if (status === 'skip') { skipped++; continue; }
    nearMisses.push({ word: tokens[i], status, similarity: stats.round(aligned.sims[i], 3) });
  }
  nearMisses.sort((a, b) => a.similarity - b.similarity);
  return { nearMisses: nearMisses.slice(0, limit), skipped };
}

function pad(value, width) {
  const s = String(value);
  return s.length >= width ? s : s + ' '.repeat(width - s.length);
}

function padLeft(value, width) {
  const s = String(value);
  return s.length >= width ? s : ' '.repeat(width - s.length) + s;
}

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write('Usage: node validation/validate.js [--data DIR] [--teacher CSV] [--top N] [--json]\n');
    return 0;
  }

  const app = loadApp();
  const recordings = readRecordings(args.data);
  if (!recordings.length) throw new Error('no .json recordings in ' + args.data);
  const scored = scoreAll(app, recordings);
  const teacher = readTeacherCsv(args.teacher);

  const byId = new Map();
  teacher.rows.forEach((row) => byId.set(row.id, row));
  const paired = [];
  const unscored = [];
  scored.forEach((row) => {
    const t = byId.get(row.rec.id);
    if (!t) { unscored.push(row); return; }
    paired.push({ app: row, teacher: t });
  });
  const orphanTeacherRows = teacher.rows.filter((t) => !scored.some((s) => s.rec.id === t.id));

  if (args.json) {
    process.stdout.write(JSON.stringify(buildJson(app, scored, paired, unscored, teacher, orphanTeacherRows), null, 2) + '\n');
    return 0;
  }

  const lines = [];
  lines.push('Padho Bolke validation harness');
  lines.push('app.js sha256 ' + app.APP_SHA256);
  lines.push('recordings ' + scored.length + ' from ' + path.relative(process.cwd(), args.data));
  lines.push('teacher rows ' + teacher.rows.length + ' from ' + path.relative(process.cwd(), teacher.file));
  lines.push('');
  lines.push(pad('id', 10) + padLeft('secs', 6) + padLeft('app wpm', 9) + '  ' + pad('app level', 10) +
    padLeft('coverage', 10) + padLeft('accuracy', 10));
  lines.push('-'.repeat(57));
  scored.forEach((row) => {
    lines.push(pad(row.rec.id, 10) + padLeft(Math.round(row.rec.seconds), 6) + padLeft(row.wpm, 9) + '  ' +
      pad(row.level, 10) + padLeft(stats.format(row.coverage, 2), 10) + padLeft(stats.format(row.accuracy, 2), 10));
  });
  lines.push('');

  if (teacher.missing) {
    lines.push('NO TEACHER SCORES');
    lines.push('There is no teacher CSV at ' + teacher.file + ', so there is nothing to compare these');
    lines.push('scores against. Agreement statistics (Pearson, Spearman, Bland-Altman, Cohen\'s');
    lines.push('kappa, quadratic weighted kappa, the confusion matrix) are NOT computed, because');
    lines.push('a number invented without hand-scored rows would be worse than no number.');
    lines.push('Add a CSV with columns id,wcpm,attempted,level and run again.');
    process.stdout.write(lines.join('\n') + '\n');
    return 0;
  }
  if (!teacher.rows.length) {
    lines.push('NO TEACHER SCORES');
    lines.push('The teacher CSV at ' + teacher.file + ' exists but has no scored rows.');
    lines.push('Agreement statistics are NOT computed. Fill in id,wcpm,attempted,level for each');
    lines.push('recording and run again.');
    process.stdout.write(lines.join('\n') + '\n');
    return 0;
  }
  if (!paired.length) {
    lines.push('NO MATCHING ROWS');
    lines.push('The teacher CSV has ' + teacher.rows.length + ' rows but none of their ids match a');
    lines.push('recording in ' + args.data + '. Agreement statistics are NOT computed.');
    process.stdout.write(lines.join('\n') + '\n');
    return 0;
  }

  const appWpm = paired.map((p) => p.app.wpm);
  const teacherWpm = paired.map((p) => p.teacher.wcpm);
  const appLevels = paired.map((p) => p.app.level);
  const teacherLevels = paired.map((p) => p.teacher.level);
  const hasLevels = teacherLevels.every((l) => l);

  lines.push('TEACHER COMPARISON (n = ' + paired.length + ')');
  lines.push(pad('id', 10) + padLeft('app wpm', 9) + padLeft('teacher', 9) + padLeft('diff', 7) + '  ' +
    pad('app level', 10) + pad('teacher', 10) + pad('match', 7) + padLeft('app acc', 9) + padLeft('teach acc', 11));
  lines.push('-'.repeat(80));
  paired.forEach((p) => {
    const diff = p.app.wpm - p.teacher.wcpm;
    const teachAcc = teacherAccuracy(p);
    lines.push(pad(p.app.rec.id, 10) + padLeft(p.app.wpm, 9) + padLeft(p.teacher.wcpm, 9) +
      padLeft((diff > 0 ? '+' : '') + diff, 7) + '  ' + pad(p.app.level, 10) +
      pad(p.teacher.level || p.teacher.levelRaw || '-', 10) +
      pad(p.teacher.level ? (p.teacher.level === p.app.level ? 'yes' : 'no') : '-', 7) +
      padLeft(stats.format(p.app.accuracy, 2), 9) + padLeft(teachAcc == null ? 'n/a' : stats.format(teachAcc, 2), 11));
  });
  lines.push('');

  lines.push('AGREEMENT');
  lines.push(pad('Pearson r (wpm)', 26) + stats.format(stats.pearson(appWpm, teacherWpm), 3));
  lines.push(pad('Spearman rho (wpm)', 26) + stats.format(stats.spearman(appWpm, teacherWpm), 3));
  const ba = stats.blandAltman(appWpm, teacherWpm);
  lines.push(pad('Bland-Altman bias', 26) + stats.format(ba.bias, 2) + ' wpm (app minus teacher)');
  lines.push(pad('  limits of agreement', 26) + stats.format(ba.lower, 2) + ' to ' + stats.format(ba.upper, 2));
  if (hasLevels) {
    const conf = stats.confusion(appLevels, teacherLevels);
    const exact = appLevels.filter((l, i) => l === teacherLevels[i]).length;
    const ga = stats.groupAgreement(appLevels, teacherLevels);
    const appGroups = appLevels.map(stats.groupOf);
    const teacherGroups = teacherLevels.map(stats.groupOf);
    lines.push(pad('Level exact agreement', 26) + exact + '/' + paired.length + ' (' + stats.format(exact / paired.length * 100, 1) + '%)');
    lines.push(pad('Group agreement', 26) + ga.agree + '/' + ga.total + ' (' + stats.format((ga.share || 0) * 100, 1) + '%)');
    lines.push(pad("Cohen's kappa (group)", 26) + stats.format(stats.cohenKappa(appGroups, teacherGroups), 3));
    lines.push(pad('Quadratic weighted kappa', 26) + stats.format(stats.quadraticWeightedKappa(appLevels, teacherLevels), 3));
    lines.push('');
    lines.push('LEVEL CONFUSION (rows = teacher, columns = app)');
    lines.push(pad('', 10) + stats.LEVELS.map((l) => padLeft(l.slice(0, 6), 8)).join('') + padLeft('total', 7));
    stats.LEVELS.forEach((tLevel, i) => {
      const row = conf[i];
      const total = row.reduce((a, b) => a + b, 0);
      lines.push(pad(tLevel, 10) + row.map((v) => padLeft(v, 8)).join('') + padLeft(total, 7));
    });
    lines.push(pad('total', 10) + stats.LEVELS.map((_, j) => padLeft(conf.reduce((s, r) => s + r[j], 0), 8)).join('') + padLeft(paired.length, 7));
  } else {
    lines.push('Level agreement not computed: some teacher rows have no level.');
  }
  lines.push('');

  const worst = paired.slice().sort((a, b) => {
    const da = Math.abs(a.app.wpm - a.teacher.wcpm) + (a.teacher.level ? stats.levelDistance(a.app.level, a.teacher.level) * 10 : 0);
    const db = Math.abs(b.app.wpm - b.teacher.wcpm) + (b.teacher.level ? stats.levelDistance(b.app.level, b.teacher.level) * 10 : 0);
    return db - da;
  }).slice(0, args.top);

  lines.push('WORST DISAGREEMENTS');
  worst.forEach((p) => {
    const diff = p.app.wpm - p.teacher.wcpm;
    lines.push('  ' + p.app.rec.id + ': app ' + p.app.wpm + ' wpm / ' + p.app.level +
      ', teacher ' + p.teacher.wcpm + ' wpm' + (p.teacher.level ? ' / ' + p.teacher.level : '') +
      ' (wpm diff ' + (diff > 0 ? '+' : '') + diff + ')');
    const detail = wordDetail(app, p.app.rec, 3);
    if (detail.nearMisses.length) {
      lines.push('    near-miss words (substitutions under the match cut): ' +
        detail.nearMisses.map((d) => d.word + ' ' + d.similarity).join(', ') +
        (detail.skipped ? '; ' + detail.skipped + ' word(s) skipped' : ''));
    } else if (detail.skipped) {
      lines.push('    no near-miss words: ' + detail.skipped + ' word(s) were skipped, so the gap is missing words, not the folds');
    } else {
      lines.push('    every word matched: the difference is in the rate, not the words');
    }
  });
  lines.push('');

  if (unscored.length) {
    lines.push('NOT IN THE TEACHER CSV (' + unscored.length + '): ' + unscored.map((r) => r.rec.id).join(', '));
  }
  if (orphanTeacherRows.length) {
    lines.push('TEACHER ROWS WITH NO RECORDING (' + orphanTeacherRows.length + '): ' + orphanTeacherRows.map((r) => r.id).join(', '));
  }
  if (teacher.problems && teacher.problems.length) {
    lines.push('TEACHER CSV ROWS SKIPPED: ' + teacher.problems.map((p) => 'line ' + p.line + ' (' + p.reason + ')').join(', '));
  }

  process.stdout.write(lines.join('\n') + '\n');
  return 0;
}

function buildJson(app, scored, paired, unscored, teacher, orphanTeacherRows) {
  const appWpm = paired.map((p) => p.app.wpm);
  const teacherWpm = paired.map((p) => p.teacher.wcpm);
  const appLevels = paired.map((p) => p.app.level);
  const teacherLevels = paired.map((p) => p.teacher.level);
  const hasLevels = paired.length > 0 && teacherLevels.every((l) => l);
  return {
    app: { path: app.APP_PATH, sha256: app.APP_SHA256 },
    recordings: scored.map((s) => ({
      id: s.rec.id, seconds: s.rec.seconds, wpm: s.wpm, level: s.level, group: s.group,
      accuracy: stats.round(s.accuracy, 4), coverage: stats.round(s.coverage, 4), stuck: s.stuck,
      teacherAccuracy: null
    })),
    teacherRows: teacher.rows.length,
    paired: paired.length,
    agreement: paired.length ? {
      pearsonWpm: stats.round(stats.pearson(appWpm, teacherWpm), 4),
      spearmanWpm: stats.round(stats.spearman(appWpm, teacherWpm), 4),
      blandAltman: stats.blandAltman(appWpm, teacherWpm),
      levelExact: hasLevels ? appLevels.filter((l, i) => l === teacherLevels[i]).length : null,
      group: hasLevels ? stats.groupAgreement(appLevels, teacherLevels) : null,
      cohenKappaGroup: hasLevels ? stats.round(stats.cohenKappa(appLevels.map(stats.groupOf), teacherLevels.map(stats.groupOf)), 4) : null,
      quadraticWeightedKappa: hasLevels ? stats.round(stats.quadraticWeightedKappa(appLevels, teacherLevels), 4) : null,
      confusion: hasLevels ? stats.confusion(appLevels, teacherLevels) : null
    } : null,
    unscored: unscored.map((r) => r.rec.id),
    orphanTeacherRows: orphanTeacherRows.map((r) => r.id)
  };
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (e) {
    process.stderr.write('validation: ' + e.message + '\n');
    process.exitCode = 2;
  }
}

module.exports = { main, readRecordings, readTeacherCsv, scoreAll, buildJson };
