/** Skeleton loader rows for tables */
export function SkeletonRow({ cols = 4 }) {
  return (
    <tr>
      {Array(cols).fill(0).map((_, i) => (
        <td key={i} style={{ padding: "14px 16px" }}>
          <div className="skeleton" style={{ height: 16, width: i === 0 ? "80%" : "60%" }} />
        </td>
      ))}
    </tr>
  );
}

/** Skeleton card */
export function SkeletonCard({ height = 100 }) {
  return (
    <div className="card" style={{ padding: 24 }}>
      <div className="skeleton" style={{ height: 14, width: "40%", marginBottom: 12 }} />
      <div className="skeleton" style={{ height: height - 26, width: "100%" }} />
    </div>
  );
}

/** Skeleton stat card */
export function SkeletonStat() {
  return (
    <div className="stat-card">
      <div className="skeleton" style={{ height: 36, width: 80, marginBottom: 8 }} />
      <div className="skeleton" style={{ height: 14, width: 120 }} />
    </div>
  );
}
