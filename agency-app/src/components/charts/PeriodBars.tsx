// src/components/charts/PeriodBars.tsx
// Week / month bar charts in the Diagnosica dashboard style
// (ported from caseflow/internal-dashboard/src/period.tsx).
// One bar per period per series; the in-progress period is drawn lighter so a
// half-finished week never reads as a drop. No grid; tooltip shows the change
// against the previous period.
import React from 'react';
import { Box, Typography, ToggleButton, ToggleButtonGroup, useMediaQuery } from '@mui/material';
import { BarChart } from '@mui/x-charts/BarChart';
import { Grain, Periods, changeNote } from '../../utils/periodBuckets';

export type { Grain, Periods } from '../../utils/periodBuckets';

export const CHART_COLORS = ['#2563eb', '#16a34a', '#f59e0b', '#8b5cf6', '#ef4444', '#0ea5e9', '#ec4899', '#14b8a6', '#a16207', '#64748b'];

export type BarSeries = { label: string; data: (number | null)[]; color?: string };

/** Lighter twin of a hex colour, for the in-progress period. */
const tint = (hex: string): string => (/^#[0-9a-f]{6}$/i.test(hex) ? `${hex}66` : hex);

const defaultFormat = (v: number) =>
  Math.abs(v) >= 100 || Number.isInteger(v)
    ? Math.round(v).toLocaleString('en-GB')
    : v.toLocaleString('en-GB', { maximumFractionDigits: 2 });

export const EmptyChart: React.FC<{ text?: string }> = ({ text = 'No data in this range yet.' }) => (
  <Box sx={{ py: 6, textAlign: 'center' }}>
    <Typography variant="body2" sx={{ color: '#94a3b8' }}>{text}</Typography>
  </Box>
);

export const PeriodBars: React.FC<{
  periods: Periods | null;
  grain: Grain;
  series: BarSeries[];
  height?: number;
  hideLegend?: boolean;
  format?: (v: number) => string;
  stacked?: boolean;
  /** Legend click (e.g. focus one series); receives the clicked item, whose id is the series label. */
  onLegendItemClick?: (event: React.MouseEvent, item: any, index: number) => void;
}> = ({ periods, grain, series, height = 280, hideLegend, format = defaultFormat, stacked, onLegendItemClick }) => {
  const isPhone = useMediaQuery('(max-width:600px)');
  const hasData = series.some(s => s.data.some(v => v != null && v !== 0));
  if (!periods || !periods.labels.length || !series.length || !hasData) return <EmptyChart />;

  const h = isPhone ? Math.round(height * 0.8) : height;
  const step = Math.max(1, Math.ceil(periods.labels.length / (isPhone ? 5 : 16)));
  const values = series.flatMap(s => s.data.filter((v): v is number => v != null));
  const peak = Math.max(0, ...values);
  const trough = Math.min(0, ...values);

  return (
    <BarChart
      height={h}
      margin={isPhone ? { left: 0, right: 8, top: 8, bottom: 0 } : { left: 8, right: 16, top: 16, bottom: 8 }}
      hideLegend={hideLegend ?? series.length < 2}
      {...(onLegendItemClick ? { slotProps: { legend: { onItemClick: onLegendItemClick } } } : {})}
      xAxis={[{
        scaleType: 'band',
        data: periods.labels,
        tickLabelInterval: (_v: unknown, i: number) => i % step === 0,
        ...(isPhone ? { tickLabelStyle: { fontSize: 10 } } : {}),
      }]}
      yAxis={[{
        ...(peak > 0 || trough < 0 ? (trough < 0 ? {} : { min: 0 }) : { min: 0, max: 1, tickMinStep: 1 }),
        valueFormatter: (v: number | null, ctx: { location: string }) =>
          v == null
            ? ''
            : ctx.location === 'tick' && Math.abs(v) >= 10000
              ? new Intl.NumberFormat('en-GB', { notation: 'compact', maximumFractionDigits: 1 }).format(v)
              : ctx.location === 'tick'
                ? v.toLocaleString('en-GB')
                : format(v),
      }]}
      series={series.map((s, idx) => {
        const color = s.color ?? CHART_COLORS[idx % CHART_COLORS.length];
        return {
          id: s.label,
          label: s.label,
          data: s.data,
          color,
          ...(stacked ? { stack: 'total' } : {}),
          colorGetter: ({ dataIndex }: { dataIndex: number }) => (periods.partial[dataIndex] ? tint(color) : color),
          valueFormatter: (v: number | null, ctx: { dataIndex: number }) => {
            if (v == null) return 'no data';
            const note = periods.partial[ctx.dataIndex] ? ' (partial period)' : '';
            return `${format(v)}${changeNote(s.data, ctx.dataIndex, grain)}${note}`;
          },
        };
      })}
    />
  );
};

export const SeriesCaption: React.FC<{ label: string; color: string }> = ({ label, color }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12, color: '#64748b', mb: 0.25 }}>
    <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: color }} />
    {label}
  </Box>
);

/**
 * Two independently scaled bar charts stacked — e.g. impressions (thousands)
 * and engagements (tens) on one axis would flatten the smaller series.
 */
export const PeriodSplit: React.FC<{
  periods: Periods | null;
  grain: Grain;
  primary: BarSeries;
  secondary: BarSeries;
  height?: number;
  format?: (v: number) => string;
}> = ({ periods, grain, primary, secondary, height = 200, format }) => {
  const c1 = primary.color ?? CHART_COLORS[0];
  const c2 = secondary.color ?? CHART_COLORS[1];
  return (
    <>
      <SeriesCaption label={primary.label} color={c1} />
      <PeriodBars periods={periods} grain={grain} series={[{ ...primary, color: c1 }]} height={height} hideLegend format={format} />
      <Box sx={{ mt: 1 }}>
        <SeriesCaption label={secondary.label} color={c2} />
        <PeriodBars periods={periods} grain={grain} series={[{ ...secondary, color: c2 }]} height={height} hideLegend format={format} />
      </Box>
    </>
  );
};

export const GrainToggle: React.FC<{ value: Grain; onChange: (g: Grain) => void }> = ({ value, onChange }) => (
  <ToggleButtonGroup
    size="small"
    exclusive
    value={value}
    onChange={(_, v: Grain | null) => v && onChange(v)}
    aria-label="Group charts by"
    sx={{
      backgroundColor: '#f8fafc',
      borderRadius: 2,
      '& .MuiToggleButton-root': {
        border: 'none',
        borderRadius: 2,
        px: 2,
        py: 0.75,
        fontSize: '13px',
        fontWeight: 600,
        textTransform: 'none',
        color: '#64748b',
        '&.Mui-selected': { backgroundColor: '#667eea', color: 'white', '&:hover': { backgroundColor: '#5a67d8' } },
        '&:hover': { backgroundColor: '#f1f5f9' },
      },
    }}
  >
    <ToggleButton value="week">Week</ToggleButton>
    <ToggleButton value="month">Month</ToggleButton>
  </ToggleButtonGroup>
);
