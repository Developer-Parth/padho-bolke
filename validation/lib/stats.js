// Agreement statistics, written out rather than pulled in, because the harness
// has no dependencies and a reader should be able to check each formula.
const LEVELS = ['beginner', 'letter', 'word', 'para', 'story'];
const GROUP_OF = { beginner: 1, letter: 1, word: 2, para: 2, story: 3 };

function mean(xs) {
  if (!xs.length) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function sd(xs) {
  if (xs.length < 2) return null;
  const m = mean(xs);
  const v = xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1);
  return Math.sqrt(v);
}

function pearson(a, b) {
  if (a.length !== b.length || a.length < 2) return null;
  const ma = mean(a), mb = mean(b);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) * (a[i] - ma);
    db += (b[i] - mb) * (b[i] - mb);
  }
  if (da === 0 || db === 0) return null;
  return num / Math.sqrt(da * db);
}

// Average ranks for ties, which is what Spearman assumes.
function ranks(xs) {
  const order = xs.map((v, i) => ({ v, i })).sort((p, q) => p.v - q.v);
  const out = new Array(xs.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1].v === order[i].v) j++;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[order[k].i] = rank;
    i = j + 1;
  }
  return out;
}

function spearman(a, b) {
  if (a.length !== b.length || a.length < 2) return null;
  return pearson(ranks(a), ranks(b));
}

function blandAltman(app, teacher) {
  const diffs = app.map((v, i) => v - teacher[i]);
  const bias = mean(diffs);
  const s = sd(diffs);
  return {
    n: diffs.length,
    bias: bias,
    sd: s,
    lower: s == null ? null : bias - 1.96 * s,
    upper: s == null ? null : bias + 1.96 * s
  };
}

function confusion(appLevels, teacherLevels, levels) {
  const names = levels || LEVELS;
  const matrix = names.map(() => names.map(() => 0));
  for (let i = 0; i < appLevels.length; i++) {
    const a = names.indexOf(appLevels[i]);
    const t = names.indexOf(teacherLevels[i]);
    if (a < 0 || t < 0) continue;
    matrix[t][a] += 1;
  }
  return matrix;
}

function cohenKappa(a, b) {
  if (a.length !== b.length || !a.length) return null;
  const labels = Array.from(new Set(a.concat(b)));
  const n = a.length;
  let agree = 0;
  const countA = {}, countB = {};
  labels.forEach((l) => { countA[l] = 0; countB[l] = 0; });
  for (let i = 0; i < n; i++) {
    if (a[i] === b[i]) agree++;
    countA[a[i]]++;
    countB[b[i]]++;
  }
  let expected = 0;
  labels.forEach((l) => { expected += (countA[l] / n) * (countB[l] / n); });
  const po = agree / n;
  if (expected === 1) return null;
  return (po - expected) / (1 - expected);
}

function quadraticWeightedKappa(a, b, levels) {
  const names = levels || LEVELS;
  const k = names.length;
  if (a.length !== b.length || !a.length) return null;
  const observed = confusion(a, b, names);
  const rowTotals = observed.map((row) => row.reduce((x, y) => x + y, 0));
  const colTotals = observed[0].map((_, j) => observed.reduce((sum, row) => sum + row[j], 0));
  const n = rowTotals.reduce((x, y) => x + y, 0);
  if (!n) return null;
  let num = 0, den = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const w = ((i - j) * (i - j)) / ((k - 1) * (k - 1));
      num += w * observed[i][j];
      den += w * (rowTotals[i] * colTotals[j]) / n;
    }
  }
  if (den === 0) return null;
  return 1 - num / den;
}

function groupOf(level) {
  return GROUP_OF[level] || null;
}

function groupAgreement(appLevels, teacherLevels) {
  let agree = 0, total = 0;
  for (let i = 0; i < appLevels.length; i++) {
    const ga = groupOf(appLevels[i]);
    const gt = groupOf(teacherLevels[i]);
    if (ga == null || gt == null) continue;
    total++;
    if (ga === gt) agree++;
  }
  return total ? { agree, total, share: agree / total } : { agree: 0, total: 0, share: null };
}

function levelDistance(a, b) {
  const ia = LEVELS.indexOf(a), ib = LEVELS.indexOf(b);
  if (ia < 0 || ib < 0) return null;
  return Math.abs(ia - ib);
}

function round(value, places) {
  if (value == null || !isFinite(value)) return null;
  const p = Math.pow(10, places == null ? 2 : places);
  return Math.round(value * p) / p;
}

function format(value, places) {
  const v = round(value, places);
  return v == null ? 'n/a' : String(v);
}

module.exports = {
  LEVELS, GROUP_OF, mean, sd, pearson, ranks, spearman, blandAltman, confusion,
  cohenKappa, quadraticWeightedKappa, groupOf, groupAgreement, levelDistance, round, format
};
