import { useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PracticeReportTrend } from "@workspace/api-client-react";
import { Panel, Tabs } from "@/components/kit";
import { AdvancedDetails } from "@/components/list-tools";

type Metric = "readings" | "completed" | "enrolled";
const META: Record<Metric, { label: string; desc: string; color: string }> = {
  readings: { label: "Readings", desc: "Valid recorded observation rows per practice-calendar day (not monitoring days)", color: "hsl(22 88% 42%)" },
  completed: { label: "Completed tasks", desc: "Tasks completed per day", color: "hsl(220 5% 12%)" },
  enrolled: { label: "Enrollment starts", desc: "Recorded enrollment starts per practice-calendar day, regardless of current status", color: "hsl(189 74% 34%)" },
};
const axis = { fontSize: 11, fill: "hsl(220 4% 42%)" };

/** One metric at a time so different count scales never share an axis. */
export function TrendPanel({ trend }: { trend: PracticeReportTrend[] }) {
  const [m, setM] = useState<Metric>("readings");
  const meta = META[m];
  return (
    <Panel title="Daily trend" sub={meta.desc} className="min-w-0 overflow-hidden">
      <Tabs tabs={(Object.keys(META) as Metric[]).map((id) => ({ id, label: META[id].label }))} value={m} onChange={setM} />
      {trend.length === 0 ? <p className="py-8 text-center text-xs text-muted-foreground">No days in this period.</p> : (
        <div className="mt-3 h-56" role="img" aria-label={`${meta.label} per day, ${trend[0].day} to ${trend[trend.length - 1].day}`}>
          <ResponsiveContainer><LineChart data={trend} margin={{ left: -18 }}>
            <CartesianGrid stroke="hsl(40 12% 91%)" vertical={false} />
            <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} minTickGap={24} />
            <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} domain={[0, "auto"]} />
            <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
            <Line dataKey={m} name={meta.label} stroke={meta.color} strokeWidth={2} dot={false} />
          </LineChart></ResponsiveContainer>
        </div>
      )}
      <AdvancedDetails label="Trend data table" className="mt-3" testid="details-trend-table">
        <div className="max-h-64 overflow-auto">
          <table className="w-full text-xs"><thead><tr className="text-left text-muted-foreground"><th scope="col" className="py-1 pr-3 font-medium">Day</th><th scope="col" className="py-1 pr-3 text-right font-medium">Readings</th><th scope="col" className="py-1 pr-3 text-right font-medium">Completed</th><th scope="col" className="py-1 text-right font-medium">Enrolled</th></tr></thead>
            <tbody>{trend.map((t) => <tr key={t.day} className="tnum border-t border-border"><td className="py-1 pr-3">{t.day}</td><td className="py-1 pr-3 text-right">{t.readings}</td><td className="py-1 pr-3 text-right">{t.completed}</td><td className="py-1 text-right">{t.enrolled}</td></tr>)}</tbody></table>
        </div>
      </AdvancedDetails>
    </Panel>
  );
}
