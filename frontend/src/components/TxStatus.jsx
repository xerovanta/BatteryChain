import { CheckCircle, Clock, ExternalLink } from "lucide-react";

/**
 * TxStatus — shows blockchain transaction state
 * status: 'idle' | 'pending' | 'success'
 */
export default function TxStatus({ status, txHash, message }) {
  if (status === "idle") return null;

  const styles = {
    pending: { border: "1px solid rgba(245, 158, 11, 0.3)", bg: "rgba(245, 158, 11, 0.05)", color: "#f59e0b" },
    success: { border: "1px solid rgba(34, 197, 94, 0.3)", bg: "rgba(34, 197, 94, 0.05)", color: "#22c55e" },
  };

  const s = styles[status] || styles.pending;

  return (
    <div
      style={{
        border: s.border,
        background: s.bg,
        borderRadius: 10,
        padding: "14px 16px",
        display: "flex",
        alignItems: "flex-start",
        gap: 12,
        marginTop: 12,
        animation: "fadeIn 0.3s ease both",
      }}
    >
      {status === "pending" ? (
        <Clock size={18} color={s.color} style={{ flexShrink: 0, marginTop: 1 }} />
      ) : (
        <CheckCircle size={18} color={s.color} style={{ flexShrink: 0, marginTop: 1 }} />
      )}
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: s.color }}>
          {status === "pending" ? "Confirming on Blockchain..." : "Transaction Confirmed ✓"}
        </div>
        {message && (
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 3 }}>{message}</div>
        )}
        {txHash && status === "success" && (
          <div className="tx-hash" style={{ marginTop: 8, fontSize: 11 }}>
            Tx: {txHash}
          </div>
        )}
      </div>
    </div>
  );
}
