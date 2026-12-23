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
        <input
          className="narrow"
          aria-label="Weight in grams"
          type="number"
          inputMode="decimal"
          step="any"
          min="0"
          placeholder="grams"
          value={p.value}
          onChange={e => p.onInput(e.currentTarget.value)}
        />
      }
    />
  );
}
