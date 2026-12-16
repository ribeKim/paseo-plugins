export type DiffLine = {
  text: string;
  kind: "hunk" | "add" | "remove" | "context" | "note";
  before?: number;
  after?: number;
  hunkIndex?: number;
};

export function diffLines(patch: string) {
  const rows: DiffLine[] = [];
  let before = 0;
  let after = 0;
  let hunk = false;
  let hunkIndex = 0;
  let added = 0;
  let removed = 0;
  for (const raw of patch.split("\n")) {
    const text = raw.replace(/\t/g, "    ").replace(/\r$/, "");
    const header = text.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (header) {
      hunk = true;
      before = Number(header[1]);
      after = Number(header[2]);
      rows.push({ text, kind: "hunk", hunkIndex: hunkIndex++ });
    } else if (text.startsWith("diff --git ")) {
      hunk = false;
    } else if (!hunk) {
      if (/^(rename |copy |old mode|new mode|similarity |deleted file|new file)/.test(text)) rows.push({ text, kind: "note" });
    } else if (text[0] === "+") {
      rows.push({ text: text.slice(1), kind: "add", after: after++ });
      added++;
    } else if (text[0] === "-") {
      rows.push({ text: text.slice(1), kind: "remove", before: before++ });
      removed++;
    } else if (text[0] === " ") {
      rows.push({ text: text.slice(1), kind: "context", before: before++, after: after++ });
    } else if (text) {
      rows.push({ text, kind: "note" });
    }
  }
  return { rows, added, removed };
}

export type DiffPair = { left?: DiffLine; right?: DiffLine; header?: DiffLine };

// Pair replacements within a change block. Context and hunk boundaries never move.
export function splitLines(lines: DiffLine[]) {
  const pairs: DiffPair[] = [];
  let removed: DiffLine[] = [];
  let added: DiffLine[] = [];
  function flush() {
    for (let i = 0; i < Math.max(removed.length, added.length); i++) {
      pairs.push({ left: removed[i], right: added[i] });
    }
    removed = [];
    added = [];
  }
  for (const line of lines) {
    if (line.kind === "remove") removed.push(line);
    else if (line.kind === "add") added.push(line);
    else {
      flush();
      pairs.push(line.kind === "context" ? { left: line, right: line } : { header: line });
    }
  }
  flush();
  return pairs;
}
