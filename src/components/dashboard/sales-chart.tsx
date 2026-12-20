"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR } from "@/lib/utils";

export interface DailySalesPoint {
  label: string;
  sales: number;
  orders: number;
}

export function SalesChart({ data }: { data: DailySalesPoint[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="saffronBar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF6B2B" stopOpacity={1} />
              <stop offset="100%" stopColor="#C23B0C" stopOpacity={0.75} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#24242F" vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#71717A"
            fontSize={12}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke="#71717A"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `Rs.${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
          />
          <Tooltip
            cursor={{ fill: "rgba(255, 107, 43, 0.08)" }}
            contentStyle={{
              backgroundColor: "#15151C",
              border: "1px solid #2A2A35",
              borderRadius: "12px",
              color: "#fff",
              fontSize: "12px",
            }}
            formatter={(value: number, name: string) =>
              name === "sales" ? [formatINR(value), "Sales"] : [value, "Orders"]
            }
          />
          <Bar
            dataKey="sales"
            fill="url(#saffronBar)"
            radius={[8, 8, 0, 0]}
            maxBarSize={46}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
