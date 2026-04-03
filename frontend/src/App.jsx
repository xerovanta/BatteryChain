import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider, useAuth } from "./context/AuthContext";
import CustomerVerify from "./pages/CustomerVerify/CustomerVerify";
import Login from "./pages/Login/Login";
import Register from "./pages/Register/Register";
import ManufacturerPortal from "./pages/ManufacturerPortal/ManufacturerPortal";
import DistributorPortal from "./pages/DistributorPortal/DistributorPortal";
import DealerPortal from "./pages/DealerPortal/DealerPortal";
import AdminDashboard from "./pages/AdminDashboard/AdminDashboard";
import "./index.css";

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div
        style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", background: "#0a0f1e" }}
      >
        <div
          style={{ width: 40, height: 40, border: "3px solid #1e293b", borderTopColor: "#3b82f6", borderRadius: "50%" }}
          className="animate-spin"
        />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={`/${user.role}`} replace />;
  }

  return children;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/" element={<Navigate to="/verify" replace />} />
      <Route path="/verify" element={<CustomerVerify />} />
      <Route path="/verify/:serial" element={<CustomerVerify />} />

      {/* Auth routes */}
      <Route
        path="/login"
        element={user ? <Navigate to={`/${user.role}`} replace /> : <Login />}
      />
      <Route
        path="/register"
        element={user ? <Navigate to={`/${user.role}`} replace /> : <Register />}
      />

      {/* Protected portals */}
      <Route
        path="/manufacturer/*"
        element={
          <ProtectedRoute allowedRoles={["manufacturer"]}>
            <ManufacturerPortal />
          </ProtectedRoute>
        }
      />
      <Route
        path="/distributor/*"
        element={
          <ProtectedRoute allowedRoles={["distributor"]}>
            <DistributorPortal />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dealer/*"
        element={
          <ProtectedRoute allowedRoles={["dealer"]}>
            <DealerPortal />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRoles={["admin"]}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      {/* Catch all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: "#0f1629",
              color: "#f1f5f9",
              border: "1px solid #1e293b",
              fontFamily: "Inter, sans-serif",
              fontSize: "14px",
            },
            success: { iconTheme: { primary: "#22c55e", secondary: "#0f1629" } },
            error: { iconTheme: { primary: "#ef4444", secondary: "#0f1629" } },
            duration: 4000,
          }}
        />
      </BrowserRouter>
    </AuthProvider>
  );
}
