export type NavDestinationId = 'dashboard' | 'teams' | 'planner' | 'compare' | 'explore';

export function NavIcon({ id }: { id: NavDestinationId }) {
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
      className="h-5 w-5 shrink-0"
    >
      {id === 'dashboard' && (
        <>
          <rect x="4" y="4" width="7" height="7" rx="1" />
          <rect x="13" y="4" width="7" height="7" rx="1" />
          <rect x="4" y="13" width="7" height="7" rx="1" />
          <rect x="13" y="13" width="7" height="7" rx="1" />
        </>
      )}
      {id === 'teams' && (
        <>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19c.8-2.8 2.9-4.2 5.5-4.2s4.7 1.4 5.5 4.2" />
          <path d="M15.5 5.4a3 3 0 0 1 0 5.2" />
          <path d="M17.8 15.2c1.4.7 2.4 2 2.9 3.8" />
        </>
      )}
      {id === 'planner' && (
        <>
          <rect x="4" y="5" width="16" height="16" rx="2" />
          <path d="M4 10h16" />
          <path d="M8 3v4" />
          <path d="M16 3v4" />
        </>
      )}
      {id === 'compare' && (
        <>
          <path d="M8 20V6" />
          <path d="M5 9l3-3 3 3" />
          <path d="M16 4v14" />
          <path d="M13 15l3 3 3-3" />
        </>
      )}
      {id === 'explore' && (
        <>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M15 9l-1.6 4.4L9 15l1.6-4.4L15 9Z" />
        </>
      )}
    </svg>
  );
}
