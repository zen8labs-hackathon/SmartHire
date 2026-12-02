import { z } from "zod";

export const getVNDate = (monthsOffset = 0) => {
  const d = new Date(Date.now() + 7 * 3600_000);
  const targetMonth = d.getUTCMonth() + monthsOffset;
  const lastDay = new Date(
    Date.UTC(d.getUTCFullYear(), targetMonth + 1, 0),
  ).getUTCDate();

  d.setUTCDate(Math.min(d.getUTCDate(), lastDay));
  d.setUTCMonth(targetMonth);
  return d.toISOString().slice(0, 10);
};

export const DateRangeSchema = z
  .object({
    start: z.string().date(),
    end: z.string().date(),
  })
  .refine((d) => d.end <= getVNDate(0), {
    message: "endDate must not higher than today",
    path: ["end"],
  })
  .refine((d) => d.start <= d.end, {
    message: "startDate must not over endDate",
    path: ["start"],
  });

export const DashboardFilterSchema = z.object({
  chapterIds: z.array(z.string().uuid()).default([]),
  positionIds: z.array(z.string().uuid()).default([]),
  jobType: z.enum(["all", "full_time", "internship"]).default("all"),
  sources: z.array(z.string()).default([]),
  recruiterIds: z.array(z.string().uuid()).default([]),
  dateRange: DateRangeSchema.default(() => ({
    start: getVNDate(-3),
    end: getVNDate(0),
  })),
});

export type DashboardFilter = z.infer<typeof DashboardFilterSchema>;
