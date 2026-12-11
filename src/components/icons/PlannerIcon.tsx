import { IconSvg, type IconComponentProps } from './IconSvg';

export function PlannerIcon({
  className = 'h-5 w-5 shrink-0',
  duotone = false,
}: IconComponentProps) {
  const secondaryClass = duotone ? 'stroke-neon-a-deep' : undefined;
  return (
    <IconSvg className={className}>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M4 10h16" />
      <path d="M8.5 3v4" />
      <path d="M15.5 3v4" />
      <path d="M8 14.5h8" className={secondaryClass} />
      <path d="M8 17.5h5" className={secondaryClass} />
    </IconSvg>
  );
}
