import {Cell} from '@ex-operato/design-kit';

export const parseGrams = (v: string) => {
  const n = Number(v);
  return v.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null;
};

export function WeightCell(p: {value: string; onInput: (v: string) => void}) {
  return (
    <Cell
      title="Weight"
      trailing={
        <label className="weight-field">
          <input
            className="narrow"
            aria-label="Weight in grams"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            placeholder="0"
            data-autofocus
            ref={focusOnMount}
            value={p.value}
            onChange={e => p.onInput(e.currentTarget.value)}
          />
          <span aria-hidden="true">g</span>
        </label>
      }
    />
  );
}

const focusOnMount = (el: HTMLInputElement | null) => {
  if (el?.closest('dialog')?.open) el.focus();
};
