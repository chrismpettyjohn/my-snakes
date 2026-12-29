import type {CollectionColor, CollectionIcon, DeviceKind, SensorRole} from '@snake/shared';
import {Icon as KitIcon, IconTile, svgIcon, type GradientName} from '@ex-operato/design-kit';

export const Icon = {
  ...KitIcon,
  dots: () =>
    svgIcon(<>{[5, 12, 19].flatMap(y => [5, 12, 19].map(x => <rect key={`${x},${y}`} x={x - 2} y={y - 2} width="4" height="4" rx="1" />))}</>, {
      width: 1.9,
    }),
};

export const ZONE_GLYPH: Record<SensorRole, typeof KitIcon.bulb> = {
  hot: () =>
    svgIcon(
      <>
        <path d="M10 14.5V5a2 2 0 1 1 4 0v9.5a4 4 0 1 1-4 0Z" />
        <path d="M12 9v7" />
      </>,
    ),
  cold: KitIcon.snowflake,
  bask: KitIcon.bulb,
  rhp: () =>
    svgIcon(
      <>
        <rect x="3" y="4" width="18" height="6" rx="1.5" />
        <path d="M7 14c0 1.5 1.2 1.5 1.2 3S7 18.5 7 20M12 14c0 1.5 1.2 1.5 1.2 3S12 18.5 12 20M17 14c0 1.5 1.2 1.5 1.2 3S17 18.5 17 20" />
      </>,
    ),
};

export const PERSON_GLYPH = () =>
  svgIcon(
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20.5a7.5 7.5 0 0 1 15 0" />
    </>,
  );

export const TILE = {
  account: 'blue',
  herpstat: 'orange',
  govee: 'cyan',
  people: 'green',
  home: 'indigo',
  bridge: 'graphite',
} as const satisfies Record<string, GradientName>;

export const DEVICE_GLYPH: Record<DeviceKind, typeof KitIcon.bulb> = {herpstat: KitIcon.thermostat, govee: KitIcon.droplet};

export const DeviceTile = (p: {kind: DeviceKind}) => <IconTile color={TILE[p.kind]}>{DEVICE_GLYPH[p.kind]()}</IconTile>;

export const COLLECTION_GLYPH: Record<CollectionIcon, typeof KitIcon.bulb> = {
  house: KitIcon.house,
  bedroom: () =>
    svgIcon(
      <>
        <path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" />
        <circle cx="7" cy="11" r="1.6" />
      </>,
    ),
  living: () =>
    svgIcon(
      <>
        <path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3" />
        <path d="M3 13a2 2 0 0 1 4 0v1h10v-1a2 2 0 0 1 4 0v4H3z" />
        <path d="M5 17v2M19 17v2" />
      </>,
    ),
  office: KitIcon.monitor,
  upstairs: () =>
    svgIcon(
      <>
        <path d="M4 20h4v-4h4v-4h4V8h4" />
        <path d="M14 4h6v6M20 4l-6 6" />
      </>,
    ),
  basement: () =>
    svgIcon(
      <>
        <path d="M4 8h4v4h4v4h4v4h4" />
        <path d="M10 4 4 10M4 4v6h6" />
      </>,
    ),
  garage: () =>
    svgIcon(
      <>
        <path d="M3 10 12 4l9 6v10H3z" />
        <path d="M7 20v-7h10v7M7 16h10" />
      </>,
    ),
  closet: () =>
    svgIcon(
      <>
        <path d="M12 7a2 2 0 1 1 2-2c0 1-2 1.5-2 3" />
        <path d="M12 8 3 15a1 1 0 0 0 .6 1.8h16.8A1 1 0 0 0 21 15z" />
      </>,
    ),
  rack: () =>
    svgIcon(
      <>
        <rect x="4" y="3.5" width="16" height="17" rx="1.5" />
        <path d="M4 9.2h16M4 14.8h16M15 6.3h2M15 12h2M15 17.6h2" />
      </>,
    ),
  breeding: () =>
    svgIcon(
      <>
        <path d="M9 4c-2.5 0-4.5 4-4.5 7.5a4.5 4.5 0 0 0 9 0C13.5 8 11.5 4 9 4z" />
        <path d="M16 9c-1.8 0-3 2.5-3 5 0 .3 0 .6.1.9M16 9c1.8 0 3.5 2.7 3.5 5.2a3.5 3.5 0 0 1-5.6 2.8" />
      </>,
    ),
  quarantine: KitIcon.shield,
  building: KitIcon.building,
};

export const COLLECTION_ICON_LABEL: Record<CollectionIcon, string> = {
  house: 'House',
  bedroom: 'Bedroom',
  living: 'Living room',
  office: 'Office',
  upstairs: 'Upstairs',
  basement: 'Basement',
  garage: 'Garage',
  closet: 'Closet',
  rack: 'Rack',
  breeding: 'Breeding',
  quarantine: 'Quarantine',
  building: 'Other building',
};

export const CollectionTile = (p: {icon?: CollectionIcon; color?: CollectionColor}) => (
  <IconTile color={p.color ?? 'indigo'}>{(COLLECTION_GLYPH[p.icon!] ?? COLLECTION_GLYPH.house)()}</IconTile>
);
