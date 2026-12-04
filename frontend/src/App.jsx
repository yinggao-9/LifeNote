import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Login from './pages/Login';
import Register from './pages/Register';
import Home from './pages/Home';
import Tasks from './pages/Tasks';
import Calendar from './pages/Calendar';
import Me from './pages/Me';

// Legacy deep links redirect into the sheet-based URLs.
function TaskRedirect() {
  const { id } = useParams();
  return <Navigate to={`/tasks?task=${id}`} replace />;
}

function DocRedirect() {
  const { id } = useParams();
  return <Navigate to={`/?doc=${id}`} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Old routes kept as redirects so shared links still work */}
      <Route path="/tasks/:id" element={<TaskRedirect />} />
      <Route path="/documents/:id" element={<DocRedirect />} />
      <Route path="/board" element={<Navigate to="/" replace />} />
      <Route path="/reminders" element={<Navigate to="/" replace />} />
      <Route path="/summary" element={<Navigate to="/me" replace />} />
      <Route path="/postponements" element={<Navigate to="/tasks?tab=history" replace />} />
      <Route path="/settings" element={<Navigate to="/me?tab=account" replace />} />
      <Route path="/documents" element={<Navigate to="/?history=1" replace />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Home />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/me" element={<Me />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
