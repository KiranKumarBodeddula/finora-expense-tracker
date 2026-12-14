
import { useEffect, useRef, useState } from "react";
import { Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";

import Sidebar from "./components/Sidebar";
import Navbar from "./components/Navbar";
import MobileNav from "./components/MobileNav";
import ProductModeSetup from "./components/ProductModeSetup";
import ProtectedRoute from "./components/ProtectedRoute";
import { ProductModeProvider } from "./contexts/ProductModeContext.jsx";
import { useProductMode } from "./contexts/useProductMode";

import Dashboard from "./pages/Dashboard";
import Transactions from "./pages/Transactions";
import Analytics from "./pages/Analytics";
import Budgets from "./pages/Budgets";
import Profile from "./pages/Profile";
import Account from "./pages/Account";
import HelpSupport from "./pages/HelpSupport";
import Bills from "./pages/Bills";
import Goals from "./pages/Goals";
import Groups from "./pages/Groups";
import Activity from "./pages/Activity";
import BusinessWorkspace from "./pages/BusinessWorkspace";

import Login from "./pages/Login";
import Signup from "./pages/Signup";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import VerifyResetOtp from "./pages/VerifyResetOtp";
import ResetPassword from "./pages/ResetPassword";

import "./App.css";

function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { activeMode } = useProductMode();
  const location = useLocation();
  const navigate = useNavigate();
  const previousMode = useRef(activeMode);

  useEffect(() => {
    if (previousMode.current !== activeMode) {
      previousMode.current = activeMode;
      if (!(location.pathname === "/groups" &&
        new URLSearchParams(location.search).has("invite"))) {
        navigate("/", { replace: true });
      }
    }
  }, [activeMode, location.pathname, location.search, navigate]);

  const openSidebar = () => {
    setSidebarOpen(true);
  };

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  return (
    <div className="app-layout">

      <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
      />

      <main className="main-content">

        <Navbar onMenuClick={openSidebar} />

        <div className="page-content">
          <Routes>
            <Route path="/" element={activeMode === "business" ? <BusinessWorkspace section="overview" /> : <Dashboard />} />
            <Route path="/overview" element={activeMode === "business" ? <BusinessWorkspace section="overview" /> : <Dashboard />} />
            <Route path="/bills" element={<ModeRoute mode="personal"><Bills /></ModeRoute>} />
            <Route path="/goals" element={<ModeRoute mode="personal"><Goals /></ModeRoute>} />
            <Route path="/groups" element={<ModeRoute mode="personal"><Groups /></ModeRoute>} />
            <Route path="/activity" element={<ModeRoute mode="personal"><Activity /></ModeRoute>} />
            <Route path="/business/sales" element={<ModeRoute mode="business"><BusinessWorkspace section="sales" /></ModeRoute>} />
            <Route path="/business/products" element={<ModeRoute mode="business"><BusinessWorkspace section="products" /></ModeRoute>} />
            <Route path="/business/purchases" element={<ModeRoute mode="business"><BusinessWorkspace section="purchases" /></ModeRoute>} />
            <Route path="/business/expenses" element={<ModeRoute mode="business"><BusinessWorkspace section="expenses" /></ModeRoute>} />
            <Route path="/business/customers" element={<ModeRoute mode="business"><BusinessWorkspace section="customers" /></ModeRoute>} />
            <Route path="/business/suppliers" element={<ModeRoute mode="business"><BusinessWorkspace section="suppliers" /></ModeRoute>} />
            <Route path="/business/reports" element={<ModeRoute mode="business"><BusinessWorkspace section="reports" /></ModeRoute>} />
            <Route path="/transactions" element={<ModeRoute mode="personal"><Transactions /></ModeRoute>} />
            <Route path="/analytics" element={<ModeRoute mode="personal"><Analytics /></ModeRoute>} />
            <Route path="/budgets" element={<ModeRoute mode="personal"><Budgets /></ModeRoute>} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/account" element={<Account />} />
            <Route path="/help-support" element={<HelpSupport />} />
          </Routes>
        </div>

      </main>
      <MobileNav />
      <ProductModeSetup />
    </div>
  );
}

function ModeRoute({ mode, children }) {
  const { activeMode, modes } = useProductMode();
  const location = useLocation();
  if (mode === "personal" && location.pathname === "/groups" &&
    new URLSearchParams(location.search).has("invite")) {
    return children;
  }
  if (!modes.includes(mode) || activeMode !== mode) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <Routes>

      {/* PUBLIC AUTHENTICATION ROUTES */}

      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/verify-reset-otp" element={<VerifyResetOtp />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* PROTECTED APPLICATION ROUTES */}

      <Route element={<ProtectedRoute />}>
        <Route path="/*" element={<ProductModeProvider><MainLayout /></ProductModeProvider>} />
      </Route>

    </Routes>
  );
}

export default App;
