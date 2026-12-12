import { IconSvg, type IconComponentProps } from './IconSvg';

export function ExternalLinkIcon({
  className = 'h-5 w-5 shrink-0',
}: IconComponentProps) {
  return (
    <IconSvg className={className}>
      <path d="M13.5 4.5h6v6" />
      <path d="M19.5 4.5L11 13" />
      <path d="M11 5.5H7.5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V13" />
    </IconSvg>
  );
}
