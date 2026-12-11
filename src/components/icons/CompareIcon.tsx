import { IconSvg, type IconComponentProps } from './IconSvg';

// Vertical up/down arrows: direction-neutral, so never mirrored in RTL.
export function CompareIcon({
  className = 'h-5 w-5 shrink-0',
  duotone = false,
}: IconComponentProps) {
  const secondaryClass = duotone ? 'stroke-neon-b-deep' : undefined;
  return (
    <IconSvg className={className}>
      <path d="M8 20.5V6" />
      <path d="M5 9l3-3 3 3" />
      <path d="M16 3.5V18" className={secondaryClass} />
      <path d="M13 15l3 3 3-3" className={secondaryClass} />
    </IconSvg>
  );
}
