import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import HerderDashboard from './pages/HerderDashboard';
import VetDashboard from './pages/VetDashboard';
import SheepDetailsPage from './pages/SheepDetailsPage';
import VetDirectoryPage from './pages/VetDirectoryPage';
import AdminDashboard from './pages/AdminDashboard';

function ProtectedByRole({ allowedRoles, children }) {
  const { user, initializing } = useAuth();
  if (initializing) {
    return <div className="min-h-screen flex items-center justify-center text-slate-600">Loading...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallback =
      user.role === 'herder'
        ? '/herder/dashboard'
        : user.role === 'veterinarian'
        ? '/vet/dashboard'
        : user.role === 'admin'
        ? '/admin/dashboard'
        : '/login';
    return <Navigate to={fallback} replace />;
  }
  return children;
}

export default function App() {
  const { user } = useAuth();

  const homeRedirect = !user
    ? '/login'
    : user.role === 'herder'
    ? '/herder/dashboard'
    : user.role === 'veterinarian'
    ? '/vet/dashboard'
    : user.role === 'admin'
    ? '/admin/dashboard'
    : '/login';

  return (
    <Routes>
      <Route path="/" element={<Navigate to={homeRedirect} replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        path="/herder/dashboard"
        element={
          <ProtectedByRole allowedRoles={['herder']}>
            <HerderDashboard />
          </ProtectedByRole>
        }
      />
      <Route
        path="/vet/dashboard"
        element={
          <ProtectedByRole allowedRoles={['veterinarian']}>
            <VetDashboard />
          </ProtectedByRole>
        }
      />
      <Route
        path="/veterinarians"
        element={
          <ProtectedByRole allowedRoles={['herder', 'veterinarian', 'admin']}>
            <VetDirectoryPage />
          </ProtectedByRole>
        }
      />
      <Route
        path="/admin/dashboard"
        element={
          <ProtectedByRole allowedRoles={['admin']}>
            <AdminDashboard />
          </ProtectedByRole>
        }
      />
      <Route
        path="/animal/:id"
        element={
          <ProtectedByRole allowedRoles={['herder', 'veterinarian', 'admin']}>
            <SheepDetailsPage />
          </ProtectedByRole>
        }
      />
      <Route
        path="/sheep/:id"
        element={
          <ProtectedByRole allowedRoles={['herder', 'veterinarian', 'admin']}>
            <SheepDetailsPage />
          </ProtectedByRole>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
