import { useState, useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import Sidebar from "../../components/Sidebar";
import TxStatus from "../../components/TxStatus";
import QRDisplay from "../../components/QRDisplay";
import { SkeletonRow } from "../../components/SkeletonLoader";
import { dealerAPI } from "../../services/api";
import { CheckCircle, Inbox, Package, ShoppingCart } from "lucide-react";
import toast from "react-hot-toast";

function DealerInbox() {
  const [batteries, setBatteries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [txStates, setTxStates] = useState({});

  const load = () => {
    dealerAPI.getInbox().then(({ data }) => {
      setBatteries(data.batteries);
      setLoading(false);
    }).catch(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const handleConfirm = async (serial) => {
    setTxStates(s => ({ ...s, [serial]: "pending" }));
    try {
      await dealerAPI.confirm(serial);
      setTxStates(s => ({ ...s, [serial]: "success" }));
      toast.success(`Receipt confirmed for ${serial}!`);
      setTimeout(() => { load(); setTxStates(s => { const c = { ...s }; delete c[serial]; return c; }); }, 2000);
    } catch (err) {
      setTxStates(s => ({ ...s, [serial]: "idle" }));
      toast.error(err.response?.data?.error || "Confirmation failed");
    }
  };

  return (
    <div>
      <div className="page-header"><h1 className="page-title">Inbox</h1><p className="page-subtitle">Batteries awaiting your receipt confirmation</p></div>
      <div className="card" style={{ padding: 0 }}>
        <table className="data-table">
          <thead><tr><th>Serial</th><th>Model</th><th>Manufacturer</th><th>Warranty</th><th>Action</th></tr></thead>
          <tbody>
            {loading ? Array(3).fill(0).map((_, i) => <SkeletonRow key={i} cols={5} />) :
              batteries.length === 0 ? <tr><td colSpan={5} style={{ textAlign: "center", padding: 48, color: "#475569" }}><Inbox size={32} style={{ marginBottom: 8, opacity: 0.4 }} /><br />Inbox empty</td></tr> :
              batteries.map(b => (
                <tr key={b.serial_number}>
                  <td><span className="tx-hash">{b.serial_number}</span></td>
                  <td style={{ color: "#f1f5f9" }}>{b.model}</td>
                  <td>{b.manufacturer_name}</td>
                  <td>{b.warranty_days} days</td>
                  <td>{txStates[b.serial_number] === "success" ? <span className="badge badge-success"><CheckCircle size={12} />Confirmed</span> :
                    <button className="btn btn-success" style={{ padding: "6px 14px", fontSize: 12 }} onClick={() => handleConfirm(b.serial_number)} disabled={txStates[b.serial_number] === "pending"}>
                      {txStates[b.serial_number] === "pending" ? "Confirming..." : <><CheckCircle size={13} /> Confirm</>}
                    </button>}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DealerInventory() {
  const [batteries, setBatteries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saleModal, setSaleModal] = useState(null);
  const [saleForm, setSaleForm] = useState({ customerName: "", customerPhone: "", saleDate: new Date().toISOString().split("T")[0] });
  const [txState, setTxState] = useState({ status: "idle", txHash: null });
  const [qrResult, setQrResult] = useState(null);

  useEffect(() => { dealerAPI.getInventory().then(({ data }) => { setBatteries(data.batteries); setLoading(false); }).catch(() => setLoading(false)); }, []);

  const handleSell = async (e) => {
    e.preventDefault();
    setTxState({ status: "pending", txHash: null });
    try {
      const { data } = await dealerAPI.sell(saleModal, { ...saleForm });
      setTxState({ status: "success", txHash: data.txHash });
      setQrResult({ qrCode: data.qrCode, verifyUrl: data.verifyUrl, serial: saleModal, warrantyExpiry: data.warrantyExpiry });
      toast.success("Sale recorded! Warranty activated on blockchain.");
    } catch (err) {
      setTxState({ status: "idle", txHash: null });
      toast.error(err.response?.data?.error || "Sale failed");
    }
  };

  return (
    <div>
      <div className="page-header"><h1 className="page-title">Inventory</h1><p className="page-subtitle">Record customer sales to activate warranty on blockchain</p></div>
      <div className="card" style={{ padding: 0 }}>
        <table className="data-table">
          <thead><tr><th>Serial</th><th>Model</th><th>Manufacturer</th><th>Warranty</th><th>Action</th></tr></thead>
          <tbody>
            {loading ? Array(3).fill(0).map((_, i) => <SkeletonRow key={i} cols={5} />) :
              batteries.length === 0 ? <tr><td colSpan={5} style={{ textAlign: "center", padding: 48, color: "#475569" }}><Package size={32} style={{ marginBottom: 8, opacity: 0.4 }} /><br />No batteries in inventory</td></tr> :
              batteries.map(b => (
                <tr key={b.serial_number}>
                  <td><span className="tx-hash">{b.serial_number}</span></td>
                  <td style={{ color: "#f1f5f9" }}>{b.model}</td>
                  <td>{b.manufacturer_name}</td>
                  <td>{b.warranty_days} days</td>
                  <td><button className="btn btn-primary" style={{ padding: "6px 14px", fontSize: 12 }} onClick={() => { setSaleModal(b.serial_number); setTxState({ status: "idle" }); setQrResult(null); }}>
                    <ShoppingCart size={13} /> Record Sale
                  </button></td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Sale Modal */}
      {saleModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.75)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
          <div style={{ background: "#0f1629", border: "1px solid #1e293b", borderRadius: 16, padding: 32, maxWidth: 520, width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
            {!qrResult ? (
              <>
                <h3 style={{ fontWeight: 700, fontSize: 18, color: "#f1f5f9", marginBottom: 4 }}>Record Customer Sale</h3>
                <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 20 }}>Serial: <code style={{ color: "#3b82f6" }}>{saleModal}</code> — Warranty will activate on blockchain.</p>
                <form onSubmit={handleSell} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div className="input-group"><label className="input-label">Customer Name</label>
                    <input className="input" placeholder="Full name" value={saleForm.customerName} onChange={e => setSaleForm({ ...saleForm, customerName: e.target.value })} required /></div>
                  <div className="input-group"><label className="input-label">Customer Phone</label>
                    <input className="input" placeholder="+91 98765 43210" value={saleForm.customerPhone} onChange={e => setSaleForm({ ...saleForm, customerPhone: e.target.value })} /></div>
                  <div className="input-group"><label className="input-label">Sale Date</label>
                    <input type="date" className="input" value={saleForm.saleDate} onChange={e => setSaleForm({ ...saleForm, saleDate: e.target.value })} required /></div>
                  <TxStatus status={txState.status} txHash={txState.txHash} message="Activating warranty on blockchain..." />
                  <div style={{ display: "flex", gap: 10 }}>
                    <button type="button" className="btn btn-danger" style={{ flex: 1, justifyContent: "center" }} onClick={() => setSaleModal(null)}>Cancel</button>
                    <button type="submit" className="btn btn-primary" style={{ flex: 1, justifyContent: "center" }} disabled={txState.status === "pending"}>
                      {txState.status === "pending" ? "Processing..." : "Confirm Sale & Activate Warranty"}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div style={{ textAlign: "center" }}>
                <CheckCircle size={48} color="#22c55e" style={{ marginBottom: 12 }} />
                <h3 style={{ fontWeight: 700, fontSize: 20, color: "#22c55e", marginBottom: 6 }}>Sale Recorded!</h3>
                <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 4 }}>Warranty activated until <strong style={{ color: "#f1f5f9" }}>{qrResult.warrantyExpiry ? new Date(qrResult.warrantyExpiry).toLocaleDateString("en-IN") : "—"}</strong></p>
                <div className="tx-hash" style={{ margin: "12px 0", fontSize: 11 }}>Tx: {txState.txHash}</div>
                <div style={{ margin: "20px 0" }}>
                  <QRDisplay value={qrResult.verifyUrl} serial={qrResult.serial} size={160} />
                </div>
                <p style={{ fontSize: 12, color: "#94a3b8", marginBottom: 16 }}>Give this QR code to the customer to verify their battery.</p>
                <button className="btn btn-secondary" onClick={() => { setSaleModal(null); dealerAPI.getInventory().then(({ data }) => setBatteries(data.batteries)); }}>Close</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DealerPortal() {
  return (
    <div className="page-layout">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<DealerInbox />} />
          <Route path="/inbox" element={<DealerInbox />} />
          <Route path="/inventory" element={<DealerInventory />} />
          <Route path="/sales" element={<SalesHistory />} />
        </Routes>
      </main>
    </div>
  );
}

function SalesHistory() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => { dealerAPI.getSold().then(({ data }) => { setSales(data.sales); setLoading(false); }).catch(() => setLoading(false)); }, []);

  return (
    <div>
      <div className="page-header"><h1 className="page-title">Sales History</h1><p className="page-subtitle">All customer sales with warranty information</p></div>
      <div className="card" style={{ padding: 0 }}>
        <table className="data-table">
          <thead><tr><th>Serial</th><th>Customer</th><th>Model</th><th>Sale Date</th><th>Warranty Expiry</th></tr></thead>
          <tbody>
            {loading ? Array(3).fill(0).map((_, i) => <SkeletonRow key={i} cols={5} />) :
              sales.length === 0 ? <tr><td colSpan={5} style={{ textAlign: "center", padding: 48, color: "#475569" }}>No sales recorded yet</td></tr> :
              sales.map(s => (
                <tr key={s.serial_number}>
                  <td><span className="tx-hash">{s.serial_number}</span></td>
                  <td style={{ color: "#f1f5f9" }}>{s.customer_name}</td>
                  <td>{s.model}</td>
                  <td>{s.sale_date ? new Date(s.sale_date).toLocaleDateString("en-IN") : "—"}</td>
                  <td>
                    {s.warranty_expiry ? (
                      <span className={`badge ${new Date(s.warranty_expiry) > new Date() ? "badge-success" : "badge-danger"}`}>
                        {new Date(s.warranty_expiry).toLocaleDateString("en-IN")}
                      </span>
                    ) : "—"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
