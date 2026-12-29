import {MenuFit} from '../../lib/MenuFit';
import {cx, Icon, Menu, MenuItem} from '@ex-operato/design-kit';

export type Filter = {key: string; label: string; options: {value: string; label: string}[]};

export const yesNo = (key: string, label: string, yes: string, no: string): Filter => ({
  key,
  label,
  options: [
    {value: 'yes', label: yes},
    {value: 'no', label: no},
  ],
});

export function FilterMenu(p: {filter: Filter; value: string | null; onChange: (v: string | undefined) => void}) {
  const {label, options} = p.filter;
  const current = options.find(o => o.value === p.value);
  return (
    <Menu
      minWidth={200}
      trigger={t => (
        <button
          type="button"
          className={cx('log-filter', !!p.value && 'on')}
          aria-label={current ? `${label}: ${current.label}` : label}
          aria-haspopup="menu"
          aria-expanded={t.open}
          onClick={t.toggle}
        >
          {current?.label ?? p.value ?? label}
          {Icon.chevron()}
        </button>
      )}
    >
      <MenuFit />
      <MenuItem checked={!p.value} onSelect={() => p.onChange(undefined)}>
        Any
      </MenuItem>
      {options.map(o => (
        <MenuItem key={o.value} checked={o.value === p.value} onSelect={() => p.onChange(o.value)}>
          {o.label}
        </MenuItem>
      ))}
    </Menu>
  );
}
