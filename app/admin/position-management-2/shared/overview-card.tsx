import type * as React from "react";

export function Card({
  title,
  right,
  children,
  span,
  note,
  top,
}: {
  title: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
  span?: number;
  note?: React.ReactNode;
  top?: boolean;
}) {
  return (
    <section
      className={"ov-card" + (top ? " ov-card--top" : "")}
      style={span ? { gridColumn: "span " + span } : undefined}
    >
      <header className="ov-card__h">
        <h3>{title}</h3>
        <span className="ad-sp" />
        {right}
      </header>
      <div className="ov-card__b">{children}</div>
      {note && <footer className="ov-card__f">{note}</footer>}
    </section>
  );
}
