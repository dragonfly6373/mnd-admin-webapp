import { Button, IconButton, Select, TextArea, TextInput } from '@common/components/ui';
import { newRule, OPERATORS } from '../utils/promotion-form.js';
import { ATTRIBUTE_HELP, errorKey, RULE_MAX } from '../utils/pricing-form.js';

/**
 * Promotion or target rules: an attribute, an operator and its values. `list` is the error-key prefix
 * (`rules`, `applicationMethod.targetRules`), `idPrefix` makes the field IDs unique on the page.
 */
export function RuleListEditor({ list, idPrefix, noun = 'rule', rules, onChange, errorFor }) {
  const id = (index, field) => `${idPrefix}-${index}-${field}`;
  const set = (key, patch) => onChange(rules.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <div className="stack">
      {rules.map((rule, index) => (
        <fieldset key={rule.key} className="stack">
          <legend>{noun.charAt(0).toUpperCase() + noun.slice(1)} {index + 1}</legend>
          <div className="form-grid">
            <TextInput id={id(index, 'attribute')} label="Attribute" required maxLength={100} value={rule.attribute} onChange={(e) => set(rule.key, { attribute: e.target.value })} error={errorFor(errorKey(list, index, 'attribute'))} help={ATTRIBUTE_HELP} spellCheck={false} autoComplete="off" />
            <Select id={id(index, 'operator')} label="Operator" required value={rule.operator} onChange={(e) => set(rule.key, { operator: e.target.value })} options={OPERATORS} />
            <TextArea id={id(index, 'values')} label="Values" required rows={2} value={rule.values} onChange={(e) => set(rule.key, { values: e.target.value })} error={errorFor(errorKey(list, index, 'values'))} help="One per line, or separated by commas. A comparison takes one number." spellCheck={false} />
            <TextInput id={id(index, 'description')} label="Description" maxLength={500} value={rule.description} onChange={(e) => set(rule.key, { description: e.target.value })} error={errorFor(errorKey(list, index, 'description'))} autoComplete="off" />
          </div>
          <div className="inline">
            <IconButton icon="delete-outline" label={`Remove ${noun} ${index + 1}`} onClick={() => onChange(rules.filter((r) => r.key !== rule.key))} />
          </div>
        </fieldset>
      ))}
      {rules.length < RULE_MAX && (
        <div className="inline">
          <Button id={`${idPrefix}-add`} icon="plus" onClick={() => onChange([...rules, newRule()])}>Add {noun}</Button>
        </div>
      )}
    </div>
  );
}

/** The error-summary field IDs and labels of a rule list. */
export function ruleFieldIds(list, idPrefix, rules, label) {
  const fieldIds = { [list]: `${idPrefix}-add` };
  const labels = { [list]: label };
  rules.forEach((_, index) => {
    for (const f of ['attribute', 'values', 'description']) {
      fieldIds[errorKey(list, index, f)] = `${idPrefix}-${index}-${f}`;
      labels[errorKey(list, index, f)] = `${label} ${index + 1} ${f}`;
    }
  });
  return { fieldIds, labels };
}
