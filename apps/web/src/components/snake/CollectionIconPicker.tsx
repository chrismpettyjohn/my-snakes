import {Scroller} from '../../lib/Scroller';
import {CollectionColor, CollectionIcon} from '@snake/shared';
import {createEffect, createSignal, For, Show} from 'solid-js';
import {Icon, COLLECTION_COLOR, COLLECTION_GLYPH, COLLECTION_ICON_LABEL, CollectionTile} from '../../lib/icons';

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
      <div class="cell">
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
      </div>
      <input type="hidden" name="icon" value={icon()} />
      <input type="hidden" name="color" value={color()} />
      <Show when={open()}>
        <div class="cell coll-picker">
          <Scroller class="coll-swatches" label="Colour">
            <For each={CollectionColor.options}>
              {c => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={color() === c}
                  aria-label={c}
                  title={c}
                  class={`coll-swatch ${color() === c ? 'on' : ''}`}
                  style={{background: COLLECTION_COLOR[c]}}
                  onClick={() => setColor(c)}
                />
              )}
            </For>
          </Scroller>
          <Scroller class="coll-glyphs" label="Icon">
            <For each={CollectionIcon.options}>
              {g => (
                <button
                  type="button"
                  role="radio"
                  aria-checked={icon() === g}
                  class={`coll-glyph ${icon() === g ? 'on' : ''}`}
                  onClick={() => setIcon(g)}
                >
                  <span class="coll-glyph-ic" style={icon() === g ? {background: COLLECTION_COLOR[color()]} : undefined}>
                    {COLLECTION_GLYPH[g]()}
                  </span>
                  <span class="coll-glyph-label">{COLLECTION_ICON_LABEL[g]}</span>
                </button>
              )}
            </For>
          </Scroller>
        </div>
      </Show>
    </>
  );
}
