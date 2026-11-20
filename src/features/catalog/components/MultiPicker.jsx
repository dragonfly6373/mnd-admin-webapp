import { ChipList, Combobox } from '@common/components/ui';

/**
 * Pick several IDs: a combobox that adds one at a time, and the chosen ones as removable chips.
 * `options`: [{ value, label }]; chosen IDs missing from `options` (not loaded, or deleted) show their ID.
 */
export function MultiPicker({ label, chosenLabel, options, value, onChange, help, error, disabled = false, emptyText }) {
  const labelOf = (id) => options.find((o) => o.value === id)?.label ?? id;
  const remaining = options.filter((o) => !value.includes(o.value));
  return (
    <div className="stack stack--tight">
      {!disabled && (
        <Combobox
          label={label}
          options={remaining}
          value={null}
          onChange={(id) => id && onChange([...value, id])}
          help={help}
          error={error}
          emptyText="Nothing left to add"
        />
      )}
      {disabled && <p className="field-label">{chosenLabel}</p>}
      <ChipList
        label={chosenLabel}
        items={value.map((id) => ({ id, label: labelOf(id) }))}
        onRemove={(id) => onChange(value.filter((x) => x !== id))}
        emptyText={emptyText}
        disabled={disabled}
      />
    </div>
  );
}
