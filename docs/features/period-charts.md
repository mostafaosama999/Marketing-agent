# Period bar charts

Every time-series chart in `agency-app` is a week/month bar chart. The style is ported from the Diagnosica internal dashboard (`caseflow/internal-dashboard/src/period.tsx`). It replaced the old daily line charts on 2026-12-13.

## Pieces
- `agency-app/src/utils/periodBuckets.ts` handles the bucketing:
  - `Grain` (`'week' | 'month'`); weeks start on Monday.
  - `buildPeriods(grain, { from?, to?, dates? })` gives a gap-filled period axis: `keys`, `labels`, `partial[]`.
  - `sumInto(periods, grain, [{date, value}])` sums dated values into those periods.
  - `toDate()` parses `YYYY-MM-DD`, `YYYYMMDD` and ISO dates.
  - `changeNote()` gives the tooltip text comparing a bar with the previous period.
- `agency-app/src/components/charts/PeriodBars.tsx` holds the components:
  - `PeriodBars`: one bar per period per series. The in-progress period is drawn in a `${hex}66` tint. No grid. Options: `stacked`, `format`, `onLegendItemClick`.
  - `PeriodSplit`: two charts, each on its own scale, for series of very different size (impressions vs engagements).
  - `GrainToggle`: the Week/Month toggle. Default is Week.
  - `EmptyChart`: the empty state.

## Where it is used
| Page | Grain control |
|---|---|
| Leads Analytics: Outreach Activity, Responses, Response Rate (`LeadAnalytics.tsx`, `ResponseTrendsSection.tsx`) | One toggle in the Outreach Activity header |
| LinkedIn engagement (`LinkedInAnalyticsPanel.tsx`) | Toggle in the card |
| Website / company website traffic (`WebsiteAnalytics.tsx`, `CompanyWebsiteAnalytics.tsx`) | Toggle in the card |
| Content Overview monthly reach (`ContentOverview.tsx`) | Fixed to month |
| Revenue Analytics (`WeeklyRevenue.tsx`): revenue, profit, tasks by client or person | Header toggle. Bars are stacked by client or person. |

## Gotchas
- Response rate is computed per period, after bucketing: responses divided by outreach sent in that period. A response counts in the period the outreach was sent, because leads have no response timestamp.
- Weekly website "users" is the sum of daily users, not unique users.
- `PeriodBars` treats a period as partial when it contains today, or when the selected range starts part-way through it. Don't read a light bar as a drop.
- Revenue Analytics groups the per-day helpers by week or month. The old `getWeekly*` helpers (a fixed 12-week window) were removed.
