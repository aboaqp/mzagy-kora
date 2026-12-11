import { IconSvg, type IconComponentProps } from './IconSvg';

export function DashboardIcon({
  className = 'h-5 w-5 shrink-0',
  duotone = false,
}: IconComponentProps) {
  const secondaryClass = duotone ? 'stroke-neon-a-deep' : undefined;
  return (
    <IconSvg className={className}>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" className={secondaryClass} />
      <rect x="4" y="13" width="7" height="7" rx="1.5" className={secondaryClass} />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </IconSvg>
  );
}
