import { useId, useState } from 'react';
import { IconButton } from './Button.jsx';
import { Icon } from './Icon.jsx';
import { VisuallyHidden } from './VisuallyHidden.jsx';

const KB = 1024;
const sizeText = (bytes) => (bytes >= KB * KB ? `${(bytes / KB / KB).toFixed(1)} MB` : `${Math.ceil(bytes / KB)} KB`);

/** True when the file matches an `accept` list such as "image/*,.pdf" (same rules as the native input). */
export function matchesAccept(file, accept) {
  if (!accept) return true;
  return accept.split(',').map((a) => a.trim().toLowerCase()).some((rule) => {
    if (rule.startsWith('.')) return file.name.toLowerCase().endsWith(rule);
    if (rule.endsWith('/*')) return file.type.toLowerCase().startsWith(rule.slice(0, -1));
    return file.type.toLowerCase() === rule;
  });
}

/**
 * File picker with a drop zone (Plan 6). The real control is a native file input (keyboard: Tab to it, Enter/Space
 * opens the system picker); dragging files onto the zone is an extra. Files are checked against `accept` and
 * `maxSize`; rejected ones are listed with the reason, accepted ones go to `onFiles(files)`. Uploading is the
 * feature's job once the backend defines it.
 */
export function FileDrop({ label, accept, multiple = false, maxSize, onFiles, help }) {
  const id = useId();
  const [dragging, setDragging] = useState(false);
  const [rejected, setRejected] = useState([]);
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;

  const take = (fileList) => {
    const files = Array.from(fileList ?? []).slice(0, multiple ? undefined : 1);
    const accepted = [];
    const refused = [];
    for (const file of files) {
      if (!matchesAccept(file, accept)) refused.push(`${file.name}: this file type is not accepted.`);
      else if (maxSize && file.size > maxSize) refused.push(`${file.name}: larger than ${sizeText(maxSize)}.`);
      else accepted.push(file);
    }
    setRejected(refused);
    if (accepted.length) onFiles?.(accepted);
  };

  const rules = [accept && `Accepted: ${accept}`, maxSize && `up to ${sizeText(maxSize)} each`].filter(Boolean).join(', ');
  return (
    <div className="field">
      <div
        className={['file-drop', dragging && 'file-drop--active'].filter(Boolean).join(' ')}
        onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
        onDrop={(e) => { e.preventDefault(); setDragging(false); take(e.dataTransfer?.files); }}
      >
        <Icon name="file-upload-outline" />
        <p className="text-small">Drag {multiple ? 'files' : 'a file'} here, or</p>
        <label className="button" htmlFor={id}>{label}</label>
        <input
          id={id}
          type="file"
          className="visually-hidden"
          accept={accept}
          multiple={multiple}
          aria-describedby={[rejected.length ? errorId : null, helpId].filter(Boolean).join(' ')}
          onChange={(event) => {
            take(event.target.files);
            event.target.value = ''; // allow choosing the same file again
          }}
        />
        <p id={helpId} className="field-help">{[help, rules].filter(Boolean).join(' ')}</p>
      </div>
      {rejected.length > 0 && (
        <ul id={errorId} className="field-error" role="alert">
          {rejected.map((message) => (
            <li key={message}><VisuallyHidden>Error: </VisuallyHidden>{message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * Media thumbnails (Plan 6). `items`: [{ id, label, url? }]; without `url` a labelled placeholder is shown.
 * `onRemove(id)` adds a labelled remove button per tile.
 */
export function MediaGrid({ items, onRemove, label = 'Media' }) {
  return (
    <ul className="media-grid list-reset" aria-label={label}>
      {items.map((item) => (
        <li key={item.id} className="media-tile">
          {item.url ? <img src={item.url} alt={item.label} /> : <div className="media-placeholder">{item.label}</div>}
          {onRemove && <IconButton icon="delete-outline" label={`Remove ${item.label}`} onClick={() => onRemove(item.id)} />}
        </li>
      ))}
    </ul>
  );
}
