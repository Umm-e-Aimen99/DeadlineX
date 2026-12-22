// App.jsx - the list of pages (routes).
import { useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { api, getToken } from './api.js';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import Register from './pages/Register.jsx';
import Login from './pages/Login.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import SharedNote from './pages/SharedNote.jsx';
import Privacy from './pages/Privacy.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Subjects from './pages/Subjects.jsx';
import Tasks from './pages/Tasks.jsx';
import Notes from './pages/Notes.jsx';
import Performance from './pages/Performance.jsx';
import Messages from './pages/Messages.jsx';
import Profile from './pages/Profile.jsx';
import Settings from './pages/Settings.jsx';
import Classroom from './pages/Classroom.jsx';
import Plan from './pages/Plan.jsx';
import Admin from './pages/Admin.jsx';

// Pages inside <RequireLogin> are blocked for visitors without a token
function RequireLogin({ children }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

// Admin screen guard: asks the SERVER for the role. Anyone who is not an Admin goes back to the dashboard.
function RequireAdmin({ children }) {
  const [role, setRole] = useState(null);
  useEffect(() => {
    api.get('/profile').then((u) => setRole(u.Role)).catch(() => setRole('none'));
  }, []);
  if (role === null) return <p className="muted" style={{ padding: 24 }}>Checking access...</p>;
  return role === 'Admin' ? children : <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<Landing />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/shared/:token" element={<SharedNote />} />
      <Route path="/privacy" element={<Privacy />} />

      {/* Private pages: all share the same sidebar layout */}
      <Route element={<RequireLogin><Layout /></RequireLogin>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/subjects" element={<Subjects />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/notes" element={<Notes />} />
        <Route path="/performance" element={<Performance />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/classroom" element={<Classroom />} />
        <Route path="/plan" element={<Plan />} />
        <Route path="/admin" element={<RequireAdmin><Admin /></RequireAdmin>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
