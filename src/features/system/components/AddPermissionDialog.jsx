import { useState } from 'react';
import { Alert, Button, Checkbox, Dialog, TextInput, useNotify } from '@common/components/ui';
import { StepUpCancelledError } from '@features/iam';
import { useRolePermissionChange } from '../hooks/usePlatformRoles.js';
import { describePermissionFailure, permissionTitle } from '../utils/role-copy.js';

const matches = (p, text) => `${p.code} ${permissionTitle(p.code)} ${p.description ?? ''}`.toLowerCase().includes(text.trim().toLowerCase());

/**
 * Picker for the catalog permissions the role does not carry yet (search, multi-select). The grant call takes one code, and its step-up
 * proof is bound to `<roleId>:<code>`, so the codes are granted one by one and each asks for its own verification code. The first
 * cancel or refusal stops the run; what was already added stays added and is dropped from the selection.
 */
export function AddPermissionDialog({ role, catalog, onClose }) {
  const add = useRolePermissionChange('add', role.id);
  const { notify } = useNotify();
  const [filter, setFilter] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const options = (catalog.data ?? []).filter((p) => !role.permissions.includes(p.code));
  const shown = options.filter((p) => matches(p, filter));
  const chosen = options.filter((p) => picked.has(p.code));

  const toggle = (code) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });

  const submit = async () => {
    setBusy(true);
    let added = 0;
    let stop = null;
    for (const { code } of chosen) {
      try {
        await add.mutateAsync(code);
        added += 1;
        setPicked((prev) => {
          const next = new Set(prev);
          next.delete(code);
          return next;
        });
      } catch (failure) {
        stop = failure;
        break;
      }
    }
    setBusy(false);
    if (added) notify({ tone: 'success', title: added === 1 ? 'Permission added' : 'Permissions added', body: `${added} added to ${role.name}.` });
    if (!stop) onClose();
    else if (stop instanceof StepUpCancelledError) notify({ tone: 'info', title: 'Not added', body: added ? 'Verification was cancelled; the rest were not added.' : 'Verification was cancelled.' });
    else notify({ tone: 'warning', title: 'Permission not added', body: describePermissionFailure(stop) });
  };

  return (
    <Dialog
      open
      onClose={() => !busy && onClose()}
      title={`Add permissions to ${role.name}`}
      description="Each permission asks for a verification code."
      actions={
        <>
          <Button variant="primary" disabled={chosen.length === 0} pending={busy} pendingLabel="Adding…" onClick={submit}>
            {chosen.length > 1 ? `Add ${chosen.length} permissions` : 'Add selected'}
          </Button>
          <Button disabled={busy} onClick={onClose}>Cancel</Button>
        </>
      }
    >
      <div className="stack">
        {catalog.error && <Alert tone="warning" title="The permission catalog could not be loaded.">Close this window and try again.</Alert>}
        <TextInput label="Search permissions" type="search" value={filter} onChange={(e) => setFilter(e.target.value)} data-autofocus />
        {catalog.isPending ? (
          <p className="text-muted">Loading…</p>
        ) : options.length === 0 ? (
          <p className="text-muted">Every catalog permission is already on this role.</p>
        ) : shown.length === 0 ? (
          <p className="text-muted">No permission matches the search.</p>
        ) : (
          <ul className="pick-list" aria-label="Permissions to add">
            {shown.map((p) => (
              <li key={p.code}>
                <Checkbox
                  label={permissionTitle(p.code)}
                  help={p.description ? `${p.code}: ${p.description}` : p.code}
                  checked={picked.has(p.code)}
                  disabled={busy}
                  onChange={() => toggle(p.code)}
                />
              </li>
            ))}
          </ul>
        )}
        <p className="text-small text-muted" aria-live="polite">{chosen.length} selected</p>
      </div>
    </Dialog>
  );
}
