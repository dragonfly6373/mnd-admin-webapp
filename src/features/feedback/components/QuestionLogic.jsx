import { useState } from 'react';
import { Button, Checkbox, Select, TextInput } from '@common/components/ui';
import { MAX_GROUP, MAX_PAGE, blankTest, isChoice, isScale, labelText, opsFor, scaleRange, scaleValue, showIfToTests, testsToShowIf } from '../utils/question-form.js';

const OP_LABEL = { eq: 'is', in: 'is one of', lte: 'is at most', gte: 'is at least', answered: 'has been answered' };

/** A comma-separated list typed in one box. Keeps what was typed while the person types, and reports the parsed list. */
function ListInput({ label, value, onChange, error, help }) {
  const [text, setText] = useState(() => (Array.isArray(value) ? value.join(', ') : ''));
  return (
    <TextInput label={label} value={text} error={error} help={help}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split(',').map((v) => v.trim()).filter(Boolean).map(scaleValue));
      }} />
  );
}

function TestRow({ n, test, earlier, locale, onChange, onRemove }) {
  const target = earlier.find((q) => q.key === test.questionKey);
  const ops = target ? opsFor(target.type) : ['eq'];
  const set = (patch) => onChange({ ...test, ...patch });
  const pickQuestion = (key) => {
    const next = earlier.find((q) => q.key === key);
    onChange(blankTest(next));
  };
  const pickOp = (op) => {
    if (op === 'answered') onChange({ questionKey: test.questionKey, op });
    else if (op === 'in') onChange({ ...test, op, value: [] });
    else onChange({ ...test, op, value: Array.isArray(test.value) ? '' : test.value ?? '' });
  };
  let valueField = null;
  if (target && test.op !== 'answered') {
    if (isChoice(target.type) && test.op === 'eq') {
      valueField = <Select label={`Test ${n} option`} value={test.value ?? ''} onChange={(e) => set({ value: e.target.value })} options={[{ value: '', label: 'Choose…', disabled: true }, ...target.options.map((o) => ({ value: o.key, label: labelText(o.label, locale) || o.key }))]} />;
    } else if (isChoice(target.type)) {
      const chosen = Array.isArray(test.value) ? test.value : [];
      valueField = (
        <fieldset className="stack">
          <legend>{`Test ${n} options`}</legend>
          {target.options.map((o) => (
            <Checkbox key={o.id} label={labelText(o.label, locale) || o.key} checked={chosen.includes(o.key)} onChange={(e) => set({ value: e.target.checked ? [...chosen, o.key] : chosen.filter((k) => k !== o.key) })} />
          ))}
        </fieldset>
      );
    } else if (test.op === 'in') {
      valueField = <ListInput label={`Test ${n} values`} value={test.value} onChange={(value) => set({ value })} help={isScale(target.type) ? `Whole numbers from ${scaleRange(target.type)[0]} to ${scaleRange(target.type)[1]}, separated by commas.` : 'Texts separated by commas.'} />;
    } else if (isScale(target.type)) {
      valueField = <TextInput label={`Test ${n} value`} inputMode="numeric" value={test.value ?? ''} onChange={(e) => set({ value: scaleValue(e.target.value) })} help={`A whole number from ${scaleRange(target.type)[0]} to ${scaleRange(target.type)[1]}.`} />;
    } else {
      valueField = <TextInput label={`Test ${n} text`} value={test.value ?? ''} onChange={(e) => set({ value: e.target.value })} />;
    }
  }
  return (
    <li className="stack">
      <div className="form-grid">
        <Select label={`Test ${n} question`} value={test.questionKey} onChange={(e) => pickQuestion(e.target.value)}
          options={[{ value: '', label: 'Choose an earlier question…', disabled: true }, ...earlier.map((q) => ({ value: q.key, label: `${q.position}. ${labelText(q.label, locale) || q.key}` }))]} />
        <Select label={`Test ${n} comparison`} value={test.op} onChange={(e) => pickOp(e.target.value)} options={ops.map((o) => ({ value: o, label: OP_LABEL[o] }))} />
      </div>
      {valueField}
      <div className="inline"><Button variant="danger" onClick={onRemove}>Remove test {n}</Button></div>
    </li>
  );
}

/**
 * The page and the "show only if" condition of one question (TASK-034 slice 3). A condition can use earlier questions
 * only. Several tests are combined with "all" or "any"; a condition the backend holds with nested groups is kept as it
 * is and can only be removed (this editor does not build nested groups).
 */
export function QuestionLogic({ row, index, draft, errors, update }) {
  const n = index + 1;
  const rows = draft.questions;
  const previousPage = index === 0 ? 1 : Number(rows[index - 1].page) || 1;
  const pages = [];
  for (let p = index === 0 ? 1 : previousPage; p <= (index === 0 ? 1 : Math.min(previousPage + 1, MAX_PAGE)); p++) pages.push(p);
  if (!pages.includes(Number(row.page))) pages.push(Number(row.page));
  const earlier = rows.slice(0, index).map((q, i) => ({ key: q.key.trim(), type: q.type, options: q.options, label: q.label, position: i + 1 }));
  const model = showIfToTests(row.showIf);
  const setTests = (mode, tests) => update({ showIf: testsToShowIf(mode, tests) });
  return (
    <div className="stack">
      <Select label={`Question ${n} page`} value={String(row.page)} onChange={(e) => update({ page: Number(e.target.value) })} error={errors.page}
        options={pages.map((p) => ({ value: String(p), label: `Page ${p}` }))}
        help={index === 0 ? 'The first question is on page 1. The respondent sees one page at a time.' : 'Keep the previous question\'s page, or start the next page. The respondent sees one page at a time.'} />
      <fieldset className="stack">
        <legend>{`Question ${n} is shown`}</legend>
        {model === null && <p className="text-muted">Always. Add a test to show it only after an earlier answer matches.</p>}
        {model === 'complex' && (
          <div className="stack">
            <p className="text-muted">This question has a condition with groups inside groups. It is kept as it is; this editor cannot change it.</p>
            <div className="inline"><Button onClick={() => update({ showIf: null })}>Remove the condition from question {n}</Button></div>
          </div>
        )}
        {model && model !== 'complex' && (
          <div className="stack">
            {model.tests.length > 1 && (
              <Select label={`Question ${n} is shown when`} value={model.mode} onChange={(e) => setTests(e.target.value, model.tests)} options={[{ value: 'all', label: 'All of the tests hold' }, { value: 'any', label: 'Any of the tests holds' }]} />
            )}
            <ol className="stack list-reset">
              {model.tests.map((test, i) => (
                <TestRow key={`${i}:${test.questionKey}:${test.op}`} n={`${n}.${i + 1}`} test={test} earlier={earlier} locale={draft.locale}
                  onChange={(next) => setTests(model.mode, model.tests.map((t, j) => (j === i ? next : t)))}
                  onRemove={() => setTests(model.mode, model.tests.filter((_, j) => j !== i))} />
              ))}
            </ol>
          </div>
        )}
        {errors.showIf && <p className="field-error" role="alert">{errors.showIf}</p>}
        {model !== 'complex' && (
          <div className="inline">
            <Button disabled={earlier.length === 0 || (model?.tests.length ?? 0) >= MAX_GROUP} onClick={() => setTests(model?.mode ?? 'all', [...(model?.tests ?? []), blankTest(earlier.at(-1))])}>{model ? `Add a test to question ${n}` : `Show question ${n} only if…`}</Button>
            {earlier.length === 0 && <span className="text-small text-muted">The first question has nothing before it to test.</span>}
          </div>
        )}
      </fieldset>
    </div>
  );
}
