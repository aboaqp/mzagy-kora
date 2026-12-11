import { IconSvg, type IconComponentProps } from './IconSvg';

export function ExploreIcon({
  className = 'h-5 w-5 shrink-0',
  duotone = false,
}: IconComponentProps) {
  const secondaryClass = duotone ? 'stroke-neon-a-deep' : undefined;
  return (
    <IconSvg className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15 9l-1.6 4.4L9 15l1.6-4.4L15 9Z" className={secondaryClass} />
    </IconSvg>
  );
}
