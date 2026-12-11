import { IconSvg, type IconComponentProps } from './IconSvg';

export function TeamsIcon({
  className = 'h-5 w-5 shrink-0',
  duotone = false,
}: IconComponentProps) {
  const secondaryClass = duotone ? 'stroke-neon-b-deep' : undefined;
  return (
    <IconSvg className={className}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3.5 19c.8-2.8 2.9-4.2 5.5-4.2s4.7 1.4 5.5 4.2" />
      <path d="M15.7 5.3a3.2 3.2 0 0 1 0 5.4" className={secondaryClass} />
      <path d="M17.7 15.1c1.4.7 2.5 2 3 3.9" className={secondaryClass} />
    </IconSvg>
  );
}
