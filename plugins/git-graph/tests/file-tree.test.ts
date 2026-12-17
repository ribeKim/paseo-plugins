import { describe, expect, it } from "vitest";
import { changeRows, toggleFolders, visibleRows, type ChangeEntry } from "../client/file-tree";
import type { Change } from "../shared/git";

function changed(...paths: string[]): Change[] {
  return paths.map((path) => ({ path, status: "M" }));
}

function paths(rows: ChangeEntry[]) {
  return rows.map((entry) => entry.kind === "file" ? entry.file.path : entry.path + "/");
}

function folders(rows: ChangeEntry[]) {
  return rows.filter((entry) => entry.kind === "folder");
}

describe("Git change file views", () => {
  it("orders folders before files, sorts siblings naturally and counts every descendant once", () => {
    const files = changed("README.md", "src/ui/Page10.tsx", "src/index.ts", "docs/guide.md",
      "src/ui/Page2.tsx", "src/core/index.ts");
    const rows = changeRows(files, "unstaged", "tree");
    expect(paths(rows)).toEqual([
      "docs/", "docs/guide.md", "src/", "src/core/", "src/core/index.ts",
      "src/ui/", "src/ui/Page2.tsx", "src/ui/Page10.tsx", "src/index.ts", "README.md",
    ]);
    expect(folders(rows).map(({ depth, count }) => [depth, count])).toEqual([[0, 1], [0, 4], [1, 1], [1, 2]]);
    expect(rows.map((entry) => entry.depth)).toEqual([0, 1, 0, 1, 2, 1, 2, 2, 1, 0]);
    expect(paths(changeRows(files, "unstaged", "list"))).toEqual(files.map((file) => file.path));
    expect(changeRows([], "unstaged", "tree")).toEqual([]);
  });

  it("keeps the original paths and metadata for a rename, binary and unusual filenames", () => {
    const files: Change[] = [
      { status: "R", path: "src/새 이름.ts", previous: "old/name.ts", added: 12, removed: 4 },
      { status: "A", path: "__proto__/constructor/asset.bin", added: null, removed: null },
      { status: "?", path: "tabs\tand\nlines/with\\\\backslash" },
      { status: "D", path: "package.json" },
    ];
    for (const view of ["tree", "list"] as const) {
      const rows = changeRows(files, "history", view);
      const originals = rows.flatMap((row) => row.kind === "file" ? [row.file] : []);
      expect(originals).toHaveLength(files.length);
      for (const file of files) expect(originals).toContain(file);
      expect(paths(rows)).not.toContain("old/");
    }
  });

  it("remembers a nested fold and leaves siblings and similar path prefixes visible", () => {
    const files = changed("src/app/ui/index.ts", "src/app/api/index.ts", "src/apple/index.ts", "top");
    const rows = changeRows(files, "unstaged", "tree");
    const key = (path: string) => folders(rows).find((folder) => folder.path === path)!.key;
    let closed = toggleFolders(new Set(), [key("src/app/ui")]);
    closed = toggleFolders(closed, [key("src/app")]);
    expect(paths(visibleRows(rows, closed))).toEqual(["src/", "src/app/", "src/apple/", "src/apple/index.ts", "top"]);
    closed = toggleFolders(closed, [key("src/app")]);
    expect(paths(visibleRows(rows, closed))).toEqual([
      "src/", "src/app/", "src/app/api/", "src/app/api/index.ts", "src/app/ui/", "src/apple/", "src/apple/index.ts", "top",
    ]);
    expect(paths(visibleRows(changeRows(files, "unstaged", "list"), closed))).toEqual(files.map((file) => file.path));
  });

  it("isolates folded paths by Git section, commit and comparison", () => {
    const files = changed("src/app/index.ts");
    const grouped = ["unstaged", "staged", "conflict", "history:abc:", "history:abc:def"]
      .map((scope) => changeRows(files, scope, "tree"));
    const unstaged = grouped[0];
    const keys = folders(unstaged).map((folder) => folder.key);
    const closed = toggleFolders(new Set(), keys);
    expect(paths(visibleRows(unstaged, closed))).toEqual(["src/"]);
    for (const other of grouped.slice(1)) expect(visibleRows(other, closed)).toEqual(other);
    expect(visibleRows(unstaged, toggleFolders(closed, keys))).toEqual(unstaged);
    expect(new Set(grouped.flat().map((row) => row.key)).size).toBe(15);
  });

  it("distinguishes a deleted file and a new directory at the same path", () => {
    const files = [{ status: "D", path: "config" }, { status: "A", path: "config/new.json" }];
    const rows = changeRows(files, "staged", "tree");
    expect(new Set(rows.map((entry) => entry.key)).size).toBe(3);
    expect(paths(visibleRows(rows, new Set([rows[0].key])))).toEqual(["config/", "config"]);
  });

  it("handles deep paths and large change sets without recursion or losing entries", () => {
    const depth = 4096;
    const nested = changed("a/".repeat(depth) + "leaf.txt");
    const files = Array.from({ length: 10000 }, (_, i) => ({ status: "M", path: "many/file" + i }));
    const rows = changeRows([...nested, ...files], "history", "tree");
    expect(rows).toHaveLength(depth + 1 + files.length + 1);
    expect(rows[depth]).toMatchObject({ kind: "file", depth, file: nested[0] });
    expect(rows[depth + 1]).toMatchObject({ kind: "folder", count: files.length });
    const closed = toggleFolders(new Set(), [rows[0].key, rows[depth + 1].key]);
    expect(paths(visibleRows(rows, closed))).toEqual(["a/", "many/"]);
  });
});
