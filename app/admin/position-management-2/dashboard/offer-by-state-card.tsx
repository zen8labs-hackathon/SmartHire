import type { DashboardOverviewResult } from "@/lib/position/dashboard-overview";
import { fmtPct } from "./format-dashboard-metric";

export function OfferByStateCard({
  offerDetails,
}: {
  offerDetails: DashboardOverviewResult["pipeline"][number]["details"];
}) {
  const sent = offerDetails.find(({ label }) => label === "Sent")?.count ?? 0;
  const accepted =
    offerDetails.find(({ label }) => label === "Accepted")?.count ?? 0;
  const declined =
    offerDetails.find(({ label }) => label === "Declined")?.count ?? 0;
  const otherSent = Math.max(0, sent - accepted - declined);
  const outcomes = [
    { state: "accepted", label: "Accepted", count: accepted },
    { state: "declined", label: "Declined", count: declined },
    { state: "other", label: "Other sent offers", count: otherSent },
  ].filter(({ state, count }) => state !== "other" || count > 0);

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
        {offerDetails.length === 0 ? (
          <span className="shx-small">No offer data for the selected filters.</span>
        ) : (
          <>
            <div className="db-offer__summary">
              <span className="shx-small">Offer acceptance rate</span>
              <strong className="db-offer__rate">
                {sent > 0 ? fmtPct(accepted, sent, 1) : "—"}
              </strong>
              <span className="shx-small">
                {accepted.toLocaleString("en-US")} accepted /{" "}
                {sent.toLocaleString("en-US")} sent
              </span>
            </div>
            <div className="db-offer__bar" aria-hidden="true">
              {outcomes
                .filter(({ count }) => count > 0)
                .map(({ state, count }) => (
                  <span
                    key={state}
                    className="db-offer__segment"
                    data-state={state}
                    style={{ flexGrow: count }}
                  />
                ))}
            </div>
            <dl className="db-offer__results" aria-label="Sent offer breakdown">
              {outcomes.map(({ state, label, count }) => (
                <div key={state} data-state={state}>
                  <dt>
                    <i className="db-offer__swatch" aria-hidden="true" />
                    {label}
                  </dt>
                  <dd>{count.toLocaleString("en-US")}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>
    </section>
  );
}
