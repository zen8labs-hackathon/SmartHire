import type { Candidate, Job, Stage } from "../data";

/** Outcome of a candidate's current sub-stage within its stage. */
export function outcome(
  s: Stage,
  sub: string,
): "passed" | "notpass" | "withdrawn" | "active" {
  if (sub === s.pass) return "passed";
  if (s.withdraw?.includes(sub)) return "withdrawn";
  if (s.notPass ? s.notPass.includes(sub) : sub === s.fail) return "notpass";
  return "active";
}

export function getPositionStageMetrics(job: Job, cands: Candidate[], stages: Stage[]) {
  const idx = (c: Candidate) => stages.findIndex((s) => s.id === c.stage);
  const keysOf = (s: Stage, subs: string[] = s.subs) =>
    subs.map((x) => s.id + ":" + x);

  const stats = stages.map((s, i) => {
    const here = cands.filter((c) => c.stage === s.id);
    const by = { passed: 0, notpass: 0, withdrawn: 0, active: 0 };
    here.forEach((c) => by[outcome(s, c.sub)]++);
    const active = here.filter((c) => outcome(s, c.sub) === "active");
    return {
      s,
      i,
      n: here.length,
      ...by,
      over: s.sla ? active.filter((c) => c.days > s.sla!) : [],
    };
  });
  const lastI = stages.length - 1;
  const probI = stages.findIndex((s) => s.probation);
  const offerI = Math.max(0, (probI > 0 ? probI : lastI) - 1);
  const offerS = stages[offerI];

  const open = Math.max(0, job.headcount - job.hired);
  const atOffer = stats[offerI]
    ? stats[offerI].n - stats[offerI].notpass - stats[offerI].withdrawn
    : 0;
  // Candidates still in play at Offer or later (not dropped out there).
  const late = cands.filter(
    (c) =>
      idx(c) >= offerI &&
      idx(c) < lastI &&
      outcome(stages[idx(c)], c.sub) !== "notpass" &&
      outcome(stages[idx(c)], c.sub) !== "withdrawn",
  ).length;

  const first = stats[0];
  const stale = first
    ? cands.filter(
        (c) =>
          c.stage === first.s.id &&
          outcome(first.s, c.sub) === "active" &&
          c.days > 7,
      )
    : [];
  const overSla = stats.flatMap((x) => x.over);
  const scoreErr = cands.filter((c) => c.st === "error");
  const activeKeys = (s: Stage) =>
    keysOf(
      s,
      s.subs.filter((x) => outcome(s, x) === "active"),
    );

  return {
    idx, keysOf, stats, offerS, open, atOffer, late, first, stale, overSla, scoreErr, activeKeys,
  };
}

export function getPositionCvSources(
  cands: Candidate[],
  idx: (candidate: Candidate) => number,
  first: Stage | undefined,
) {
  // Source quality: received → passed the first stage.
  return [...new Set(cands.map((c) => c.source))]
    .map((src) => {
      const l = cands.filter((c) => c.source === src);
      return {
        src,
        n: l.length,
        p: l.filter(
          (c) =>
            idx(c) > 0 ||
            (first && c.stage === first.id && c.sub === first.pass),
        ).length,
      };
    })
    .sort((a, b) => b.n - a.n);
}
