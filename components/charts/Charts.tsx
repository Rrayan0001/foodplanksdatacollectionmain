"use client";

import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
} from "recharts";

const WOOD = "#8B5E3C";
const AMBER = "#D98E04";
const SUCCESS = "#2F7D4F";
const GRID = "#8B5E3C59";

function fmtDay(d: string): string {
  const [, m, dd] = d.split("-");
  return `${dd}/${m}`;
}

export function EntriesPerDayChart({ data }: { data: { day: string; entries: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
        <XAxis dataKey="day" tickFormatter={fmtDay} tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={28} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
        <Tooltip accessibilityLayer />
        <Line type="monotone" dataKey="entries" stroke={WOOD} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function NewVsReturningChart({ data }: { data: { day: string; newGuests: number; returning: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
        <XAxis dataKey="day" tickFormatter={fmtDay} tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={28} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
        <Tooltip accessibilityLayer />
        <Legend />
        <Bar dataKey="newGuests" name="New" stackId="a" fill={SUCCESS} />
        <Bar dataKey="returning" name="Returning" stackId="a" fill={WOOD} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FrequencyChart({ data }: { data: { bucket: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
        <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
        <Tooltip accessibilityLayer />
        <Bar dataKey="count" name="Guests" fill={AMBER} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function WeekdayChart({ data }: { data: { label: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
        <Tooltip accessibilityLayer />
        <Bar dataKey="count" name="Entries" fill={WOOD} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function HourChart({ data }: { data: { hour: number; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
        <XAxis dataKey="hour" tick={{ fontSize: 10 }} interval={0} angle={-45} textAnchor="end" height={44} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} width={36} />
        <Tooltip accessibilityLayer />
        <Bar dataKey="count" name="Entries" fill={WOOD} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function CaptureRateChart({ data }: { data: { day: string; entries: number; bills: number | null; captureRate: number | null }[] }) {
  const series = data.filter((d) => d.captureRate != null);
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
        <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
        <XAxis dataKey="day" tickFormatter={fmtDay} tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={28} />
        <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v * 100)}%`} width={44} />
        <Tooltip formatter={(v: number) => `${(v * 100).toFixed(1)}%`} accessibilityLayer />
        <Line type="monotone" dataKey="captureRate" stroke={AMBER} strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
