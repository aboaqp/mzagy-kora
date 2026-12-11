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
  duotone,
}: { id: NavDestinationId } & IconComponentProps) {
  switch (id) {
    case 'dashboard':
      return <DashboardIcon className={className} duotone={duotone} />;
    case 'teams':
      return <TeamsIcon className={className} duotone={duotone} />;
    case 'planner':
      return <PlannerIcon className={className} duotone={duotone} />;
    case 'compare':
      return <CompareIcon className={className} duotone={duotone} />;
    case 'explore':
      return <ExploreIcon className={className} duotone={duotone} />;
  }
}
