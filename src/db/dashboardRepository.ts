import {
  getGroupsRepository,
  type GroupsAndPublicLeaguesRepository,
} from './groupsRepository';
import {
  getRepository,
  type PreferencesRepository,
  type TeamsRepository,
} from './teamsRepository';

export type DashboardRepository = TeamsRepository &
  PreferencesRepository &
  GroupsAndPublicLeaguesRepository;

let singleton: DashboardRepository | null = null;

export function getDashboardRepository(): DashboardRepository {
  if (!singleton) {
    singleton = { ...getRepository(), ...getGroupsRepository() };
  }
  return singleton;
}
