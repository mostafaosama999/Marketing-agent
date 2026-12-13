// src/components/features/analytics/ResponseTrendsSection.tsx
// Response trends charts embedded in the Leads Analytics tab (Outreach Activity section).
// Follows the day range and the Week/Month grain selected in the Outreach Activity header.
import React, { useMemo } from 'react';
import { Box, Typography, Card, CardContent } from '@mui/material';
import { Lead } from '../../../types/lead';
import {
  getLinkedInDate,
  getEmailDate,
  hasLinkedInResponse,
  hasEmailResponse,
} from '../../../utils/outreachHelpers';
import { Grain, buildPeriods, sumInto } from '../../../utils/periodBuckets';
import { PeriodBars, EmptyChart } from '../../charts/PeriodBars';

interface ResponseTrendsSectionProps {
  leads: Lead[];
  dayRange: number | 'all';
  grain: Grain;
}

const titleSx = {
  fontWeight: 700,
  mb: 1,
  background: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
  backgroundClip: 'text',
  WebkitBackgroundClip: 'text',
  color: 'transparent',
};

export const ResponseTrendsSection: React.FC<ResponseTrendsSectionProps> = ({ leads, dayRange, grain }) => {
  // A response is attributed to the period the outreach was SENT (same convention
  // as the Monthly Outreach Summary table): leads have no separate response timestamp.
  const data = useMemo(() => {
    const cutoff = dayRange === 'all'
      ? null
      : (() => {
          const d = new Date();
          d.setDate(d.getDate() - dayRange);
          d.setHours(0, 0, 0, 0);
          return d;
        })();
    const inRange = (d: Date | null): Date | null =>
      d && !isNaN(d.getTime()) && (!cutoff || d >= cutoff) ? d : null;

    const li = leads.map(lead => ({ date: inRange(getLinkedInDate(lead)), replied: hasLinkedInResponse(lead) }));
    const em = leads.map(lead => ({ date: inRange(getEmailDate(lead)), replied: hasEmailResponse(lead) }));

    const periods = buildPeriods(grain, { from: cutoff, dates: [...li, ...em].map(x => x.date) });
    if (!periods) return null;

    const liSent = sumInto(periods, grain, li);
    const emSent = sumInto(periods, grain, em);
    const liResp = sumInto(periods, grain, li.filter(x => x.replied));
    const emResp = sumInto(periods, grain, em.filter(x => x.replied));
    const rate = (r: number[], s: number[]) => r.map((v, i) => (s[i] > 0 ? +((v / s[i]) * 100).toFixed(1) : null));

    return { periods, liResp, emResp, liRate: rate(liResp, liSent), emRate: rate(emResp, emSent) };
  }, [leads, grain, dayRange]);

  const rangeLabel = dayRange === 'all' ? 'all time' : `last ${dayRange} days`;
  const per = grain === 'week' ? 'per week' : 'per month';

  return (
    <Card sx={{
      background: 'rgba(255, 255, 255, 0.9)',
      borderRadius: 3,
      backdropFilter: 'blur(20px)',
      border: '1px solid rgba(226, 232, 240, 0.5)',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.08)',
      mb: 4,
    }}>
      <CardContent sx={{ p: 4 }}>
        <Typography variant="h5" sx={titleSx}>Responses Over Time</Typography>
        <Typography variant="body2" sx={{ color: '#64748b', mb: 2 }}>
          LinkedIn and email responses {per} ({rangeLabel}), attributed to the period the outreach was sent
        </Typography>

        {data ? (
          <>
            <PeriodBars
              periods={data.periods}
              grain={grain}
              series={[
                { label: 'LinkedIn responses', data: data.liResp, color: '#0077b5' },
                { label: 'Email responses', data: data.emResp, color: '#ea4335' },
              ]}
            />

            <Box sx={{ mt: 4 }}>
              <Typography variant="h5" sx={titleSx}>Response Rate Over Time</Typography>
              <Typography variant="body2" sx={{ color: '#64748b', mb: 2 }}>
                Responses as a percentage of outreach sent in each {grain}
              </Typography>
              <PeriodBars
                periods={data.periods}
                grain={grain}
                format={v => `${v.toFixed(1)}%`}
                series={[
                  { label: 'LinkedIn response %', data: data.liRate, color: '#0077b5' },
                  { label: 'Email response %', data: data.emRate, color: '#ea4335' },
                ]}
              />
            </Box>
          </>
        ) : (
          <EmptyChart text="No response data in the selected range" />
        )}
      </CardContent>
    </Card>
  );
};

export default ResponseTrendsSection;
