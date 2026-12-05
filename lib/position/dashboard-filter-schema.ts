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

const IsoDateSchema = z.string().date();

export const DateRangeSchema = z
  .object({
    start: z.string("Enter a start date.")
      .min(1, "Enter a start date.")
      .date("Enter a valid start date."),
    end: z.string("Enter an end date.")
      .min(1, "Enter an end date.")
      .date("Enter a valid end date."),
  })
  .superRefine(({ start, end }, ctx) => {
    const today = getVNDate(0);
    const validStart = IsoDateSchema.safeParse(start).success;
    const validEnd = IsoDateSchema.safeParse(end).success;
    if (validStart && start > today) {
      ctx.addIssue({
        code: "custom",
        path: ["start"],
        message: "Start date cannot be in the future.",
      });
    }
    if (validEnd && end > today) {
      ctx.addIssue({
        code: "custom",
        path: ["end"],
        message: "End date cannot be in the future.",
      });
    }
    if (validStart && validEnd && start <= today && end <= today && end < start) {
      ctx.addIssue({
        code: "custom",
        path: ["end"],
        message: "End date must be on or after the start date.",
      });
    }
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
