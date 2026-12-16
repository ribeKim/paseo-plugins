import type { Commit } from "./git";

type Lane = { target: string; color: number };
export type Line = { from: number; to: number; color: number; part: "in" | "out" | "through" };
export type GraphRow = {
  hash: string;
  lane: number;
  color: number;
  lines: Line[];
  merge: boolean;
};

export const workingId = "working";

// Each open lane is a promise to connect to one parent later in date order.
// Reuse a lane for a first parent, fork for additional parents and join a parent
// already in flight. Keep colors attached to paths even when a lane closes.
export function buildGraph(commits: Pick<Commit, "hash" | "parents">[]) {
  let lanes: Lane[] = [];
  let columns = 1;
  let nextColor = 0;
  const rows: GraphRow[] = [];
  for (const { hash, parents } of commits) {
    const incoming = lanes.findIndex((lane) => lane.target === hash);
    const lane = incoming < 0 ? lanes.length : incoming;
    const color = lanes[lane]?.color ?? nextColor++;
    const below = lanes.filter((_, i) => i !== lane);
    const lines: Line[] = [];
    if (incoming >= 0) lines.push({ from: lane, to: lane, color, part: "in" });
    for (const [i, target] of [...new Set(parents)].entries()) {
      let to = below.findIndex((entry) => entry.target === target);
      if (to < 0) {
        to = i === 0 ? lane : below.length;
        below.splice(to, 0, { target, color: i === 0 ? color : nextColor++ });
      }
      lines.push({ from: lane, to, color: i === 0 ? color : below[to].color, part: "out" });
    }
    const positions = new Map(below.map((entry, i) => [entry.target, i]));
    lanes.forEach((entry, from) => {
      if (from !== lane) lines.push({ from, to: positions.get(entry.target)!, color: entry.color, part: "through" });
    });
    rows.push({ hash, lane, color, lines, merge: parents.length > 1 });
    columns = Math.max(columns, lane + 1, below.length);
    lanes = below;
  }
  return { rows, columns };
}

// Paseo renders self-contained SVG icons on every platform. The square is clipped
// to one list row. Only coordinates and palette values go into the markup.
export function graphIcon(row: GraphRow, columns: number, size: number, height: number,
  colors: string[], surface: string, selected: boolean) {
  const step = Math.min(17, (size - 24) / Math.max(1, columns - 1));
  const x = (lane: number) => Math.round(14 + lane * step);
  const mid = size / 2;
  const top = mid - height / 2;
  const bottom = mid + height / 2;
  const paint = (n: number) => colors[n % colors.length];
  const paths = row.lines.map((line) => {
    const from = x(line.from);
    const to = x(line.to);
    const y1 = line.part === "out" ? mid : top;
    const y2 = line.part === "in" ? mid : bottom;
    const curve = line.from === line.to
      ? `V${y2}`
      : `V${mid} C${from} ${mid + height * 0.32} ${to} ${mid + height * 0.18} ${to} ${bottom}`;
    return `<path d="M${from} ${y1}${curve}" stroke="${paint(line.color)}" stroke-width="2" fill="none"/>`;
  }).join("");
  const center = `cx="${x(row.lane)}" cy="${mid}"`;
  const color = paint(row.color);
  const ring = selected ? `<circle ${center} r="9" fill="${color}" opacity=".22"/>` : "";
  const node = row.hash === workingId
    ? `<circle ${center} r="6" fill="${surface}" stroke="${color}" stroke-width="2" stroke-dasharray="3.3 1.4"/>`
    : `<circle ${center} r="${row.merge ? 5.5 : 4.5}" fill="${row.merge ? surface : color}" stroke="${color}" stroke-width="1.5"/>`;
  return { svg: `<svg viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">${paths}${ring}${node}</svg>` };
}
