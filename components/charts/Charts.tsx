"use client";

import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";

const INK = "var(--color-primary)";
const MUTED = "var(--color-wood)";

const axisTick = { fontSize: 11, fill: "var(--color-wood)" } as const;
const tooltipStyle = {
  background: "var(--color-surface)",
  border: "1px solid var(--color-wood)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--color-primary)",
  padding: "6px 10px",
} as const;

function fmtDay(d: string): string {
  const [, m, dd] = d.split("-");
  return `${dd}/${m}`;
}

export function EntriesPerDayChart({ data }: { data: { day: string; entries: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={MUTED} strokeOpacity={0.2} />
        <XAxis dataKey="day" tickFormatter={fmtDay} tick={axisTick} interval="preserveStartEnd" minTickGap={28} />
        <YAxis allowDecimals={false} tick={axisTick} width={36} />
        <Tooltip contentStyle={tooltipStyle} accessibilityLayer />
        <Line type="monotone" dataKey="entries" stroke={INK} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function NewVsReturningChart({ data }: { data: { day: string; newGuests: number; returning: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={MUTED} strokeOpacity={0.2} />
        <XAxis dataKey="day" tickFormatter={fmtDay} tick={axisTick} interval="preserveStartEnd" minTickGap={28} />
        <YAxis allowDecimals={false} tick={axisTick} width={36} />
        <Tooltip contentStyle={tooltipStyle} accessibilityLayer />
        <Legend wrapperStyle={{ fontSize: 12, color: "var(--color-wood)" }} />
        <Bar dataKey="newGuests" name="New" stackId="a" fill={MUTED} fillOpacity={0.55} />
        <Bar dataKey="returning" name="Returning" stackId="a" fill={INK} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FrequencyChart({ data }: { data: { bucket: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={MUTED} strokeOpacity={0.2} />
        <XAxis dataKey="bucket" tick={axisTick} />
        <YAxis allowDecimals={false} tick={axisTick} width={36} />
        <Tooltip contentStyle={tooltipStyle} accessibilityLayer />
        <Bar dataKey="count" name="Guests" fill={INK} fillOpacity={0.75} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function WeekdayChart({ data }: { data: { label: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={MUTED} strokeOpacity={0.2} />
        <XAxis dataKey="label" tick={axisTick} />
        <YAxis allowDecimals={false} tick={axisTick} width={36} />
        <Tooltip contentStyle={tooltipStyle} accessibilityLayer />
        <Bar dataKey="count" name="Entries" fill={INK} fillOpacity={0.75} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HourChart({ data }: { data: { hour: number; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={MUTED} strokeOpacity={0.2} />
        <XAxis dataKey="hour" tick={{ ...axisTick, fontSize: 10 }} interval={0} angle={-45} textAnchor="end" height={44} />
        <YAxis allowDecimals={false} tick={axisTick} width={36} />
        <Tooltip contentStyle={tooltipStyle} accessibilityLayer />
        <Bar dataKey="count" name="Entries" fill={INK} fillOpacity={0.75} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CaptureRateChart({ data }: { data: { day: string; entries: number; bills: number | null; captureRate: number | null }[] }) {
  const series = data.filter((d) => d.captureRate != null);
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={MUTED} strokeOpacity={0.2} />
        <XAxis dataKey="day" tickFormatter={fmtDay} tick={axisTick} interval="preserveStartEnd" minTickGap={28} />
        <YAxis tick={axisTick} tickFormatter={(v) => `${Math.round(v * 100)}%`} width={44} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${(v * 100).toFixed(1)}%`} accessibilityLayer />
        <Line type="monotone" dataKey="captureRate" stroke={INK} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
