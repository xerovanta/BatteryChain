import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authAPI } from "../../services/api";
import { CircuitBoard, Building2, Phone, User, Mail, Lock, CheckCircle } from "lucide-react";
import toast from "react-hot-toast";

const ROLES = [
  { value: "manufacturer", label: "Manufacturer", desc: "Register batteries, initiate supply chain" },
  { value: "distributor", label: "Distributor", desc: "Receive and forward batteries to dealers" },
  { value: "dealer", label: "Dealer", desc: "Receive batteries and sell to customers" },
];

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", organizationName: "", phone: "", role: "manufacturer" });
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authAPI.register(form);
      setDone(true);
    } catch (err) {
      toast.error(err.response?.data?.error || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0f1e", padding: 24 }}>
        <div style={{ maxWidth: 480, textAlign: "center" }}>
          <CheckCircle size={64} color="#22c55e" style={{ marginBottom: 20 }} />
          <h1 style={{ fontSize: 28, fontWeight: 700, color: "#f1f5f9", marginBottom: 12 }}>Registration Submitted!</h1>
          <p style={{ fontSize: 15, color: "#94a3b8", lineHeight: 1.7, marginBottom: 28 }}>
            Your account is <strong style={{ color: "#f59e0b" }}>pending admin approval</strong>. The BatteryChain administrator will review your registration and approve it shortly. You'll then be able to log in.
          </p>
          <Link to="/login" className="btn btn-primary" style={{ textDecoration: "none", display: "inline-flex" }}>
            Back to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0f1e", padding: 24 }}>
      <div style={{ maxWidth: 580, width: "100%", padding: "40px 48px", background: "#0f1629", border: "1px solid #1e293b", borderRadius: 16 }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 32 }}>
          <div style={{ width: 36, height: 36, background: "linear-gradient(135deg, #3b82f6, #6366f1)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CircuitBoard size={20} color="white" />
          </div>
          <span style={{ fontWeight: 700, fontSize: 16, color: "#f1f5f9" }}>BatteryChain Registration</span>
        </div>

        <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", marginBottom: 4 }}>Create your account</h1>
        <p style={{ fontSize: 14, color: "#94a3b8", marginBottom: 28 }}>
          Already registered? <Link to="/login" style={{ color: "#3b82f6", textDecoration: "none" }}>Sign in →</Link>
        </p>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div className="input-group">
              <label className="input-label"><User size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />Full Name</label>
              <input className="input" placeholder="Rahul Kumar" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div className="input-group">
              <label className="input-label"><Mail size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />Email</label>
              <input type="email" className="input" placeholder="you@company.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
            </div>
          </div>

          <div className="input-group">
            <label className="input-label"><Lock size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />Password</label>
            <input type="password" className="input" placeholder="Min 8 characters" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required minLength={8} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div className="input-group">
              <label className="input-label"><Building2 size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />Organization Name</label>
              <input className="input" placeholder="Acme Batteries Pvt. Ltd." value={form.organizationName} onChange={e => setForm({ ...form, organizationName: e.target.value })} />
            </div>
            <div className="input-group">
              <label className="input-label"><Phone size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />Phone</label>
              <input className="input" placeholder="+91 98765 43210" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>

          {/* Role selection */}
          <div>
            <label className="input-label" style={{ marginBottom: 10, display: "block" }}>Select Your Role</label>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {ROLES.map(r => (
                <label
                  key={r.value}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 16px",
                    borderRadius: 10,
                    border: `1px solid ${form.role === r.value ? "#3b82f6" : "#1e293b"}`,
                    background: form.role === r.value ? "rgba(59,130,246,0.08)" : "transparent",
                    cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                >
                  <input
                    type="radio"
                    name="role"
                    value={r.value}
                    checked={form.role === r.value}
                    onChange={e => setForm({ ...form, role: e.target.value })}
                    style={{ accentColor: "#3b82f6" }}
                  />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, color: form.role === r.value ? "#f1f5f9" : "#94a3b8" }}>{r.label}</div>
                    <div style={{ fontSize: 12, color: "#475569" }}>{r.desc}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: "100%", justifyContent: "center", height: 46, fontSize: 15 }}>
            {loading ? "Submitting..." : "Submit Registration"}
          </button>

          <p style={{ fontSize: 12, color: "#475569", textAlign: "center" }}>
            After submission, an admin will review and approve your account.
          </p>
        </form>
      </div>
    </div>
  );
}
