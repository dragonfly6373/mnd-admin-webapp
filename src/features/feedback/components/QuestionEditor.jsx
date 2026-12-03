import { useState } from 'react';
import { Button, Checkbox, Select, TextInput, TextArea } from '@common/components/ui';
import { QUESTION_TYPE, MODE_LABEL } from '../utils/survey-copy.js';
import { LABEL_MAX, MAX_OPTIONS, MAX_QUESTIONS, MODES, OPTIONAL_ONLY, PROFILE_FIELDS, TEXT_MAX, TYPES, changeType, isChoice, isScale, labelText, moveRow, newOption, newQuestion, withLabel } from '../utils/question-form.js';

const FIELD_LABEL = { name: 'Name', contact: 'Contact', gender: 'Gender', age: 'Age', religion: 'Religion', location: 'Location', time: 'Time of answering' };

/**
 * Who answers, the language, and the profile fields a version collects (TASK-034 slice 2). The default language is chosen
 * when the survey gets its first version and then stays: a version keeps the labels of other languages untouched.
 */
export function VersionFields({ draft, setDraft, check, openAllowed, localeLocked, disabled }) {
  const setField = (field, requirement) => setDraft((d) => ({ ...d, profileFields: { ...d.profileFields, [field]: requirement } }));
  return (
    <fieldset className="fieldset--plain stack" disabled={disabled}>
      <div className="form-grid">
        <Select
          label="Respondents"
          value={draft.respondentMode}
          onChange={(e) => setDraft((d) => ({ ...d, respondentMode: e.target.value }))}
          options={MODES.map((m) => ({ value: m, label: MODE_LABEL[m], disabled: m === 'open' && !openAllowed }))}
          error={check.mode}
          help="Identified: answers are linked to the signed-in buyer. Confidential: the buyer signs in but answers are not linked to them. Open: anyone with the link, always-on surveys only."
        />
        <TextInput label="Default language" value={draft.locale} maxLength={2} disabled={localeLocked} onChange={(e) => setDraft((d) => ({ ...d, locale: e.target.value.trim().toLowerCase() }))} error={check.locale}
          help={localeLocked ? 'The language of this survey is fixed. Wording in other languages that it already has is kept.' : 'A two-letter code, such as vi or en. Questions are written in this language.'} />
      </div>
      <fieldset className="stack">
        <legend>About the respondent (optional)</legend>
        <p className="text-small text-muted">Ask for these details with the answers. Name, contact and religion can only be optional.</p>
        <div className="form-grid">
          {PROFILE_FIELDS.map((f) => (
            <Select key={f} label={FIELD_LABEL[f]} value={draft.profileFields[f] ?? ''} onChange={(e) => setField(f, e.target.value)}
              options={[{ value: '', label: 'Not asked' }, { value: 'optional', label: 'Optional' }, { value: 'required', label: 'Required', disabled: OPTIONAL_ONLY.has(f) }]} />
          ))}
        </div>
        {check.fields && <p className="field-error" role="alert">{check.fields}</p>}
        <Select label="Where the profile questions go" value={draft.profilePlacement} onChange={(e) => setDraft((d) => ({ ...d, profilePlacement: e.target.value }))}
          options={[{ value: 'first', label: 'On the first page' }, { value: 'last', label: 'On the last page' }]} />
      </fieldset>
    </fieldset>
  );
}

function OptionRows({ row, index, locale, errors, update }) {
  const set = (id, patch) => update({ options: row.options.map((o) => (o.id === id ? { ...o, ...patch } : o)) });
  return (
    <div className="stack">
      <p className="text-small text-muted">Options ({row.options.length} of {MAX_OPTIONS}). Each has a key that answers are stored under.</p>
      {errors.options && <p className="field-error" role="alert">{errors.options}</p>}
      <ol className="stack list-reset">
        {row.options.map((option, i) => {
          const oe = errors.optionRows?.[option.id] ?? {};
          const n = `${index + 1}.${i + 1}`;
          return (
            <li key={option.id} className="form-grid">
              <TextInput label={`Option ${n} text`} value={labelText(option.label, locale)} maxLength={LABEL_MAX} error={oe.label} onChange={(e) => set(option.id, { label: withLabel(option.label, locale, e.target.value) })} />
              <TextInput label={`Option ${n} key`} value={option.key} maxLength={40} error={oe.key} onChange={(e) => set(option.id, { key: e.target.value })} />
              <div className="inline">
                <Button disabled={i === 0} onClick={() => update({ options: moveRow(row.options, i, -1) })}>Move option {n} up</Button>
                <Button disabled={i === row.options.length - 1} onClick={() => update({ options: moveRow(row.options, i, 1) })}>Move option {n} down</Button>
                <Button variant="danger" onClick={() => update({ options: row.options.filter((o) => o.id !== option.id) })}>Remove option {n}</Button>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="inline"><Button disabled={row.options.length >= MAX_OPTIONS} onClick={() => update({ options: [...row.options, newOption()] })}>Add option to question {index + 1}</Button></div>
    </div>
  );
}

function QuestionCard({ row, index, count, draft, errors, update, remove, move, template, extras }) {
  const n = index + 1;
  const typeLocked = row.keyLocked;
  return (
    <li className="card stack">
      <h3>Question {n}</h3>
      <div className="form-grid">
        <Select label={`Question ${n} type`} value={row.type} disabled={typeLocked} onChange={(e) => update(changeType(row, e.target.value))} error={errors.type}
          options={TYPES.map((t) => ({ value: t, label: QUESTION_TYPE[t] }))} help={typeLocked ? 'A benchmark question keeps its scale.' : undefined} />
        <TextInput label={`Question ${n} key`} value={row.key} maxLength={40} disabled={typeLocked} error={errors.key} onChange={(e) => update({ key: e.target.value })}
          help={typeLocked ? 'A benchmark question keeps its key.' : 'Answers and results are stored under this key.'} />
      </div>
      <TextArea label={`Question ${n} text`} rows={2} value={row.label[draft.locale] ?? ''} maxLength={LABEL_MAX} error={errors.label} onChange={(e) => update({ label: withLabel(row.label, draft.locale, e.target.value) })} />
      <Checkbox label="Required: a respondent must answer it" checked={row.required} onChange={(e) => update({ required: e.target.checked })} aria-label={`Question ${n} is required`} />
      {isChoice(row.type) && <OptionRows row={row} index={index} locale={draft.locale} errors={errors} update={update} />}
      {row.type === 'text' && <TextInput label={`Question ${n} longest answer (characters)`} inputMode="numeric" value={row.maxLength} error={errors.maxLength} onChange={(e) => update({ maxLength: e.target.value })} help={`Leave empty for the longest allowed, ${TEXT_MAX}.`} />}
      {template && isScale(row.type) && <TextInput label={`Question ${n} benchmark key`} value={row.benchmarkKey} error={errors.benchmarkKey} onChange={(e) => update({ benchmarkKey: e.target.value })} help="Stores' answers to this question are compared by this key. Leave empty for none." />}
      {!template && row.benchmarkKey && <p className="text-small text-muted">Compared with other stores as <code className="text-mono">{row.benchmarkKey}</code>. It comes from the template and cannot be changed.</p>}
      {extras?.({ row, index, draft, errors, update })}
      <div className="inline">
        <Button disabled={index === 0} onClick={() => move(-1)}>Move question {n} up</Button>
        <Button disabled={index === count - 1} onClick={() => move(1)}>Move question {n} down</Button>
        <Button variant="danger" onClick={remove}>Remove question {n}</Button>
      </div>
    </li>
  );
}

/**
 * The whole question list in one view (TASK-034, option A): add, remove, move up or down and configure every field of every
 * question. `extras({ row, index, draft, errors, update })` renders the page and "show only if" controls (slice 3). `template` allows benchmark keys.
 */
export function QuestionList({ draft, setDraft, check, template = false, disabled = false, extras }) {
  const [addType, setAddType] = useState('nps');
  const rows = draft.questions;
  const setRows = (next) => setDraft((d) => ({ ...d, questions: typeof next === 'function' ? next(d.questions) : next }));
  const full = rows.length >= MAX_QUESTIONS;
  return (
    <fieldset className="fieldset--plain stack" disabled={disabled}>
      {check.general.map((g) => <p key={g} className="field-error" role="alert">{g}</p>)}
      <ol className="stack list-reset">
        {rows.map((row, index) => (
          <QuestionCard
            key={row.id} row={row} index={index} count={rows.length} draft={draft} errors={check.rows[row.id] ?? {}} template={template}
            update={(patch) => setRows((all) => all.map((r) => (r.id === row.id ? { ...r, ...patch } : r)))}
            remove={() => setRows((all) => all.filter((r) => r.id !== row.id))}
            move={(by) => setRows((all) => moveRow(all, index, by))}
            extras={extras}
          />
        ))}
      </ol>
      <div className="inline">
        <Select label="Question type to add" value={addType} onChange={(e) => setAddType(e.target.value)} options={TYPES.map((t) => ({ value: t, label: QUESTION_TYPE[t] }))} />
        <Button disabled={full} onClick={() => setRows((all) => [...all, newQuestion(addType, all)])}>Add question</Button>
        {full && <span className="text-small text-muted">A version holds at most {MAX_QUESTIONS} questions.</span>}
      </div>
    </fieldset>
  );
}
