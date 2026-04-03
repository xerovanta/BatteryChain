import { QRCodeSVG } from "qrcode.react";
import { Download, ExternalLink } from "lucide-react";

export default function QRDisplay({ value, serial, size = 180 }) {
  if (!value) return null;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
        padding: 20,
        background: "#080d1a",
        border: "1px solid #1e293b",
        borderRadius: 12,
      }}
    >
      <div
        style={{
          padding: 12,
          background: "white",
          borderRadius: 8,
          display: "inline-block",
        }}
      >
        <QRCodeSVG value={value} size={size} level="H" />
      </div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 12, color: "#94a3b8" }}>Scan to verify authenticity</div>
        <div style={{ fontFamily: "monospace", fontSize: 12, color: "#3b82f6", marginTop: 4 }}>
          {serial}
        </div>
      </div>
      <a
        href={value}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 4,
          fontSize: 12,
          color: "#3b82f6",
          textDecoration: "none",
        }}
      >
        <ExternalLink size={12} /> Open Verify Link
      </a>
    </div>
  );
}
