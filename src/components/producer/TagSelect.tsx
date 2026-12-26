import { useEffect, useId, useRef, useState } from 'react';
import { sustainabilityTags, tagNames } from '../../data/sustainabilityTags';
import { Icon } from './Icon';

/** Lista desplegable con casillas para elegir etiquetas sustentables. */
export function TagSelect({ labelId, value, onChange, }: { labelId: string; value: number[]; onChange: (value: number[]) => void; }) {

  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();
  const selected = tagNames(value);

  useEffect(() => {

    if (!open) {
      return;
    }

    function outside(event: PointerEvent) {

      if (!ref.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function escape(event: KeyboardEvent) {

      if (event.key === 'Escape') {
        setOpen(false);

        ref.current?.querySelector('button')?.focus();
      }
    }

    document.addEventListener('pointerdown', outside);

    document.addEventListener('keydown', escape);

    return () => {

      document.removeEventListener('pointerdown', outside);

      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  function toggle(id: number) {

    onChange(
      value.includes(id)
        ? value.filter((item) => item !== id)
        : [...value, id].sort((a, b) => a - b),
    );
  }

  return (
    <div className={'tag-select' + (open ? ' open' : '')} ref={ref}>
      <button
        type="button"
        className="tag-select-trigger"
        aria-expanded={open}
        aria-controls={listId}
        aria-labelledby={labelId + ' ' + listId + '-value'}
        onClick={() => setOpen(!open)}
      >
        <span
          id={listId + '-value'}
          className={selected.length ? '' : 'tag-select-placeholder'}
        >
          {selected.length ? selected.join('; ') : 'Selecciona tus etiquetas'}
        </span>
        <Icon name="chevron" />
      </button>
      {open && (
        <ul id={listId} className="tag-select-list" aria-labelledby={labelId}>
          {sustainabilityTags.map((tag) => (
            <li key={tag.id}>
              <label>
                <input
                  type="checkbox"
                  checked={value.includes(tag.id)}
                  onChange={() => toggle(tag.id)}
                />
                <span className="tag-check" aria-hidden="true">
                  <Icon name="check" size={14} />
                </span>
                <Icon name={tag.icon} />
                {tag.name}
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
