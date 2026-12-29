import {useState} from 'react';

export function DateInput(p: {
  max?: string;
  name?: string;
  label: string;
  value?: string;
  required?: boolean;
  defaultValue?: string;
  type: 'date' | 'datetime-local';
  onChange?: (v: string) => void;
}) {
  const [own, setOwn] = useState(p.defaultValue ?? '');
  const value = p.value ?? own;
  return (
    <span className={value ? 'date-field' : 'date-field unset'}>
      <input
        className="end tint"
        name={p.name}
        type={p.type}
        aria-label={p.label}
        required={p.required}
        max={p.max}
        value={value}
        onChange={e => {
          setOwn(e.currentTarget.value);
          p.onChange?.(e.currentTarget.value);
        }}
        onClick={e => {
          try {
            e.currentTarget.showPicker();
          } catch {}
        }}
      />
      {!value && (
        <span className="date-unset" aria-hidden="true">
          Not set
        </span>
      )}
    </span>
  );
}
