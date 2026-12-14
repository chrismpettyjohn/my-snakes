import {useEffect, useState} from 'react';
import {CollectionColor, CollectionIcon} from '@snake/shared';
import {COLLECTION_GLYPH, COLLECTION_ICON_LABEL, CollectionTile} from '../../lib/icons';
import {Cell, cx, GlyphPicker, gradient, Icon, SwatchPicker} from '@ex-operato/design-kit';

const COLOR_OPTIONS = CollectionColor.options.map(c => ({value: c, color: gradient(c), label: c}));
const ICON_OPTIONS = CollectionIcon.options.map(g => ({value: g, glyph: COLLECTION_GLYPH[g], label: COLLECTION_ICON_LABEL[g]}));

export function CollectionIconPicker(p: {name?: string; icon?: CollectionIcon; color?: CollectionColor; readOnly?: boolean}) {
  const [icon, setIcon] = useState<CollectionIcon>('house');
  const [color, setColor] = useState<CollectionColor>('indigo');
  useEffect(() => {
    setIcon(CollectionIcon.safeParse(p.icon).data ?? 'house');
    setColor(CollectionColor.safeParse(p.color).data ?? 'indigo');
  }, [p.icon, p.color]);

  const [open, setOpen] = useState(false);
  const toggle = () => setOpen(o => !o);

  return (
    <>
      <Cell>
        <button type="button" className="coll-tile-btn" aria-label="Change icon" aria-expanded={open} disabled={p.readOnly} onClick={toggle}>
          <CollectionTile icon={icon} color={color} />
        </button>
        <input
          key={p.name ?? ''}
          name="name"
          required
          maxLength={80}
          placeholder="Name"
          aria-label="Name"
          defaultValue={p.name ?? ''}
          readOnly={p.readOnly}
          data-autofocus={!p.readOnly || undefined}
        />
        <button
          type="button"
          hidden={p.readOnly}
          className={cx('coll-toggle', open && 'open')}
          aria-label="Change icon"
          aria-expanded={open}
          onClick={toggle}
        >
          {Icon.chevron()}
        </button>
      </Cell>
      <input type="hidden" name="icon" value={icon} />
      <input type="hidden" name="color" value={color} />
      {open && (
        <Cell stack className="coll-picker">
          <SwatchPicker label="Colour" value={color} options={COLOR_OPTIONS} onChange={setColor} />
          <GlyphPicker label="Icon" value={icon} options={ICON_OPTIONS} color={gradient(color)} onChange={setIcon} />
        </Cell>
      )}
    </>
  );
}
