import { IconSvg, type IconComponentProps } from './IconSvg';

export function ShieldIcon({
  className = 'h-5 w-5 shrink-0',
}: IconComponentProps) {
  return (
    <IconSvg className={className}>
      <path d="M12 3.5l6.5 2.7v5.1c0 4.2-2.8 7.4-6.5 9.2-3.7-1.8-6.5-5-6.5-9.2V6.2L12 3.5z" />
      <path d="M9.8 9.8l4.4 4.4M14.2 9.8l-4.4 4.4" />
    </IconSvg>
  );
}
