import type { ReactNode, SVGProps } from "react";

export type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & { size?: number };

// Icons are decorative: the button or link around one carries the accessible name.
export function Icon({ size = 24, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const PlusIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 5.25v13.5M5.25 12h13.5" />
  </Icon>
);

export const CloseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Icon>
);

export const CheckIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5.5 12.5l4 4 9-9.5" />
  </Icon>
);

export const ChevronRightIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9.5 5.5L16 12l-6.5 6.5" />
  </Icon>
);

export const ChevronDownIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5.5 9.5L12 16l6.5-6.5" />
  </Icon>
);

export const CalendarIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.75" y="5.25" width="16.5" height="15" rx="2" />
    <path d="M3.75 9.75h16.5M8.25 3v4M15.75 3v4" />
  </Icon>
);

export const SunIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="3.75" />
    <path d="M12 2.75v1.5M12 19.75v1.5M2.75 12h1.5M19.75 12h1.5M5.46 5.46l1.06 1.06M17.48 17.48l1.06 1.06M5.46 18.54l1.06-1.06M17.48 6.52l1.06-1.06" />
  </Icon>
);

export const MonitorIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="4.5" width="18" height="12" rx="1.5" />
    <path d="M9 20h6M12 16.5V20" />
  </Icon>
);

export const TrashIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4.5 6.75h15M9.75 6.75V4.5h4.5v2.25M6.75 6.75l.9 12.75h8.7l.9-12.75M10.25 10.5v5.5M13.75 10.5v5.5" />
  </Icon>
);

export const StepsIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M10.5 6.5h9M10.5 12h9M10.5 17.5h9M3.75 6.75l1.5 1.5 2.5-2.75" />
    <circle cx="5.5" cy="12" r="1.75" />
    <circle cx="5.5" cy="17.5" r="1.75" />
  </Icon>
);

export const NoteIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 6.5h14M5 11.5h14M5 16.5h9" />
  </Icon>
);

export const TimerIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 3.75h10M7 20.25h10M8 3.75c0 4.5 8 4.5 8 8.25s-8 3.75-8 8.25M16 3.75c0 4.5-8 4.5-8 8.25s8 3.75 8 8.25" />
  </Icon>
);

export const SendIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M20.25 3.75L3.75 10.5l6.75 3 3 6.75 6.75-16.5zM10.5 13.5l4.5-4.5" />
  </Icon>
);

export const LogOutIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M14.25 4.5H18a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-3.75M10 8l-4 4 4 4M6 12h9.5" />
  </Icon>
);

export const PinIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9 3.75h6M10 3.75v5.5l-3 4h10l-3-4v-5.5M12 13.25v7" />
  </Icon>
);

export const FlagIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 20.25v-16M6 4.75h10.5l-2 3.75 2 3.75H6" />
  </Icon>
);

export const BellIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.75 16.5v-5.25a5.25 5.25 0 0 1 10.5 0v5.25l1.5 1.75H5.25z" />
    <path d="M10 20.25a2 2 0 0 0 4 0" />
  </Icon>
);

export const ChartIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 19.25v-6.5M12 19.25V5.75M17.5 19.25v-9.5" />
  </Icon>
);

export const ArrowUpRightIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7.5 16.5l9-9M9 7.5h7.5V15" />
  </Icon>
);

export const EyeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M2.75 12s3.5-6.25 9.25-6.25S21.25 12 21.25 12 17.75 18.25 12 18.25 2.75 12 2.75 12z" />
    <circle cx="12" cy="12" r="2.75" />
  </Icon>
);

export const EyeOffIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M9.9 6.05A9 9 0 0 1 12 5.75c5.75 0 9.25 6.25 9.25 6.25a16.3 16.3 0 0 1-2.4 3.1M6.5 7.6A16 16 0 0 0 2.75 12S6.25 18.25 12 18.25a8.7 8.7 0 0 0 4.1-1" />
    <path d="M10.05 10.05a2.75 2.75 0 0 0 3.9 3.9M4.75 4.75l14.5 14.5" />
  </Icon>
);

export const PlayIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8 5.75v12.5L18.25 12z" />
  </Icon>
);

export const PauseIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M8.75 5.75v12.5M15.25 5.75v12.5" />
  </Icon>
);

export const MicIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="9" y="3.75" width="6" height="10.5" rx="3" />
    <path d="M5.75 11.25a6.25 6.25 0 0 0 12.5 0M12 17.5v2.75" />
  </Icon>
);

export const LineIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6.5 3.75v16.5" />
    <circle cx="6.5" cy="8" r="1.75" />
    <circle cx="6.5" cy="15.5" r="1.75" />
    <path d="M10.5 8h9M10.5 15.5h6" />
  </Icon>
);

export const ClockIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.25" />
    <path d="M12 7.5V12l3 2" />
  </Icon>
);
