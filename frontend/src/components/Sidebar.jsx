import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Battery, Truck, Store, ShieldCheck,
  LogOut, ChevronRight, Users, Activity, Search, CircuitBoard
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import toast from "react-hot-toast";

const navItems = {
  admin: [
    { icon: LayoutDashboard, label: "Dashboard", to: "/admin" },
    { icon: Users, label: "User Approvals", to: "/admin/users" },
    { icon: Activity, label: "Activity Feed", to: "/admin/activity" },
    { icon: ShieldCheck, label: "Suspicious Alerts", to: "/admin/suspicious" },
  ],
  manufacturer: [
    { icon: LayoutDashboard, label: "Dashboard", to: "/manufacturer" },
    { icon: Battery, label: "Register Battery", to: "/manufacturer/register" },
    { icon: Truck, label: "My Batteries", to: "/manufacturer/batteries" },
  ],
  distributor: [
    { icon: LayoutDashboard, label: "Inbox", to: "/distributor/inbox" },
    { icon: Battery, label: "Inventory", to: "/distributor/inventory" },
  ],
  dealer: [
    { icon: LayoutDashboard, label: "Inbox", to: "/dealer/inbox" },
    { icon: Battery, label: "Inventory", to: "/dealer/inventory" },
    { icon: Store, label: "Sales History", to: "/dealer/sales" },
  ],
};

const roleLabels = {
  admin: "Administrator",
  manufacturer: "Manufacturer",
  distributor: "Distributor",
  dealer: "Dealer",
};

const roleColors = {
  admin: "#ef4444",
  manufacturer: "#3b82f6",
  distributor: "#f59e0b",
  dealer: "#22c55e",
};

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success("Logged out successfully");
    navigate("/login");
  };

  const items = navItems[user?.role] || [];

  return (
    <aside
      style={{
        width: 260,
        minHeight: "100vh",
        background: "#0f1629",
        borderRight: "1px solid #1e293b",
        display: "flex",
        flexDirection: "column",
        position: "sticky",
        top: 0,
        flexShrink: 0,
      }}
    >
      {/* Logo */}
      <div
        style={{
          padding: "24px 20px",
          borderBottom: "1px solid #1e293b",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            background: "linear-gradient(135deg, #3b82f6, #6366f1)",
            borderRadius: 8,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <CircuitBoard size={20} color="white" />
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: "#f1f5f9" }}>BatteryChain</div>
          <div style={{ fontSize: 11, color: "#475569" }}>v2 · Supply Chain</div>
        </div>
      </div>

      {/* User info */}
      <div
        style={{
          padding: "16px 20px",
          borderBottom: "1px solid #1e293b",
          margin: "0 0 8px 0",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "3px 10px",
            borderRadius: 999,
            background: `${roleColors[user?.role] || "#3b82f6"}18`,
            border: `1px solid ${roleColors[user?.role] || "#3b82f6"}30`,
            marginBottom: 8,
          }}
        >
          <div
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: roleColors[user?.role] || "#3b82f6",
            }}
          />
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: roleColors[user?.role] || "#3b82f6",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
            }}
          >
            {roleLabels[user?.role] || user?.role}
          </span>
        </div>
        <div style={{ fontWeight: 600, fontSize: 14, color: "#f1f5f9" }}>{user?.name}</div>
        <div style={{ fontSize: 12, color: "#475569", marginTop: 2 }}>
          {user?.organizationName || user?.email}
        </div>
      </div>

      {/* Nav items */}
      <nav style={{ flex: 1, padding: "8px 12px" }}>
        {items.map(({ icon: Icon, label, to }) => (
          <NavLink
            key={to}
            to={to}
            end={to === `/${user?.role}`}
            style={({ isActive }) => ({
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 12px",
              borderRadius: 8,
              marginBottom: 2,
              textDecoration: "none",
              color: isActive ? "#f1f5f9" : "#94a3b8",
              background: isActive ? "rgba(59, 130, 246, 0.12)" : "transparent",
              border: isActive ? "1px solid rgba(59, 130, 246, 0.2)" : "1px solid transparent",
              transition: "all 0.15s",
              fontSize: 14,
              fontWeight: isActive ? 600 : 400,
            })}
            onMouseEnter={(e) => { if (!e.currentTarget.className.includes("active")) { e.currentTarget.style.background = "rgba(255,255,255,0.04)"; e.currentTarget.style.color = "#f1f5f9"; } }}
            onMouseLeave={(e) => { }}
          >
            <Icon size={17} strokeWidth={isActive => isActive ? 2.5 : 1.5} />
            <span>{label}</span>
            <ChevronRight size={14} style={{ marginLeft: "auto", opacity: 0.4 }} />
          </NavLink>
        ))}

        {/* Verify link always visible */}
        <NavLink
          to="/verify"
          style={({ isActive }) => ({
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 12px",
            borderRadius: 8,
            marginTop: 8,
            marginBottom: 2,
            textDecoration: "none",
            color: isActive ? "#22c55e" : "#94a3b8",
            background: isActive ? "rgba(34, 197, 94, 0.08)" : "transparent",
            border: "1px solid transparent",
            transition: "all 0.15s",
            fontSize: 14,
          })}
        >
          <Search size={17} />
          <span>Battery Verify</span>
          <ChevronRight size={14} style={{ marginLeft: "auto", opacity: 0.4 }} />
        </NavLink>
      </nav>

      {/* Logout */}
      <div style={{ padding: "12px 12px 20px" }}>
        <button
          onClick={handleLogout}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid #1e293b",
            background: "transparent",
            color: "#94a3b8",
            cursor: "pointer",
            fontSize: 14,
            transition: "all 0.15s",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.08)"; e.currentTarget.style.color = "#ef4444"; e.currentTarget.style.borderColor = "rgba(239, 68, 68, 0.2)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#94a3b8"; e.currentTarget.style.borderColor = "#1e293b"; }}
        >
          <LogOut size={17} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
