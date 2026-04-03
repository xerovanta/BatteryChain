import { useState, useEffect, useCallback } from "react";
import { Routes, Route } from "react-router-dom";
import Sidebar from "../../components/Sidebar";
import { SkeletonStat, SkeletonRow } from "../../components/SkeletonLoader";
import { adminAPI } from "../../services/api";
import {
  Users, CheckCircle, XCircle, Battery, Activity,
  AlertTriangle, TrendingUp, Shield
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import toast from "react-hot-toast";

function AdminHome() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminAPI.getStats().then(({ data }) => { setStats(data); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  const kpis = stats ? [
    { label: "Total Batteries", value: stats.batteries.total, icon: Battery, color: "#3b82f6" },
    { label: "Total Sales", value: stats.totalSales, icon: CheckCircle, color: "#22c55e" },
    { label: "Total Verifications", value: stats.verifications?.reduce((a, r) => a + parseInt(r.total), 0) || 0, icon: Shield, color: "#6366f1" },
    { label: "Pending Approvals", value: stats.users?.filter(u => u.status === "pending").reduce((a, u) => a + parseInt(u.count), 0) || 0, icon: AlertTriangle, color: "#f59e0b" },
  ] : [];

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Admin Dashboard</h1>
        <p className="page-subtitle">Platform overview — BatteryChain v2</p>
      </div>

      <div className="stats-grid">
        {loading ? Array(4).fill(0).map((_, i) => <SkeletonStat key={i} />) :
          kpis.map(k => (
            <div key={k.label} className="stat-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div className="stat-value" style={{ color: k.color }}>{k.value}</div>
                  <div className="stat-label">{k.label}</div>
                </div>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: `${k.color}18`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <k.icon size={20} color={k.color} />
                </div>
              </div>
            </div>
          ))}
      </div>

      {/* Batteries by Stage */}
      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 24 }}>
          <div className="card">
            <div style={{ fontWeight: 600, fontSize: 15, color: "#f1f5f9", marginBottom: 20 }}>Batteries by Stage</div>
            {Object.entries(stats.batteries.byStage || {}).map(([stage, count]) => (
              <div key={stage} style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                <div style={{ width: 120, fontSize: 12, color: "#94a3b8", textTransform: "capitalize" }}>{stage.replace(/_/g, " ")}</div>
                <div style={{ flex: 1, height: 6, background: "#1e293b", borderRadius: 3, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${Math.min((count / Math.max(stats.batteries.total, 1)) * 100, 100)}%`, background: "#3b82f6", borderRadius: 3, transition: "width 1s ease" }} />
                </div>
                <div style={{ fontSize: 13, color: "#f1f5f9", fontWeight: 600, width: 24 }}>{count}</div>
              </div>
            ))}
          </div>

          {/* Chain registrations bar chart */}
          {stats.monthlyRegistrations?.length > 0 && (
            <div className="card">
              <div style={{ fontWeight: 600, fontSize: 15, color: "#f1f5f9", marginBottom: 20 }}>Monthly Registrations</div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={stats.monthlyRegistrations}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="month" tick={{ fill: "#475569", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#475569", fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: "#0f1629", border: "1px solid #1e293b", borderRadius: 8, color: "#f1f5f9" }} />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function UserApprovals() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState({});
  const [filter, setFilter] = useState("pending");

  const load = useCallback(() => {
    setLoading(true);
    adminAPI.getUsers({ status: filter }).then(({ data }) => {
      setUsers(data.users);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (userId) => {
    setActionLoading(s => ({ ...s, [userId]: "approving" }));
    try {
      await adminAPI.approve(userId);
      toast.success("User approved! Wallet generated & blockchain role granted.");
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || "Approval failed");
    } finally {
      setActionLoading(s => { const c = { ...s }; delete c[userId]; return c; });
    }
  };

  const handleReject = async (userId) => {
    setActionLoading(s => ({ ...s, [userId]: "rejecting" }));
    try {
      await adminAPI.reject(userId);
      toast.success("User rejected");
      load();
    } catch (err) {
      toast.error("Rejection failed");
    } finally {
      setActionLoading(s => { const c = { ...s }; delete c[userId]; return c; });
    }
  };

  const STATUS_BADGE = { pending: "badge-warning", approved: "badge-success", rejected: "badge-danger" };
  const ROLE_BADGE = { manufacturer: "badge-blue", distributor: "badge-warning", dealer: "badge-success" };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">User Approvals</h1>
        <p className="page-subtitle">Approve or reject user registrations. Approval auto-generates a blockchain wallet.</p>
      </div>

      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {["pending", "approved", "rejected", ""].map(s => (
          <button key={s || "all"} onClick={() => setFilter(s)} className="btn" style={{ padding: "6px 16px", fontSize: 13, background: filter === s ? "rgba(59,130,246,0.15)" : "transparent", color: filter === s ? "#3b82f6" : "#94a3b8", border: `1px solid ${filter === s ? "rgba(59,130,246,0.3)" : "#1e293b"}` }}>
            {s ? s.charAt(0).toUpperCase() + s.slice(1) : "All"}
          </button>
        ))}
      </div>

      <div className="card" style={{ padding: 0 }}>
        <table className="data-table">
          <thead><tr><th>Name</th><th>Email</th><th>Organization</th><th>Role</th><th>Status</th><th>Joined</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? Array(5).fill(0).map((_, i) => <SkeletonRow key={i} cols={7} />) :
              users.length === 0 ? <tr><td colSpan={7} style={{ textAlign: "center", padding: 40, color: "#475569" }}>No users found</td></tr> :
              users.map(u => (
                <tr key={u.id}>
                  <td style={{ color: "#f1f5f9", fontWeight: 500 }}>{u.name}</td>
                  <td style={{ fontSize: 12 }}>{u.email}</td>
                  <td>{u.organization_name || "—"}</td>
                  <td><span className={`badge ${ROLE_BADGE[u.role] || "badge-muted"}`}>{u.role}</span></td>
                  <td><span className={`badge ${STATUS_BADGE[u.status] || "badge-muted"}`}>{u.status}</span></td>
                  <td style={{ fontSize: 12 }}>{u.created_at ? new Date(u.created_at).toLocaleDateString("en-IN") : "—"}</td>
                  <td>
                    {u.status === "pending" && (
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn btn-success" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => handleApprove(u.id)} disabled={actionLoading[u.id]}>
                          {actionLoading[u.id] === "approving" ? "Approving..." : <><CheckCircle size={12} /> Approve</>}
                        </button>
                        <button className="btn btn-danger" style={{ padding: "5px 12px", fontSize: 12 }} onClick={() => handleReject(u.id)} disabled={actionLoading[u.id]}>
                          {actionLoading[u.id] === "rejecting" ? "..." : <><XCircle size={12} /> Reject</>}
                        </button>
                      </div>
                    )}
                    {u.status !== "pending" && <span style={{ fontSize: 12, color: "#475569" }}>—</span>}
                  </td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SuspiciousAlerts() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminAPI.getSuspicious().then(({ data }) => { setData(data.suspicious); setLoading(false); }).catch(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Suspicious Activity</h1>
        <p className="page-subtitle">Serial numbers that have been searched 3+ times as fake — possible counterfeit operations</p>
      </div>
      <div className="card" style={{ padding: 0 }}>
        <table className="data-table">
          <thead><tr><th>Serial Number</th><th>Fake Scan Attempts</th><th>IP Addresses</th><th>Last Attempt</th></tr></thead>
          <tbody>
            {loading ? Array(3).fill(0).map((_, i) => <SkeletonRow key={i} cols={4} />) :
              data.length === 0 ? <tr><td colSpan={4} style={{ textAlign: "center", padding: 40, color: "#475569" }}>No suspicious activity detected</td></tr> :
              data.map(r => (
                <tr key={r.serial_number}>
                  <td><span className="tx-hash">{r.serial_number}</span></td>
                  <td><span className="badge badge-danger">{r.attempts} attempts</span></td>
                  <td style={{ fontSize: 12, maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis" }}>{r.ips}</td>
                  <td style={{ fontSize: 12 }}>{new Date(r.last_attempt).toLocaleString("en-IN")}</td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <div className="page-layout">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<AdminHome />} />
          <Route path="/users" element={<UserApprovals />} />
          <Route path="/suspicious" element={<SuspiciousAlerts />} />
          <Route path="/activity" element={<AdminHome />} />
        </Routes>
      </main>
    </div>
  );
}
