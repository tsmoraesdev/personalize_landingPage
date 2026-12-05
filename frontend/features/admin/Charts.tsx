import type { DayPoint } from "@/shared/types";

/** Gráfico de barras em SVG puro (sem dependências), renderizado no servidor. */
export function BarChart({ points, pick, color = "#b69cff", format = (n: number) => String(n) }: {
  points: DayPoint[];
  pick: (p: DayPoint) => number;
  color?: string;
  format?: (n: number) => string;
}) {
  const w = 560, h = 170, pad = 22;
  const values = points.map(pick);
  const max = Math.max(1, ...values);
  const bw = (w - pad * 2) / points.length;
  return (
    <svg viewBox={`0 0 ${w} ${h + 22}`} role="img" aria-label="Gráfico diário" style={{ width: "100%", height: "auto" }}>
      <line x1={pad} y1={h} x2={w - pad} y2={h} stroke="#302b4d" />
      {points.map((p, i) => {
        const v = pick(p);
        const bh = (v / max) * (h - 24);
        const x = pad + i * bw;
        return (
          <g key={p.day}>
            <rect x={x + bw * 0.15} y={h - bh} width={bw * 0.7} height={bh} rx={3} fill={color}>
              <title>{`${p.day.split("-").reverse().join("/")}: ${format(v)}`}</title>
            </rect>
            {v > 0 && <text x={x + bw / 2} y={h - bh - 4} fontSize="9" textAnchor="middle" fill="#cfcbe8">{format(v)}</text>}
            {(i % Math.ceil(points.length / 8) === 0 || i === points.length - 1) && (
              <text x={x + bw / 2} y={h + 14} fontSize="9" textAnchor="middle" fill="#8f8bad">{p.day.slice(8)}/{p.day.slice(5, 7)}</text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function Funnel({ steps }: { steps: { label: string; value: number }[] }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <div className="adm-bars">
      {steps.map((s) => (
        <div className="adm-bar" key={s.label}>
          <span>{s.label}</span>
          <i style={{ width: `${Math.max(2, (s.value / max) * 100)}%` }} />
          <b>{s.value}</b>
        </div>
      ))}
    </div>
  );
}
