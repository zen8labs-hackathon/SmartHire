import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { fmtPct } from "./format-dashboard-metric";
import { OutcomeReasons } from "./outcome-reasons";

export function OfferByStateCard({
  offerDetails,
  declineReasons,
  animationKey,
}: {
  offerDetails: DashboardOverviewResult["pipeline"][number]["details"];
  declineReasons: DashboardOverviewResult["offerDeclineReasons"];
  animationKey: string | null;
}) {
  const sent = offerDetails.find(({ label }) => label === "Sent")?.count ?? 0;
  const accepted =
    offerDetails.find(({ label }) => label === "Accepted")?.count ?? 0;
  const declined =
    offerDetails.find(({ label }) => label === "Declined")?.count ?? 0;
  const otherSent = Math.max(0, sent - accepted - declined);
  const outcomes = [
    { label: "Accepted", count: accepted, color: "var(--success)" },
    { label: "Declined", count: declined, color: "var(--danger)" },
    { label: "Other sent offers", count: otherSent, color: "var(--neutral-400)" },
  ];
  const acceptedEnd = fmtPct(accepted, sent, 4);
  const declinedEnd = fmtPct(accepted + declined, sent, 4);
  const ringBackground = `conic-gradient(${outcomes[0].color} 0% ${acceptedEnd}, ${outcomes[1].color} ${acceptedEnd} ${declinedEnd}, ${outcomes[2].color} ${declinedEnd} 100%)`;

  return (
    <section className="ov-card db-offer">
      <header className="ov-card__h">
        <div>
          <h3>Offer by state</h3>
          <span className="shx-small">
            Applications added in the selected date range
          </span>
        </div>
      </header>
      <div className="ov-card__b">
        {sent === 0 ? (
          <div className="db-offer__empty shx-small">
            No offers sent for the selected filters.
          </div>
        ) : (
          <div className="db-offer__chart">
            <div className="db-offer__ring">
              <div
                key={animationKey}
                className="db-offer__ring-fill db-circle-reveal"
                style={{ background: ringBackground }}
                aria-hidden="true"
              />
              <div className="db-offer__summary">
                <span className="shx-small">Acceptance rate</span>
                <strong className="db-offer__rate">{fmtPct(accepted, sent, 1)}</strong>
                <span className="shx-small">
                  {accepted.toLocaleString("en-US")} of {sent.toLocaleString("en-US")} offers accepted
                </span>
              </div>
            </div>
            <dl className="db-offer__results" aria-label="Sent offer breakdown">
              {outcomes.map(({ label, count, color }) => (
                <div key={label}>
                  <dt>
                    <i className="db-offer__swatch" style={{ background: color }} aria-hidden="true" />
                    {label}
                  </dt>
                  <dd>{count.toLocaleString("en-US")}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <OutcomeReasons heading="Decline reasons" reasons={declineReasons} />
      </div>
    </section>
  );
}
