import { useState, useEffect } from "react";
import { Routes, Route, useNavigate } from "react-router-dom";
import Sidebar from "../../components/Sidebar";
import TxStatus from "../../components/TxStatus";
import { SkeletonRow } from "../../components/SkeletonLoader";
import { distributorAPI } from "../../services/api";
import { CheckCircle, Truck, Package, Inbox } from "lucide-react";
import toast from "react-hot-toast";

function InboxPage() {
  const [batteries, setBatteries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [txStates, setTxStates] = useState({});

  const load = () => {
    distributorAPI.getInbox().then(({ data }) => {
      setBatteries(data.batteries);
      setLoading(false);
    }).catch(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleConfirm = async (serial) => {
    setTxStates(s => ({ ...s, [serial]: "pending" }));
    try {
      const { data } = await distributorAPI.confirm(serial);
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
      <div className="page-header">
        <h1 className="page-title">Inbox</h1>
        <p className="page-subtitle">Batteries waiting for your receipt confirmation</p>
      </div>
      <div className="card" style={{ padding: 0 }}>
        <table className="data-table">
          <thead>
            <tr><th>Serial</th><th>Model</th><th>Manufacturer</th><th>Date</th><th>Action</th></tr>
          </thead>
          <tbody>
            {loading ? Array(3).fill(0).map((_, i) => <SkeletonRow key={i} cols={5} />) :
              batteries.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: "center", padding: 48, color: "#475569" }}>
                  <Inbox size={32} style={{ marginBottom: 8, opacity: 0.4 }} /><br />No batteries awaiting confirmation.
                </td></tr>
              ) :
              batteries.map(b => (
                <tr key={b.serial_number}>
                  <td><span className="tx-hash">{b.serial_number}</span></td>
                  <td style={{ color: "#f1f5f9" }}>{b.model}</td>
                  <td>{b.manufacturer_name}</td>
                  <td>{b.created_at ? new Date(b.created_at).toLocaleDateString("en-IN") : "—"}</td>
                  <td>
                    {txStates[b.serial_number] === "success" ? (
                      <span className="badge badge-success"><CheckCircle size={12} /> Confirmed</span>
                    ) : (
                      <button className="btn btn-success" style={{ padding: "6px 14px", fontSize: 12 }}
                        onClick={() => handleConfirm(b.serial_number)}
                        disabled={txStates[b.serial_number] === "pending"}>
                        {txStates[b.serial_number] === "pending" ? "Confirming..." : <><CheckCircle size={13} /> Confirm Receipt</>}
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
  );
}

function InventoryPage() {
  const [batteries, setBatteries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dealers, setDealers] = useState([]);
  const [transferModal, setTransferModal] = useState(null);
  const [selectedDealer, setSelectedDealer] = useState("");
  const [txState, setTxState] = useState("idle");

  useEffect(() => {
    Promise.all([
      distributorAPI.getInventory(),
      distributorAPI.getDealers(),
    ]).then(([inv, dl]) => {
      setBatteries(inv.data.batteries);
      setDealers(dl.data.dealers);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const handleTransfer = async (e) => {
    e.preventDefault();
    setTxState("pending");
    try {
      const { data } = await distributorAPI.transfer(transferModal, { dealerId: selectedDealer });
      setTxState("success");
      toast.success(`Transferred ${transferModal} to dealer!`);
      setTimeout(() => {
        setTransferModal(null);
        setTxState("idle");
        distributorAPI.getInventory().then(({ data }) => setBatteries(data.batteries));
      }, 2000);
    } catch (err) {
      setTxState("idle");
      toast.error(err.response?.data?.error || "Transfer failed");
    }
  };

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">My Inventory</h1>
        <p className="page-subtitle">Batteries in your possession, ready to transfer to dealers</p>
      </div>
      <div className="card" style={{ padding: 0 }}>
        <table className="data-table">
          <thead>
            <tr><th>Serial</th><th>Model</th><th>Manufacturer</th><th>Warranty</th><th>Action</th></tr>
          </thead>
          <tbody>
            {loading ? Array(3).fill(0).map((_, i) => <SkeletonRow key={i} cols={5} />) :
              batteries.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: "center", padding: 48, color: "#475569" }}><Package size={32} style={{ marginBottom: 8, opacity: 0.4 }} /><br />No batteries in inventory.</td></tr>
              ) :
              batteries.map(b => (
                <tr key={b.serial_number}>
                  <td><span className="tx-hash">{b.serial_number}</span></td>
                  <td style={{ color: "#f1f5f9" }}>{b.model}</td>
                  <td>{b.manufacturer_name}</td>
                  <td>{b.warranty_days} days</td>
                  <td>
                    <button className="btn btn-secondary" style={{ padding: "6px 12px", fontSize: 12 }} onClick={() => { setTransferModal(b.serial_number); setSelectedDealer(""); }}>
                      <Truck size={13} /> Transfer to Dealer
                    </button>
                  </td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>

      {/* Transfer Modal */}
      {transferModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100 }}>
          <div style={{ background: "#0f1629", border: "1px solid #1e293b", borderRadius: 16, padding: 32, maxWidth: 440, width: "100%" }}>
            <h3 style={{ fontWeight: 700, fontSize: 18, color: "#f1f5f9", marginBottom: 6 }}>Transfer Battery</h3>
            <p style={{ fontSize: 13, color: "#94a3b8", marginBottom: 20 }}>Serial: <code style={{ color: "#3b82f6" }}>{transferModal}</code></p>
            <form onSubmit={handleTransfer} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div className="input-group">
                <label className="input-label">Select Dealer</label>
                <select className="input" value={selectedDealer} onChange={e => setSelectedDealer(e.target.value)} required>
                  <option value="">-- Choose a dealer --</option>
                  {dealers.map(d => <option key={d.id} value={d.id}>{d.organization_name || d.name}</option>)}
                </select>
              </div>
              <TxStatus status={txState} txHash={null} />
              <div style={{ display: "flex", gap: 10 }}>
                <button type="button" className="btn btn-danger" style={{ flex: 1, justifyContent: "center" }} onClick={() => setTransferModal(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1, justifyContent: "center" }} disabled={txState === "pending"}>
                  {txState === "pending" ? "Confirming..." : "Transfer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DistributorPortal() {
  return (
    <div className="page-layout">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<InboxPage />} />
          <Route path="/inbox" element={<InboxPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
        </Routes>
      </main>
    </div>
  );
}
