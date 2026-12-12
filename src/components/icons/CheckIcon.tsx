import { IconSvg, type IconComponentProps } from './IconSvg';

export function CheckIcon({
  className = 'h-5 w-5 shrink-0',
}: IconComponentProps) {
  return (
    <IconSvg className={className}>
      <path d="M4.5 12.5l5 5L19.5 7" />
    </IconSvg>
  );
}
