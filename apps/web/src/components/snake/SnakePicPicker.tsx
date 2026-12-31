import {toThumb} from '../../lib/image';
import {toastError} from '../../lib/toast';
import {cx, Icon} from '@ex-operato/design-kit';
import {SnakeAvatar, type Snake} from '@snake/shared';
import {AnimatedSnake, avatarFor, SnakePic} from '../../lib/art';

const LABELS: Record<SnakeAvatar, string> = {
  'ball-python': 'Ball Python',
  mojave: 'Mojave',
  'california-king': 'California King',
  'mexican-black-king': 'Mexican Black King',
  'pueblan-milk': 'Pueblan Milk',
  hognose: 'Hognose',
  blue: 'Blue',
  purple: 'Purple',
  teal: 'Teal',
  gold: 'Gold',
  pink: 'Pink',
};

type Value = Pick<Snake, 'photo' | 'avatar'>;

export function SnakePicPicker(p: {
  s: Pick<Snake, 'name' | 'species'> & Value;
  open: boolean;
  onToggle: (open: boolean) => void;
  onChange: (v: Value) => void;
}) {
  const {open} = p;
  const current = p.s.photo ? null : avatarFor(p.s);

  async function upload(file: File | undefined) {
    if (!file) return;
    try {
      p.onChange({photo: await toThumb(file), avatar: p.s.avatar});
      p.onToggle(false);
    } catch {
      toastError("Couldn't read that image");
    }
  }

  return (
    <div className="form-avatar">
      <button type="button" className="photo-pick" aria-label="Change picture" aria-expanded={open} onClick={() => p.onToggle(!open)}>
        <SnakePic s={p.s} size={96} />
      </button>
      {open && (
        <div className="pic-options">
          <label className="pic-option pic-upload" title="Upload photo">
            <input
              type="file"
              accept="image/*"
              aria-label="Upload photo"
              onChange={e => {
                void upload(e.currentTarget.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
            {Icon.plus()}
            <span>Upload</span>
          </label>
          {SnakeAvatar.options.map(id => (
            <button
              key={id}
              type="button"
              className={cx('pic-option', current === id && 'selected')}
              aria-label={LABELS[id]}
              aria-pressed={current === id}
              title={LABELS[id]}
              onClick={() => {
                p.onChange({photo: null, avatar: id});
                p.onToggle(false);
              }}
            >
              <AnimatedSnake avatar={id} size={56} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
