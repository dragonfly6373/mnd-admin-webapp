import { Select, TextInput } from '@common/components/ui';
import { NAME_MAX, triggerChoices } from '../utils/survey-settings.js';

const AUDIENCES = [
  { value: 'customer', label: 'Customers' },
  { value: 'store_staff', label: 'Store staff' },
];

/**
 * The settings of a survey, shared by the create form and the edit drawer (TASK-034 slice 1). On an edit the trigger,
 * audience and period are fixed (the backend cannot change them), so they are shown by the page, not offered here.
 */
export function SurveySettingsFields({ draft, onChange, errors, platform, mode, disabled = false }) {
  const create = mode === 'create';
  const set = (key) => (event) => onChange({ [key]: event.target.value });
  return (
    <fieldset className="fieldset--plain stack" disabled={disabled}>
      <TextInput label="Name" value={draft.name} maxLength={NAME_MAX} onChange={set('name')} error={errors.name} required data-autofocus />
      {create && platform && (
        <Select label="Audience" value={draft.audience} options={AUDIENCES} error={errors.audience}
          onChange={(e) => onChange({ audience: e.target.value, ...(e.target.value === 'store_staff' && draft.trigger === 'post_delivery' ? { trigger: 'always_on' } : {}) })} />
      )}
      {create && <Select label="When it is sent" value={draft.trigger} options={triggerChoices(platform, draft.audience)} onChange={set('trigger')} error={errors.trigger} />}
      {create && draft.trigger === 'periodic' && <TextInput label="Repeats every (days)" inputMode="numeric" value={draft.periodDays} onChange={set('periodDays')} error={errors.periodDays} required />}
      <div className="form-grid">
        <TextInput label="Share of buyers asked" inputMode="decimal" value={draft.samplingRate} onChange={set('samplingRate')} error={errors.samplingRate} help="1 asks everyone; 0.5 asks about half." />
        <TextInput label="Days between invitations to one buyer" inputMode="numeric" value={draft.fatigueDays} onChange={set('fatigueDays')} error={errors.fatigueDays} />
        <TextInput label="Invitation valid for (days)" inputMode="numeric" value={draft.invitationTtlDays} onChange={set('invitationTtlDays')} error={errors.invitationTtlDays} />
        <TextInput label="Response limit" inputMode="numeric" value={draft.maxResponses} onChange={set('maxResponses')} error={errors.maxResponses} help="Leave empty for no limit." />
        <TextInput label="Opens" type="datetime-local" value={draft.opensAt} onChange={set('opensAt')} error={errors.opensAt} help="Leave empty to open when first published." />
        <TextInput label="Due" type="datetime-local" value={draft.closesAt} onChange={set('closesAt')} error={errors.closesAt} help="Leave empty for no due date." />
      </div>
    </fieldset>
  );
}
