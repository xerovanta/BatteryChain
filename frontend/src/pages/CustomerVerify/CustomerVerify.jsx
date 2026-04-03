import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { verifyAPI } from "../../services/api";
import {
  Search, CheckCircle, XCircle, Shield, Package, Truck,
  Store, User, Calendar, Hash, ChevronRight, CircuitBoard,
  Clock, AlertTriangle
} from "lucide-react";

const STAGE_CONFIG = {
  manufactured: { label: "Manufactured", icon: Package, color: "#3b82f6" },
  transferred_to_distributor: { label: "Shipped to Distributor", icon: Truck, color: "#6366f1" },
  at_distributor: { label: "Received by Distributor", icon: Truck, color: "#8b5cf6" },
  transferred_to_dealer: { label: "Shipped to Dealer", icon: Store, color: "#f59e0b" },
  at_dealer: { label: "Received by Dealer", icon: Store, color: "#f97316" },
  sold: { label: "Sold to Customer", icon: User, color: "#22c55e" },
};

export default function CustomerVerify() {
  const { serial: serialParam } = useParams();
  const navigate = useNavigate();
  const [serial, setSerial] = useState(serialParam || "");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  useEffect(() => {
    if (serialParam) {
      handleVerify(serialParam);
    }
  }, [serialParam]);

  const handleVerify = async (s = serial) => {
    if (!s.trim()) return;
    setLoading(true);
    setSearched(true);
    setResult(null);
    try {
      const { data } = await verifyAPI.verify(s.trim().toUpperCase());
      setResult(data);
    } catch (err) {
      const data = err.response?.data;
      setResult({ genuine: false, result: "FAKE", message: data?.message || "Battery not found on blockchain. This may be a counterfeit.", serial: s });
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (serial.trim()) {
      navigate(`/verify/${serial.trim().toUpperCase()}`);
      handleVerify();
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0a0f1e" }}>
      {/* Header */}
      <header style={{ borderBottom: "1px solid #1e293b", padding: "16px 32px", display: "flex", alignItems: "center", gap: 12, position: "sticky", top: 0, background: "#0a0f1e", zIndex: 10 }}>
        <div style={{ width: 32, height: 32, background: "linear-gradient(135deg, #3b82f6, #6366f1)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <CircuitBoard size={18} color="white" />
        </div>
        <span style={{ fontWeight: 700, fontSize: 16, color: "#f1f5f9" }}>BatteryChain</span>
        <span style={{ fontSize: 12, color: "#475569", marginLeft: 4 }}>Authenticity Verification</span>
        <div style={{ marginLeft: "auto" }}>
          <a href="/login" style={{ fontSize: 13, color: "#3b82f6", textDecoration: "none" }}>Enterprise Login →</a>
        </div>
      </header>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "60px 24px" }}>
        {/* Hero */}
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 14px", borderRadius: 999, background: "rgba(59, 130, 246, 0.1)", border: "1px solid rgba(59, 130, 246, 0.2)", marginBottom: 16 }}>
            <Shield size={13} color="#3b82f6" />
            <span style={{ fontSize: 12, color: "#3b82f6", fontWeight: 600 }}>BLOCKCHAIN-VERIFIED AUTHENTICITY</span>
          </div>
          <h1 style={{ fontSize: 40, fontWeight: 800, color: "#f1f5f9", lineHeight: 1.2, marginBottom: 12 }}>
            Verify Your EV Battery
          </h1>
          <p style={{ fontSize: 16, color: "#94a3b8", maxWidth: 500, margin: "0 auto" }}>
            Enter the serial number printed on your battery. Every genuine battery is permanently recorded on the blockchain.
          </p>
        </div>

        {/* Search form */}
        <form onSubmit={handleSearch} style={{ display: "flex", gap: 12, maxWidth: 600, margin: "0 auto 48px" }}>
          <div style={{ flex: 1, position: "relative" }}>
            <Search size={18} style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", color: "#475569" }} />
            <input
              value={serial}
              onChange={(e) => setSerial(e.target.value.toUpperCase())}
              placeholder="e.g. BAT-DEMO-001"
              className="input"
              style={{ paddingLeft: 46, fontSize: 16, height: 52 }}
            />
          </div>
          <button type="submit" className="btn btn-primary" style={{ padding: "0 28px", height: 52, fontSize: 15 }} disabled={loading}>
            {loading ? <span className="animate-spin" style={{ width: 18, height: 18, border: "2px solid white", borderTopColor: "transparent", borderRadius: "50%", display: "block" }} /> : "Verify"}
          </button>
        </form>

        {/* Loading state */}
        {loading && (
          <div style={{ textAlign: "center", padding: 40 }}>
            <div style={{ width: 48, height: 48, border: "3px solid #1e293b", borderTopColor: "#3b82f6", borderRadius: "50%", margin: "0 auto 16px" }} className="animate-spin" />
            <p style={{ color: "#94a3b8", fontSize: 14 }}>Querying blockchain...</p>
          </div>
        )}

        {/* GENUINE Result */}
        {!loading && result?.genuine && (
          <div className="animate-fade-in">
            {/* Big GENUINE banner */}
            <div style={{
              background: "linear-gradient(135deg, rgba(34, 197, 94, 0.1), rgba(34, 197, 94, 0.05))",
              border: "1px solid rgba(34, 197, 94, 0.3)",
              borderRadius: 16,
              padding: "32px",
              textAlign: "center",
              marginBottom: 32,
              position: "relative",
              overflow: "hidden"
            }}>
              <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: "linear-gradient(90deg, #22c55e, #16a34a)" }} />
              <CheckCircle size={56} color="#22c55e" style={{ marginBottom: 12 }} />
              <div style={{ fontSize: 32, fontWeight: 800, color: "#22c55e", marginBottom: 6 }}>GENUINE BATTERY</div>
              <div style={{ fontSize: 15, color: "#94a3b8" }}>This battery is verified on the blockchain and has a legitimate supply chain record.</div>
            </div>

            {/* Battery Info */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
              <div className="card">
                <div style={{ fontSize: 12, color: "#475569", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 16, fontWeight: 600 }}>Battery Details</div>
                {[
                  ["Serial Number", result.battery.serialNumber],
                  ["Model", result.battery.model],
                  ["Manufacturer", result.battery.manufacturerName],
                  ["Manufacture Date", result.battery.manufactureDate ? new Date(result.battery.manufactureDate).toLocaleDateString("en-IN") : "—"],
                  ["Current Status", result.battery.stageLabel],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #1e293b" }}>
                    <span style={{ fontSize: 13, color: "#475569" }}>{k}</span>
                    <span style={{ fontSize: 13, color: "#f1f5f9", fontWeight: 500 }}>{v}</span>
                  </div>
                ))}
              </div>

              {/* Warranty Panel */}
              <div className="card">
                <div style={{ fontSize: 12, color: "#475569", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: 16, fontWeight: 600 }}>Warranty Status</div>
                {result.battery.warrantyActive ? (
                  <div style={{ textAlign: "center", padding: "20px 0" }}>
                    <div style={{ fontSize: 48, marginBottom: 8 }}>✅</div>
                    <div style={{ fontSize: 18, fontWeight: 700, color: "#22c55e", marginBottom: 6 }}>WARRANTY ACTIVE</div>
                    <div style={{ fontSize: 13, color: "#94a3b8" }}>
                      Valid until {new Date(result.battery.warrantyExpiry).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                    </div>
                    {result.battery.customerName && (
                      <div style={{ marginTop: 12, fontSize: 13, color: "#94a3b8" }}>Registered to: <span style={{ color: "#f1f5f9" }}>{result.battery.customerName}</span></div>
                    )}
                  </div>
                ) : (
                  <div style={{ textAlign: "center", padding: "20px 0" }}>
                    <Clock size={40} color="#475569" style={{ marginBottom: 8 }} />
                    <div style={{ fontSize: 16, fontWeight: 600, color: "#94a3b8", marginBottom: 4 }}>WARRANTY NOT ACTIVATED</div>
                    <div style={{ fontSize: 13, color: "#475569" }}>Warranty activates when the dealer records the customer sale.</div>
                  </div>
                )}
              </div>
            </div>

            {/* Journey Timeline */}
            {result.history && result.history.length > 0 && (
              <div className="card-accent" style={{ padding: 24 }}>
                <div style={{ fontSize: 15, fontWeight: 700, color: "#f1f5f9", marginBottom: 24, paddingLeft: 4 }}>
                  🔗 Supply Chain Journey
                </div>
                <div style={{ position: "relative" }}>
                  {result.history.map((record, idx) => {
                    const config = STAGE_CONFIG[record.stage] || STAGE_CONFIG.manufactured;
                    const Icon = config.icon;
                    const isLast = idx === result.history.length - 1;

                    return (
                      <div key={idx} style={{ display: "flex", gap: 16, paddingBottom: isLast ? 0 : 32, position: "relative" }}>
                        {/* Vertical line */}
                        {!isLast && (
                          <div style={{ position: "absolute", left: 19, top: 36, bottom: 0, width: 2, background: "linear-gradient(180deg, #1e293b, transparent)" }} />
                        )}
                        {/* Icon */}
                        <div style={{
                          width: 40, height: 40, borderRadius: "50%",
                          background: `${config.color}18`,
                          border: `2px solid ${config.color}40`,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          flexShrink: 0, zIndex: 1
                        }}>
                          <Icon size={18} color={config.color} />
                        </div>
                        {/* Content */}
                        <div style={{ flex: 1, paddingTop: 6 }}>
                          <div style={{ fontWeight: 600, fontSize: 14, color: "#f1f5f9", marginBottom: 3 }}>
                            {config.label}
                          </div>
                          {(record.fromName || record.toName) && (
                            <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 4 }}>
                              {record.fromName ? `From: ${record.fromName}` : ""}
                              {record.fromName && record.toName ? " → " : ""}
                              {record.toName ? `To: ${record.toName}` : ""}
                            </div>
                          )}
                          <div style={{ fontSize: 12, color: "#475569" }}>
                            {record.timestampISO ? new Date(record.timestampISO).toLocaleString("en-IN") : ""}
                          </div>
                          <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{record.notes}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Total scan count */}
                <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid #1e293b", fontSize: 12, color: "#475569", textAlign: "center" }}>
                  This battery has been verified <strong style={{ color: "#94a3b8" }}>{result.stats?.totalScans || 1}</strong> time(s) on BatteryChain.
                </div>
              </div>
            )}
          </div>
        )}

        {/* FAKE Result */}
        {!loading && searched && result && !result.genuine && (
          <div className="animate-fade-in">
            <div style={{
              background: "linear-gradient(135deg, rgba(239, 68, 68, 0.1), rgba(239, 68, 68, 0.05))",
              border: "2px solid rgba(239, 68, 68, 0.5)",
              borderRadius: 16,
              padding: "48px 32px",
              textAlign: "center",
            }}>
              <div style={{ position: "relative", display: "inline-block", marginBottom: 20 }}>
                <XCircle size={72} color="#ef4444" />
                <div style={{ position: "absolute", inset: -8, border: "2px solid rgba(239,68,68,0.3)", borderRadius: "50%", animation: "pulse-ring 2s infinite" }} />
              </div>
              <div style={{ fontSize: 36, fontWeight: 800, color: "#ef4444", marginBottom: 12 }}>⚠️ NOT FOUND ON BLOCKCHAIN</div>
              <div style={{ fontSize: 16, color: "#94a3b8", maxWidth: 480, margin: "0 auto", lineHeight: 1.7 }}>
                {result.message || "This battery serial number has no record on the blockchain. It may be counterfeit."}
              </div>
              <div style={{ marginTop: 24, padding: "16px 20px", background: "rgba(239,68,68,0.1)", borderRadius: 10, display: "inline-block" }}>
                <AlertTriangle size={16} color="#f59e0b" style={{ verticalAlign: "middle", marginRight: 6 }} />
                <span style={{ fontSize: 13, color: "#f59e0b", fontWeight: 500 }}>
                  Do not purchase this battery. Contact the seller and report to consumer protection authorities.
                </span>
              </div>
              <div style={{ marginTop: 28, fontSize: 12, color: "#475569" }}>
                Serial searched: <code style={{ color: "#94a3b8" }}>{result.serial || serial}</code>
              </div>
            </div>
          </div>
        )}

        {/* Empty state / intro */}
        {!searched && !loading && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginTop: 0 }}>
            {[
              { icon: Shield, title: "Blockchain Verified", desc: "Every battery's journey is permanently recorded on an immutable blockchain" },
              { icon: Search, title: "Instant Verification", desc: "Search by serial number or scan the QR code on your battery packaging" },
              { icon: CheckCircle, title: "Counterfeiting Protection", desc: "India seized 2 lakh+ fake batteries in 2023. Don't be a victim." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card" style={{ textAlign: "center" }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: "rgba(59,130,246,0.1)", border: "1px solid rgba(59,130,246,0.2)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
                  <Icon size={22} color="#3b82f6" />
                </div>
                <div style={{ fontWeight: 600, fontSize: 14, color: "#f1f5f9", marginBottom: 6 }}>{title}</div>
                <div style={{ fontSize: 13, color: "#94a3b8", lineHeight: 1.6 }}>{desc}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
