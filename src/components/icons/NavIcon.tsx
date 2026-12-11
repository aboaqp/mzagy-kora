import { CompareIcon } from './CompareIcon';
import { DashboardIcon } from './DashboardIcon';
import { ExploreIcon } from './ExploreIcon';
import type { IconComponentProps } from './IconSvg';
import { PlannerIcon } from './PlannerIcon';
import { TeamsIcon } from './TeamsIcon';

export type NavDestinationId = 'dashboard' | 'teams' | 'planner' | 'compare' | 'explore';

// All five glyphs are direction-neutral (grid, people, calendar,
// vertical arrows, compass), so none are mirrored in RTL.
export function NavIcon({
  id,
  className,
}: { id: NavDestinationId } & IconComponentProps) {
  switch (id) {
    case 'dashboard':
      return <DashboardIcon className={className} />;
    case 'teams':
      return <TeamsIcon className={className} />;
    case 'planner':
      return <PlannerIcon className={className} />;
    case 'compare':
      return <CompareIcon className={className} />;
    case 'explore':
      return <ExploreIcon className={className} />;
  }
}
