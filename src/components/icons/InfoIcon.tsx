import { IconSvg, type IconComponentProps } from './IconSvg';

export function InfoIcon({
  className = 'h-5 w-5 shrink-0',
}: IconComponentProps) {
  return (
    <IconSvg className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5" />
      <path d="M12 7.8h.01" />
    </IconSvg>
  );
}
