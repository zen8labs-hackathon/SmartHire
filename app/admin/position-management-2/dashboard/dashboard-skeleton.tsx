export function DashboardSkeleton() {
  return (
    <div className="db-wrap">
      <div className="db-kpis">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="db-kpi">
            <span className="jb-skel" style={{ width: 90, height: 14 }} />
            <span
              className="jb-skel"
              style={{ width: 64, height: 30, marginTop: 4 }}
            />
            <span
              className="jb-skel"
              style={{ width: 110, height: 12, marginTop: 6 }}
            />
          </div>
        ))}
      </div>
      <span className="jb-skel" style={{ width: "100%", height: 56 }} />
      <div className="db-grid2">
        <span className="jb-skel" style={{ width: "100%", height: 280 }} />
        <span className="jb-skel" style={{ width: "100%", height: 280 }} />
      </div>
      <div className="db-grid-asym">
        <span className="jb-skel" style={{ width: "100%", height: 320 }} />
        <span className="jb-skel" style={{ width: "100%", height: 320 }} />
      </div>
    </div>
  );
}
