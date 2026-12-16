import { findSvgIconProblem } from "@getpaseo/plugin";
import { describe, expect, it } from "vitest";
import { buildGraph, graphIcon, workingId } from "../shared/graph";
import { diffLines, splitLines } from "../shared/diff";

describe("commit topology", () => {
  it("keeps the working-tree lane connected to HEAD even if a different tip is newer", () => {
    const graph = buildGraph([
      { hash: workingId, parents: ["HEAD"] },
      { hash: "other", parents: ["base"] },
      { hash: "HEAD", parents: ["base"] },
      { hash: "base", parents: [] },
    ]);
    expect(graph.columns).toBe(2);
    expect(graph.rows.map((row) => row.lane)).toEqual([0, 1, 0, 0]);
    expect(graph.rows.map((row) => row.color)).toEqual([0, 1, 0, 1]);
    expect(graph.rows[2].lines).toContainEqual({ part: "through", from: 1, to: 0, color: 1 });
  });

  it("routes every output edge to its actual parent through octopus merges and crossing lines", () => {
    const commits = [
      { hash: "A", parents: ["B", "D", "F"] },
      { hash: "C", parents: ["G", "H"] },
      { hash: "B", parents: ["D", "E"] },
      { hash: "D", parents: ["G"] },
      { hash: "E", parents: ["F"] },
      { hash: "F", parents: ["H"] },
      { hash: "G", parents: ["H"] },
      { hash: "H", parents: [] },
    ];
    const { rows, columns } = buildGraph(commits);
    expect(rows[0].merge).toBe(true);
    for (const [i, current] of rows.entries()) {
      const edges = current.lines.filter((edge) => edge.part === "out");
      expect(edges.length).toBe(commits[i].parents.length);
      for (const [j, edge] of edges.entries()) {
        let lane = edge.to;
        let target;
        for (const next of rows.slice(i + 1)) {
          if (next.lane === lane) { target = next.hash; break; }
          lane = next.lines.find((line) => line.from === lane && line.part === "through")!.to;
        }
        expect(target).toBe(commits[i].parents[j]);
      }
      const { svg } = graphIcon(current, columns, 112, 42, ["navy", "teal", "red"], "white", true);
      expect(findSvgIconProblem(svg)).toBeNull();
      expect(svg).not.toMatch(/undefined|NaN/);
    }
  });

  it("does not change earlier routes when loading older pages", () => {
    const first = [{ hash: "tip", parents: ["left", "right"] }, { hash: "left", parents: ["base"] }];
    const more = [{ hash: "right", parents: ["base"] }, { hash: "base", parents: [] }];
    expect(buildGraph(first).rows).toEqual(buildGraph([...first, ...more]).rows.slice(0, 2));
  });
});

describe("diff layout", () => {
  it("pairs uneven replacements, preserves contexts and restarts line numbers per hunk", () => {
    const diff = [
      "diff --git a/test b/test", "--- a/test", "+++ b/test",
      "@@ -4,2 +4,3 @@", "-old", "+new", "+added", " same",
      "@@ -12,2 +13,1 @@", "---old", " end", "\\ No newline at end of file", "",
    ].join("\n");
    const { rows, added, removed } = diffLines(diff);
    expect([added, removed]).toEqual([2, 2]);
    const pairs = splitLines(rows);
    expect(pairs).toMatchObject([
      { header: { kind: "hunk", hunkIndex: 0 } },
      { left: { before: 4, text: "old" }, right: { after: 4, text: "new" } },
      { left: undefined, right: { after: 5, text: "added" } },
      { left: { before: 5 }, right: { after: 6 } },
      { header: { kind: "hunk", hunkIndex: 1 } },
      { left: { text: "--old", before: 12 }, right: undefined },
      { left: { before: 13 }, right: { after: 13 } },
      { header: { kind: "note" } },
    ]);
  });
});
