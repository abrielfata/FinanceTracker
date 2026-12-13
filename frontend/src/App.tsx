import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { useEffect, useState, lazy, Suspense } from 'react';
import { useAuthStore } from './store/useAuthStore';
import api from './lib/axios';
import { Toaster } from 'react-hot-toast';

// Layouts
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';

// Lazy-loaded Pages for performance code-splitting
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Transaksi = lazy(() => import('./pages/Transaksi'));
const Budget = lazy(() => import('./pages/Budget'));
const Tagihan = lazy(() => import('./pages/Tagihan'));
const Pengaturan = lazy(() => import('./pages/Pengaturan'));
const SavingGoals = lazy(() => import('./pages/SavingGoals'));

function PageLoader() {
  return (
    <div className="px-4 sm:px-6 md:px-[44px] pt-lg max-w-[1500px] mx-auto w-full min-w-0 animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between mb-lg gap-4">
        <div className="skeleton-shimmer w-52 h-11 rounded-xl" />
        <div className="skeleton-shimmer w-40 h-11 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-gutter">
        <div className="skeleton-shimmer md:col-span-6 h-[180px] rounded-3xl" />
        <div className="skeleton-shimmer md:col-span-6 h-[180px] rounded-3xl" />
      </div>
    </div>
  );
}

function AppLayoutWrapper() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

function DashboardEntry() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  if (import.meta.env.DEV && !isAuthenticated) {
    return <Navigate to="/design-preview" replace />;
  }

  return <ProtectedRoute />;
}

function DashboardDesignPreview() {
  if (!import.meta.env.DEV) return <Navigate to="/login" replace />;

  return (
    <AppLayout preview>
      <Dashboard preview previewName="Ari Pratama" />
    </AppLayout>
  );
}

function App() {
  const { setAuth } = useAuthStore();
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSlowStartup, setIsSlowStartup] = useState(false);

  useEffect(() => {
    const slowTimer = setTimeout(() => {
      setIsSlowStartup(true);
    }, 3000);

    // On app startup, attempt a silent token refresh via httpOnly cookie.
    // If no cookie exists (user never logged in), this will 401 and we proceed to login.
    const initAuth = async () => {
      try {
        // Step 1: refresh → get new access token
        const refreshRes = await api.post('/auth/refresh', {}, { timeout: 25000 });
        const accessToken: string = refreshRes.data.accessToken;

        // Step 2: fetch user profile with the new token
        const meRes = await api.get('/auth/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });

        // Step 3: persist in Zustand store
        setAuth(meRes.data.user, accessToken);
      } catch {
        // No valid refresh cookie — user is not logged in, that's fine
      } finally {
        clearTimeout(slowTimer);
        setIsInitializing(false);
      }
    };

    initAuth();
    return () => clearTimeout(slowTimer);
  }, [setAuth]);

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#F7F6F0] flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-5 animate-fade-in">
          <div className="relative flex items-center justify-center w-24 h-24">
            <div className="absolute inset-0 rounded-full border-[3px] border-primary/10"></div>
            <div
              className="absolute inset-0 rounded-full border-[3px] border-primary border-t-transparent animate-spin"
              style={{ animationDuration: '1.05s' }}
            ></div>
            <img
              src="/logo.png"
              alt="Logo FiTrack"
              width="52"
              height="52"
              className="w-13 h-13 object-contain animate-pulse-soft"
            />
          </div>
          <div className="text-center space-y-1.5">
            <span className="font-headline text-2xl font-bold text-on-surface tracking-tight block">FiTrack</span>
            <p className="text-xs font-medium text-on-surface-variant transition-opacity duration-300">
              {isSlowStartup ? 'Menghubungkan ke server, mohon tunggu sebentar...' : 'Menyiapkan ruang keuanganmu...'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Toaster position="top-center" reverseOrder={false} />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route path="/design-preview" element={<DashboardDesignPreview />} />
          <Route element={<DashboardEntry />}>
            <Route element={<AppLayoutWrapper />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transaksi" element={<Transaksi />} />
              <Route path="/budget" element={<Budget />} />
              <Route path="/tagihan" element={<Tagihan />} />
              <Route path="/tabungan" element={<SavingGoals />} />
              <Route path="/pengaturan" element={<Pengaturan />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}


export default App;
