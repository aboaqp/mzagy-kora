import { IconSvg, type IconComponentProps } from './IconSvg';

export function MoonIcon({ className = 'h-5 w-5 shrink-0' }: IconComponentProps) {
  return (
    <IconSvg className={className}>
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </IconSvg>
  );
}
