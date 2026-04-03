import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { CircuitBoard, Eye, EyeOff, Lock, Mail } from "lucide-react";
import toast from "react-hot-toast";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(`Welcome back, ${user.name}!`);
      navigate(`/${user.role}`);
    } catch (err) {
      const msg = err.response?.data?.error || "Login failed";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "1fr 1fr", background: "#0a0f1e" }}>
      {/* Left — Branding */}
      <div style={{
        background: "linear-gradient(135deg, #0f1629, #0d1b3e)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "60px 64px",
        borderRight: "1px solid #1e293b",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 48 }}>
          <div style={{ width: 44, height: 44, background: "linear-gradient(135deg, #3b82f6, #6366f1)", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <CircuitBoard size={24} color="white" />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 20, color: "#f1f5f9" }}>BatteryChain</div>
            <div style={{ fontSize: 12, color: "#475569" }}>v2 Supply Chain Platform</div>
          </div>
        </div>

        <h2 style={{ fontSize: 34, fontWeight: 800, color: "#f1f5f9", lineHeight: 1.2, marginBottom: 16 }}>
          EV Battery Supply Chain Provenance
        </h2>
        <p style={{ fontSize: 15, color: "#94a3b8", lineHeight: 1.7, marginBottom: 40 }}>
          Track every EV battery from factory to customer using blockchain technology. Built for manufacturers, distributors, and dealers.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {[
            "✅ No crypto or MetaMask required",
            "🔒 Every transaction signed automatically",
            "📱 Customers verify with a QR code scan",
            "⚡ Instant counterfeit detection",
          ].map((f) => (
            <div key={f} style={{ fontSize: 14, color: "#94a3b8" }}>{f}</div>
          ))}
        </div>
      </div>

      {/* Right — Login Form */}
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", padding: "60px 64px" }}>
        <div style={{ maxWidth: 400, width: "100%" }}>
          <h1 style={{ fontSize: 28, fontWeight: 700, color: "#f1f5f9", marginBottom: 6 }}>Sign in</h1>
          <p style={{ fontSize: 14, color: "#94a3b8", marginBottom: 36 }}>
            Don't have an account?{" "}
            <Link to="/register" style={{ color: "#3b82f6", textDecoration: "none" }}>Register here →</Link>
          </p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div className="input-group">
              <label className="input-label"><Mail size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />Email Address</label>
              <input
                type="email"
                className="input"
                placeholder="you@company.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>

            <div className="input-group">
              <label className="input-label"><Lock size={13} style={{ verticalAlign: "middle", marginRight: 4 }} />Password</label>
              <div style={{ position: "relative" }}>
                <input
                  type={showPass ? "text" : "password"}
                  className="input"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  required
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#475569" }}
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
              style={{ width: "100%", justifyContent: "center", height: 46, fontSize: 15, marginTop: 4 }}
            >
              {loading ? (
                <><span className="animate-spin" style={{ width: 18, height: 18, border: "2px solid white", borderTopColor: "transparent", borderRadius: "50%", display: "block" }} /> Signing in...</>
              ) : "Sign in to Dashboard"}
            </button>
          </form>

          <div style={{ marginTop: 32, padding: "16px", background: "rgba(59,130,246,0.06)", border: "1px solid rgba(59,130,246,0.15)", borderRadius: 10 }}>
            <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 8, fontWeight: 600 }}>Demo Credentials</div>
            <div style={{ fontSize: 12, color: "#94a3b8" }}>Admin: <code style={{ color: "#3b82f6" }}>admin@batterychain.com / Admin@123</code></div>
          </div>

          <div style={{ marginTop: 24, textAlign: "center" }}>
            <Link to="/verify" style={{ fontSize: 13, color: "#475569", textDecoration: "none" }}>
              🔍 Verify a battery without login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
