import { Route, Routes } from 'react-router';
import { ComparePage } from './pages/ComparePage';
import { DashboardPage } from './pages/DashboardPage';
import { ExplorePage } from './pages/ExplorePage';
import { GameweekPage } from './pages/GameweekPage';
import { HistoryPage } from './pages/HistoryPage';
import { LegalPage } from './pages/LegalPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlannerPage } from './pages/PlannerPage';
import { TeamsPage } from './pages/TeamsPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/teams" element={<TeamsPage />} />
      <Route path="/gameweek" element={<GameweekPage />} />
      <Route path="/history" element={<HistoryPage />} />
      <Route path="/planner" element={<PlannerPage />} />
      <Route path="/compare" element={<ComparePage />} />
      <Route path="/explore" element={<ExplorePage />} />
      <Route path="/legal" element={<LegalPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
