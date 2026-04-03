import { useState, useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import Sidebar from "../../components/Sidebar";
import TxStatus from "../../components/TxStatus";
import { SkeletonRow, SkeletonStat } from "../../components/SkeletonLoader";
import { manufacturerAPI } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { Battery, Plus, Truck, Package, Hash, CheckCircle } from "lucide-react";
import toast from "react-hot-toast";

function Dashboard({ onRegister, onTransfer }) {
  const [batteries, setBatteries] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    manufacturerAPI.getBatteries().then(({ data }) => {
      setBatteries(data.batteries);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const stats = {
    total: batteries.length,
    manufactured: batteries.filter(b => b.current_stage === "manufactured").length,
    inTransit: batteries.filter(b => b.current_stage.startsWith("transfer")).length,
    sold: batteries.filter(b => b.current_stage === "sold").length,
  };

  const STAGE_BADGE = {
    manufactured: "badge-blue",
    transferred_to_distributor: "badge-warning",
    at_distributor: "badge-warning",
    transferred_to_dealer: "badge-warning",
    at_dealer: "badge-warning",
    sold: "badge-success",
  };

  const STAGE_LABELS = {
    manufactured: "Registered",
    transferred_to_distributor: "Shipped to Dist.",
    at_distributor: "At Distributor",
    transferred_to_dealer: "Shipped to Dealer",
    at_dealer: "At Dealer",
    sold: "Sold",
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Manufacturer Portal</h1>
        <p className="page-subtitle">Welcome, {user?.organizationName || user?.name} — Manage your EV battery registrations</p>
      </div>

      <div className="stats-grid">
        {loading ? Array(4).fill(0).map((_, i) => <SkeletonStat key={i} />) : [
          { label: "Total Batteries", value: stats.total, color: "#3b82f6" },
          { label: "Registered (on-chain)", value: stats.manufactured, color: "#6366f1" },
          { label: "In Transit", value: stats.inTransit, color: "#f59e0b" },
          { label: "Sold to Customers", value: stats.sold, color: "#22c55e" },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
        <button className="btn btn-primary" onClick={onRegister}><Plus size={16} /> Register Battery</button>
      </div>

      <div className="card" style={{ padding: 0 }}>
        <div style={{ padding: "16px 20px", borderBottom: "1px solid #1e293b", fontWeight: 600, fontSize: 15, color: "#f1f5f9" }}>
          My Batteries ({batteries.length})
        </div>
        <div className="table-container" style={{ border: "none", borderRadius: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Serial Number</th><th>Model</th><th>Stage</th><th>Date</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? Array(4).fill(0).map((_, i) => <SkeletonRow key={i} cols={5} />) :
                batteries.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: "center", padding: 40, color: "#475569" }}>No batteries registered yet. Click "Register Battery" to get started.</td></tr>
                ) :
                batteries.map(b => (
                  <tr key={b.serial_number}>
                    <td><span className="tx-hash">{b.serial_number}</span></td>
                    <td style={{ color: "#f1f5f9" }}>{b.model}</td>
                    <td><span className={`badge ${STAGE_BADGE[b.current_stage] || "badge-muted"}`}>{STAGE_LABELS[b.current_stage] || b.current_stage}</span></td>
                    <td>{b.created_at ? new Date(b.created_at).toLocaleDateString("en-IN") : "—"}</td>
                    <td>
                      {b.current_stage === "manufactured" && (
                        <button className="btn btn-secondary" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => onTransfer(b.serial_number)}>
                          <Truck size={13} /> Transfer
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function RegisterBattery() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    serial: "", model: "", manufactureDate: new Date().toISOString().split("T")[0], warrantyDays: 365
  });
  const [txState, setTxState] = useState({ status: "idle", txHash: null });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTxState({ status: "pending", txHash: null });
    try {
      const { data } = await manufacturerAPI.registerBattery({
        ...form,
        warrantyDays: parseInt(form.warrantyDays),
        manufacturerName: user?.organizationName || user?.name,
      });
      setTxState({ status: "success", txHash: data.txHash });
      toast.success("Battery registered on blockchain!");
      setForm({ serial: "", model: "", manufactureDate: new Date().toISOString().split("T")[0], warrantyDays: 365 });
    } catch (err) {
      setTxState({ status: "idle", txHash: null });
      toast.error(err.response?.data?.error || "Registration failed");
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Register Battery</h1>
        <p className="page-subtitle">Record a new battery on the blockchain. This action is permanent and immutable.</p>
      </div>

      <div style={{ maxWidth: 560 }}>
        <div className="card-accent" style={{ padding: 28 }}>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="input-group">
              <label className="input-label"><Hash size={12} style={{ verticalAlign: "middle", marginRight: 4 }} />Serial Number</label>
              <input className="input" placeholder="e.g. BAT-2024-001" value={form.serial} onChange={e => setForm({ ...form, serial: e.target.value.toUpperCase() })} required />
            </div>
            <div className="input-group">
              <label className="input-label">Battery Model</label>
              <input className="input" placeholder="e.g. EV-LFP-72V-100Ah" value={form.model} onChange={e => setForm({ ...form, model: e.target.value })} required />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
              <div className="input-group">
                <label className="input-label">Manufacture Date</label>
                <input type="date" className="input" value={form.manufactureDate} onChange={e => setForm({ ...form, manufactureDate: e.target.value })} required />
              </div>
              <div className="input-group">
                <label className="input-label">Warranty Period (days)</label>
                <input type="number" className="input" min={1} value={form.warrantyDays} onChange={e => setForm({ ...form, warrantyDays: e.target.value })} required />
              </div>
            </div>

            <TxStatus status={txState.status} txHash={txState.txHash} message="Signing and broadcasting to network..." />

            <button className="btn btn-primary" type="submit" disabled={txState.status === "pending"} style={{ justifyContent: "center", height: 46 }}>
              {txState.status === "pending" ? (
                <><span className="animate-spin" style={{ width: 16, height: 16, border: "2px solid white", borderTopColor: "transparent", borderRadius: "50%", display: "block" }} /> Confirming on Blockchain...</>
              ) : "Register Battery on Blockchain"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function TransferPage({ preSerial }) {
  const [serial, setSerial] = useState(preSerial || "");
  const [distributors, setDistributors] = useState([]);
  const [selectedDist, setSelectedDist] = useState("");
  const [txState, setTxState] = useState({ status: "idle", txHash: null });
  const navigate = useNavigate();

  useEffect(() => {
    manufacturerAPI.getDistributors().then(({ data }) => setDistributors(data.distributors));
  }, []);

  const handleTransfer = async (e) => {
    e.preventDefault();
    setTxState({ status: "pending" });
    try {
      const { data } = await manufacturerAPI.transfer(serial, { distributorId: selectedDist });
      setTxState({ status: "success", txHash: data.txHash });
      toast.success("Transfer initiated on blockchain!");
    } catch (err) {
      setTxState({ status: "idle" });
      toast.error(err.response?.data?.error || "Transfer failed");
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Transfer to Distributor</h1>
        <p className="page-subtitle">Initiate blockchain transfer to an approved distributor</p>
      </div>
      <div style={{ maxWidth: 480 }}>
        <div className="card-accent" style={{ padding: 28 }}>
          <form onSubmit={handleTransfer} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div className="input-group">
              <label className="input-label">Battery Serial Number</label>
              <input className="input" value={serial} onChange={e => setSerial(e.target.value.toUpperCase())} placeholder="BAT-XXXX-XXX" required />
            </div>
            <div className="input-group">
              <label className="input-label">Select Distributor</label>
              <select className="input" value={selectedDist} onChange={e => setSelectedDist(e.target.value)} required>
                <option value="">-- Choose an approved distributor --</option>
                {distributors.map(d => <option key={d.id} value={d.id}>{d.organization_name || d.name}</option>)}
              </select>
            </div>
            <TxStatus status={txState.status} txHash={txState.txHash} message="Transferred on blockchain" />
            <button className="btn btn-primary" type="submit" disabled={txState.status === "pending"} style={{ justifyContent: "center", height: 46 }}>
              {txState.status === "pending" ? "Confirming..." : <><Truck size={16} /> Initiate Transfer</>}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function ManufacturerPortal() {
  const navigate = useNavigate();
  const [transferSerial, setTransferSerial] = useState(null);

  return (
    <div className="page-layout">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard onRegister={() => navigate("/manufacturer/register")} onTransfer={s => { setTransferSerial(s); navigate("/manufacturer/batteries"); }} />} />
          <Route path="/register" element={<RegisterBattery />} />
          <Route path="/batteries" element={<TransferPage preSerial={transferSerial} />} />
        </Routes>
      </main>
    </div>
  );
}
