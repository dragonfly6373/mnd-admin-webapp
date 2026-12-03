// Follow-up rules of a survey (TASK-029, backend E16-T16, ADR-037 D4): "when the answer to a scale question is at most,
// at least or exactly N, open a follow-up". The checks mirror `SurveyFollowUpService.validate`; the backend decides.

export const MAX_RULES = 10;
export const RULE_KEY = /^[a-z][a-z0-9_]{0,39}$/;
export const OP_OPTIONS = [
  { value: 'lte', label: 'is at most' },
  { value: 'gte', label: 'is at least' },
  { value: 'eq', label: 'is exactly' },
];
export const OP_LABEL = Object.fromEntries(OP_OPTIONS.map((o) => [o.value, o.label]));
/** The answer range of each scale question type (`SurveyDefinitionValidator.scaleRange`). */
export const SCALE_RANGE = { nps: [0, 10], csat: [1, 5], ces: [1, 7], rating: [1, 5] };

/** The scale questions of a survey's current version: the only ones a rule can name. */
export const scaleQuestions = (survey) => (survey?.current?.questions ?? []).filter((q) => SCALE_RANGE[q.type]);

let next = 0;
/** A rule as the editor holds it: the fields as text plus a local id for React keys. */
export function toEditorRules(rules) {
  return rules.map((r) => ({ id: `r${(next += 1)}`, key: r.key, questionKey: r.questionKey, op: r.op, value: String(r.value) }));
}
export const blankRule = (questionKey = '') => ({ id: `r${(next += 1)}`, key: '', questionKey, op: 'lte', value: '' });

/** Errors by rule id and field; empty when the list can be sent. */
export function validateRules(rules, questions) {
  const errors = {};
  const add = (id, field, text) => { errors[id] = { ...errors[id], [field]: text }; };
  if (rules.length > MAX_RULES) return { _list: `Use at most ${MAX_RULES} rules.` };
  const seen = new Set();
  for (const r of rules) {
    const key = r.key.trim();
    if (!RULE_KEY.test(key)) add(r.id, 'key', 'Use 1 to 40 characters: a lower-case letter, then lower-case letters, digits or _.');
    else if (seen.has(key)) add(r.id, 'key', 'Another rule has this name.');
    seen.add(key);
    const question = questions.find((q) => q.key === r.questionKey);
    if (!question) add(r.id, 'questionKey', 'Pick a scale question.');
    const value = Number(r.value);
    if (r.value.trim() === '' || !Number.isInteger(value)) add(r.id, 'value', 'Enter a whole number.');
    else if (question) {
      const [lo, hi] = SCALE_RANGE[question.type];
      if (value < lo || value > hi) add(r.id, 'value', `Use ${lo} to ${hi} for this question.`);
    }
  }
  return errors;
}

/** The body for `PUT …/follow-up-rules`: the settings version and every rule (an empty list removes them all). */
export function toRulesBody(rules, version) {
  return { version, rules: rules.map((r) => ({ key: r.key.trim(), questionKey: r.questionKey, op: r.op, value: Number(r.value) })) };
}

/** Whether the editor differs from what is saved (a PUT that changes nothing is a 400). */
export function rulesChanged(rules, saved) {
  const a = JSON.stringify(rules.map((r) => [r.key.trim(), r.questionKey, r.op, r.value.trim()]));
  const b = JSON.stringify(saved.map((r) => [r.key, r.questionKey, r.op, String(r.value)]));
  return a !== b;
}
