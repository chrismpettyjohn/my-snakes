import {createEffect, createSignal, Show} from 'solid-js';
import {CollectionColor, CollectionIcon} from '@snake/shared';
import {Cell, GlyphPicker, gradient, Icon, SwatchPicker} from '@ex-operato/design-kit';
import {COLLECTION_GLYPH, COLLECTION_ICON_LABEL, CollectionTile} from '../../lib/icons';

const COLOR_OPTIONS = CollectionColor.options.map(c => ({value: c, color: gradient(c), label: c}));
const ICON_OPTIONS = CollectionIcon.options.map(g => ({value: g, glyph: COLLECTION_GLYPH[g], label: COLLECTION_ICON_LABEL[g]}));

export function CollectionIconPicker(p: {name?: string; icon?: CollectionIcon; color?: CollectionColor; readOnly?: boolean}) {
  const [icon, setIcon] = createSignal<CollectionIcon>('house');
  const [color, setColor] = createSignal<CollectionColor>('indigo');
  createEffect(() => {
    setIcon(CollectionIcon.safeParse(p.icon).data ?? 'house');
    setColor(CollectionColor.safeParse(p.color).data ?? 'indigo');
  });

  const [open, setOpen] = createSignal(false);
  const toggle = () => setOpen(o => !o);

  return (
    <>
      <Cell>
        <button type="button" class="coll-tile-btn" aria-label="Change icon" aria-expanded={open()} disabled={p.readOnly} onClick={toggle}>
          <CollectionTile icon={icon()} color={color()} />
        </button>
        <input
          name="name"
          required
          maxLength={80}
          placeholder="Name"
          aria-label="Name"
          value={p.name ?? ''}
          readOnly={p.readOnly}
          autofocus={!p.readOnly}
        />
        <button
          type="button"
          hidden={p.readOnly}
          class="coll-toggle"
          classList={{open: open()}}
          aria-label="Change icon"
          aria-expanded={open()}
          onClick={toggle}
        >
          {Icon.chevron()}
        </button>
      </Cell>
      <input type="hidden" name="icon" value={icon()} />
      <input type="hidden" name="color" value={color()} />
      <Show when={open()}>
        <Cell stack class="coll-picker">
          <SwatchPicker label="Colour" value={color()} options={COLOR_OPTIONS} onChange={setColor} />
          <GlyphPicker label="Icon" value={icon()} options={ICON_OPTIONS} color={gradient(color())} onChange={setIcon} />
        </Cell>
      </Show>
    </>
  );
}
