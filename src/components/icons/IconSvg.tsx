import type { ReactNode } from 'react';

export interface IconComponentProps {
  className?: string;
  duotone?: boolean;
}

// Shared 24x24 grid, stroke, and alignment for every nav icon.
// Colour comes from currentColor so active/inactive states are
// controlled by the enclosing control, never by the icon itself.
// When duotone is set, secondary strokes use the deep neon shades
// (readable on the lime active background) instead of currentColor.
export function IconSvg({ children, className }: { children: ReactNode; className: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}
