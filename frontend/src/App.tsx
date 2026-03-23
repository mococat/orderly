import { Routes, Route } from 'react-router-dom';
import { Layout } from './components/layout/Layout.tsx';
import { ToastProvider } from './components/common/Toast.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { TaskListPage } from './pages/TaskListPage.tsx';
import { DailyPage } from './pages/DailyPage.tsx';
import { WeeklyPage } from './pages/WeeklyPage.tsx';
import { MonthlyPage } from './pages/MonthlyPage.tsx';
import { KanbanPage } from './pages/KanbanPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';

function App() {
  return (
    <ToastProvider>
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/tasks" element={<TaskListPage />} />
        <Route path="/daily" element={<DailyPage />} />
        <Route path="/weekly" element={<WeeklyPage />} />
        <Route path="/monthly" element={<MonthlyPage />} />
        <Route path="/kanban" element={<KanbanPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
      </Routes>
    </Layout>
    </ToastProvider>
  );
}

export default App;
