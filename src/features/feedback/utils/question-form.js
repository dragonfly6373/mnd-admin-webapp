// The question editor's draft model, checks and request body (TASK-034, user decision 2026-12-03: Option A).
// Checks mirror backend `SurveyDefinitionValidator`, `SurveyShowIfs` and `SurveyBenchmarkRules`; the backend stays the
// judge. A label is a map by locale that must include the version's default locale. Phase 1 edits only the default
// locale, and every other entry already in the map is kept untouched, so more locales can be added later.

export const MAX_QUESTIONS = 20;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 20;
export const LABEL_MAX = 500;
export const KEY_MAX = 40;
export const TEXT_MAX = 2000;
export const MAX_PAGE = 20;
export const DEFAULT_LOCALE = 'vi';

const KEY = /^[a-z][a-z0-9_]{0,39}$/;
const BENCHMARK_KEY = /^[a-z][a-z0-9_.]{1,59}$/;
const LOCALE = /^[a-z]{2}$/;

export const TYPES = ['nps', 'csat', 'ces', 'rating', 'single_choice', 'multi_choice', 'text'];
export const SCALE_TYPES = new Set(['nps', 'csat', 'ces', 'rating']);
export const CHOICE_TYPES = new Set(['single_choice', 'multi_choice']);
export const isScale = (type) => SCALE_TYPES.has(type);
export const isChoice = (type) => CHOICE_TYPES.has(type);

/** The whole numbers a scale question accepts (backend `scaleRange`). */
export const scaleRange = (type) => (type === 'nps' ? [0, 10] : type === 'ces' ? [1, 7] : [1, 5]);

export const MODES = ['identified', 'confidential', 'open'];

/** Profile fields a version can collect, and the ones that can only be optional (backend `OPTIONAL_ONLY`). */
export const PROFILE_FIELDS = ['name', 'contact', 'gender', 'age', 'religion', 'location', 'time'];
export const OPTIONAL_ONLY = new Set(['name', 'contact', 'religion']);

let counter = 0;
const localId = () => `r${counter++}`;

const blankOption = () => ({ id: localId(), key: '', label: {} });

/** The next unused `q<n>` key. */
export function nextKey(rows, prefix = 'q') {
  const used = new Set(rows.map((r) => r.key));
  for (let n = rows.length + 1; n < rows.length + 100; n++) if (!used.has(`${prefix}${n}`)) return `${prefix}${n}`;
  return `${prefix}${rows.length + 1}`;
}

/** A new question of a type, on the page of the previous question. */
export function newQuestion(type, rows) {
  const page = rows.length ? rows[rows.length - 1].page : 1;
  return {
    id: localId(), key: nextKey(rows), type, label: {}, required: false, page, showIf: null, benchmarkKey: '', keyLocked: false,
    options: isChoice(type) ? [blankOption(), blankOption()] : [],
    maxLength: '',
  };
}

/** A type change keeps what still applies: choice options appear for a choice question and go away otherwise. */
export function changeType(row, type) {
  const next = { ...row, type };
  if (isChoice(type) && next.options.length === 0) next.options = [blankOption(), blankOption()];
  if (!isChoice(type)) next.options = [];
  if (type !== 'text') next.maxLength = '';
  if (!isScale(type)) next.benchmarkKey = '';
  return next;
}

export const newOption = blankOption;

const toRow = (q, { lockBenchmark }) => ({
  id: localId(),
  key: q.key ?? '',
  type: q.type,
  label: { ...(q.label ?? {}) },
  required: Boolean(q.required),
  page: q.page ?? 1,
  showIf: q.showIf ?? null,
  benchmarkKey: q.benchmarkKey ?? '',
  keyLocked: lockBenchmark && Boolean(q.benchmarkKey),
  options: (q.options ?? []).map((o) => ({ id: localId(), key: o.key ?? '', label: { ...(o.label ?? {}) } })),
  maxLength: q.maxLength == null ? '' : String(q.maxLength),
});

/**
 * A draft from a version or a template version (`respondentMode`, `defaultLocale`, `questions`, `profileFields`,
 * `profilePlacement`). `lockBenchmark`: a store survey keeps a benchmark question's key, type and benchmark key.
 */
export function draftFromVersion(version, { lockBenchmark = true } = {}) {
  const fields = {};
  for (const f of version.profileFields ?? []) fields[f.field] = f.requirement;
  return {
    locale: version.defaultLocale ?? DEFAULT_LOCALE,
    respondentMode: version.respondentMode ?? 'identified',
    profileFields: fields,
    profilePlacement: version.profilePlacement ?? 'first',
    questions: (version.questions ?? []).map((q) => toRow(q, { lockBenchmark })),
  };
}

/** An empty draft for a survey with no version yet. */
export const blankDraft = (locale = DEFAULT_LOCALE) => ({ locale, respondentMode: 'identified', profileFields: {}, profilePlacement: 'first', questions: [] });

/** The text of a label map in the draft's default locale. */
export const labelText = (map, locale) => map?.[locale] ?? '';
/** A label map with the default-locale entry set; other locales stay as they were. */
export const withLabel = (map, locale, text) => ({ ...(map ?? {}), [locale]: text });

/** Whether two drafts are the same content (local row IDs ignored). */
export function sameDraft(a, b) {
  return JSON.stringify(toVersionBody(a, 0)) === JSON.stringify(toVersionBody(b, 0));
}

// ---- show-if conditions ---------------------------------------------------------------------------------------------

export const OPS = ['eq', 'in', 'lte', 'gte', 'answered'];
export const MAX_DEPTH = 3;
export const MAX_GROUP = 10;
export const MAX_VALUES = 20;
export const MAX_TEXT_VALUE = 200;

function checkScalar(target, value) {
  if (isScale(target.type)) {
    const [lo, hi] = scaleRange(target.type);
    const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    return typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi ? null : `Use a whole number from ${lo} to ${hi}.`;
  }
  if (isChoice(target.type)) return target.options.some((o) => o.key === value) ? null : `Choose one of the options of ${target.key}.`;
  return typeof value === 'string' && value.trim() && value.length <= MAX_TEXT_VALUE ? null : `Enter text of 1 to ${MAX_TEXT_VALUE} characters.`;
}

/** The first problem in a condition, or `null`. `earlier` maps the keys of the questions before this one to their rows. */
export function checkShowIf(cond, earlier, depth = 0) {
  if (!cond) return null;
  const leaf = cond.questionKey != null || cond.op != null || cond.value != null;
  const group = cond.all != null || cond.any != null;
  if (leaf === group || (cond.all != null && cond.any != null)) return 'A condition is either one test or a group of tests.';
  if (group) {
    if (depth >= MAX_DEPTH) return 'The groups are nested too deeply.';
    const members = cond.all ?? cond.any;
    if (members.length < 1 || members.length > MAX_GROUP) return `A group holds 1 to ${MAX_GROUP} tests.`;
    for (const m of members) {
      const problem = checkShowIf(m, earlier, depth + 1);
      if (problem) return problem;
    }
    return null;
  }
  const target = earlier.get(cond.questionKey);
  if (!target) return 'Pick an earlier question.';
  if (!OPS.includes(cond.op)) return 'Pick how to compare the answer.';
  if (cond.op === 'answered') return cond.value == null ? null : 'This test takes no value.';
  if (cond.op === 'in') {
    if (!Array.isArray(cond.value) || cond.value.length < 1 || cond.value.length > MAX_VALUES) return `Give 1 to ${MAX_VALUES} values.`;
    for (const v of cond.value) {
      const problem = checkScalar(target, v);
      if (problem) return problem;
    }
    return null;
  }
  if ((cond.op === 'lte' || cond.op === 'gte') && !isScale(target.type)) return 'At most and at least apply only to scale questions.';
  return checkScalar(target, cond.value);
}

// ---- the whole draft ------------------------------------------------------------------------------------------------

/**
 * Problems in a draft: `{ general: string[], mode?, locale?, fields?, rows: { [rowId]: { key?, label?, options?, optionRows?,
 * maxLength?, page?, showIf?, benchmarkKey?, type? } } }`. `count` is the number of problems. `open` says whether the
 * survey may use the open mode (always-on customer surveys only). `template`: a template draft may set benchmark keys.
 */
export function checkDraft(draft, { open = true, template = false } = {}) {
  const result = { general: [], rows: {}, count: 0 };
  if (!LOCALE.test(draft.locale)) result.locale = 'Use a two-letter lower-case language code, such as vi.';
  if (!MODES.includes(draft.respondentMode)) result.mode = 'Choose who the respondents are.';
  else if (draft.respondentMode === 'open' && !open) result.mode = 'An open survey is only for an always-on customer survey.';
  for (const [field, requirement] of Object.entries(draft.profileFields)) {
    if (requirement === 'required' && OPTIONAL_ONLY.has(field)) result.fields = `${field} can only be optional.`;
  }
  const rows = draft.questions;
  if (rows.length < 1 || rows.length > MAX_QUESTIONS) result.general.push(`A version needs 1 to ${MAX_QUESTIONS} questions.`);
  const keys = new Set();
  const earlier = new Map();
  let previousPage = 1;
  rows.forEach((row, index) => {
    const e = (result.rows[row.id] = {});
    const key = row.key.trim();
    if (!KEY.test(key)) e.key = `Start with a lower-case letter, then letters, digits or _ (up to ${KEY_MAX}).`;
    else if (keys.has(key)) e.key = 'Another question already uses this key.';
    keys.add(key);
    if (!TYPES.includes(row.type)) e.type = 'Choose a question type.';
    const label = labelText(row.label, draft.locale).trim();
    if (!label || label.length > LABEL_MAX) e.label = `Write the question, 1 to ${LABEL_MAX} characters.`;
    if (isChoice(row.type)) {
      if (row.options.length < MIN_OPTIONS || row.options.length > MAX_OPTIONS) e.options = `A choice question needs ${MIN_OPTIONS} to ${MAX_OPTIONS} options.`;
      const seen = new Set();
      e.optionRows = {};
      for (const option of row.options) {
        const oe = {};
        const ok = option.key.trim();
        if (!KEY.test(ok)) oe.key = 'Start with a lower-case letter, then letters, digits or _.';
        else if (seen.has(ok)) oe.key = 'Another option already uses this key.';
        seen.add(ok);
        const text = labelText(option.label, draft.locale).trim();
        if (!text || text.length > LABEL_MAX) oe.label = `Write the option, 1 to ${LABEL_MAX} characters.`;
        if (oe.key || oe.label) e.optionRows[option.id] = oe;
      }
      if (Object.keys(e.optionRows).length === 0) delete e.optionRows;
    }
    if (row.type === 'text' && row.maxLength.trim() !== '') {
      const n = Number(row.maxLength);
      if (!/^\d+$/.test(row.maxLength.trim()) || n < 1 || n > TEXT_MAX) e.maxLength = `Enter a whole number from 1 to ${TEXT_MAX}.`;
    }
    const page = Number(row.page);
    if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE || page < previousPage || page > previousPage + 1 || (index === 0 && page !== 1)) {
      e.page = 'Pages start at 1, never go back, and grow by at most 1 from one question to the next.';
    }
    previousPage = Number.isInteger(page) ? page : previousPage;
    const showProblem = checkShowIf(row.showIf, earlier);
    if (showProblem) e.showIf = showProblem;
    if (row.benchmarkKey.trim()) {
      if (!template) {
        // A store survey cannot set or change a benchmark; it is carried from the template as loaded (`keyLocked`).
        if (!row.keyLocked) e.benchmarkKey = 'Only a platform template sets a benchmark.';
      } else if (!isScale(row.type) || !BENCHMARK_KEY.test(row.benchmarkKey.trim())) {
        e.benchmarkKey = 'Only a scale question can have one: 2 to 60 characters, a lower-case letter, then letters, digits, _ or .';
      }
    }
    earlier.set(key, { key, type: row.type, options: row.options.map((o) => ({ key: o.key.trim() })) });
    if (Object.keys(e).length === 0) delete result.rows[row.id];
  });
  result.count = result.general.length + (result.locale ? 1 : 0) + (result.mode ? 1 : 0) + (result.fields ? 1 : 0) + Object.values(result.rows).reduce((n, e) => n + Object.keys(e).length, 0);
  return result;
}

const cleanCondition = (c) => {
  if (!c) return null;
  if (c.all || c.any) return c.all ? { all: c.all.map(cleanCondition) } : { any: c.any.map(cleanCondition) };
  const out = { questionKey: c.questionKey, op: c.op };
  if (c.op !== 'answered') out.value = c.value;
  return out;
};

/** The `POST …/versions` body (or the template body, minus the settings `version`). */
export function toVersionBody(draft, version) {
  const body = {
    respondentMode: draft.respondentMode,
    defaultLocale: draft.locale,
    questions: draft.questions.map((row) => {
      const q = {
        key: row.key.trim(),
        type: row.type,
        label: Object.fromEntries(Object.entries(row.label).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])),
        required: row.required,
        page: Number(row.page),
      };
      if (isChoice(row.type)) q.options = row.options.map((o) => ({ key: o.key.trim(), label: Object.fromEntries(Object.entries(o.label).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) }));
      if (row.type === 'text' && row.maxLength.trim() !== '') q.maxLength = Number(row.maxLength);
      if (row.showIf) q.showIf = cleanCondition(row.showIf);
      if (row.benchmarkKey.trim()) q.benchmarkKey = row.benchmarkKey.trim();
      return q;
    }),
    profileFields: PROFILE_FIELDS.filter((f) => draft.profileFields[f]).map((f) => ({ field: f, requirement: draft.profileFields[f] })),
    profilePlacement: draft.profilePlacement,
  };
  if (version != null) body.version = version;
  return body;
}

/** Moves the row at `index` by `by` places (-1 earlier, +1 later). */
export function moveRow(rows, index, by) {
  const target = index + by;
  if (target < 0 || target >= rows.length) return rows;
  const next = [...rows];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

// ---- the "show only if" editor model ---------------------------------------------------------------------------------

const isLeaf = (c) => c && c.questionKey !== undefined && !c.all && !c.any;

/**
 * A condition as the editor shows it: `{ mode: 'all' | 'any', tests: leaf[] }`, or `null` for no condition, or
 * `'complex'` for a condition with nested groups, which is kept as it is and can only be removed.
 */
export function showIfToTests(cond) {
  if (!cond) return null;
  if (isLeaf(cond)) return { mode: 'all', tests: [cond] };
  const mode = cond.all ? 'all' : 'any';
  const members = cond.all ?? cond.any ?? [];
  return members.every(isLeaf) ? { mode, tests: members } : 'complex';
}

/** The condition for a list of tests: none, one test, or a group. */
export function testsToShowIf(mode, tests) {
  if (tests.length === 0) return null;
  if (tests.length === 1) return tests[0];
  return { [mode]: tests };
}

/** What a test on a question of this type can compare with. */
export function opsFor(type) {
  if (isScale(type)) return ['eq', 'lte', 'gte', 'in', 'answered'];
  if (isChoice(type)) return ['eq', 'in', 'answered'];
  return ['eq', 'answered'];
}

/** A blank test on a question. */
export const blankTest = (question) => ({ questionKey: question?.key ?? '', op: 'eq', value: isChoice(question?.type) ? (question.options[0]?.key ?? '') : '' });

/** Text typed in a scale value box as a number when it is a whole number, otherwise as typed (the check says why not). */
export const scaleValue = (text) => (/^-?\d+$/.test(text.trim()) ? Number(text.trim()) : text);
