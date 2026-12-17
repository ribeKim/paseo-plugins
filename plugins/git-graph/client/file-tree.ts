import type { Change } from "../shared/git";

export type FileView = "list" | "tree";
export type FileEntry = { kind: "file"; key: string; depth: number; file: Change };
export type FolderEntry = { kind: "folder"; key: string; depth: number; name: string; path: string; count: number };
export type ChangeEntry = FileEntry | FolderEntry;

type Folder = {
  entry: FolderEntry;
  folders: Map<string, Folder>;
  files: FileEntry[];
};

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

// Build each Git section separately. Only the presentation path is split.
// Keep the original Change, including both names of a rename, for all actions.
export function changeRows(files: readonly Change[], scope: string, view: FileView): ChangeEntry[] {
  const fileRow = (file: Change, depth: number): FileEntry =>
    ({ kind: "file", key: scope + ":file:" + file.path, depth, file });
  if (view === "list") return files.map((file) => fileRow(file, 0));

  const root: Pick<Folder, "folders" | "files"> = { folders: new Map(), files: [] };
  for (const file of files) {
    let parent = root;
    let path = "";
    const parts = file.path.split("/");
    for (let depth = 0; depth < parts.length - 1; depth++) {
      const name = parts[depth];
      path = path ? path + "/" + name : name;
      let folder = parent.folders.get(name);
      if (!folder) {
        folder = {
          entry: { kind: "folder", key: scope + ":folder:" + path, depth, name, path, count: 0 },
          folders: new Map(), files: [],
        };
        parent.folders.set(name, folder);
      }
      folder.entry.count++;
      parent = folder;
    }
    parent.files.push(fileRow(file, parts.length - 1));
  }

  // Walk the tree without relying on the JS call stack for deep paths.
  // Push in reverse order so the next item is the first folder or file.
  const result: ChangeEntry[] = [];
  const stack: (Folder | FileEntry)[] = [];
  function pushChildren(parent: Pick<Folder, "folders" | "files">) {
    parent.files.sort((a, b) => byName.compare(b.file.path, a.file.path));
    for (const file of parent.files) stack.push(file);
    const children = [...parent.folders.values()].sort((a, b) => byName.compare(b.entry.name, a.entry.name));
    for (const child of children) stack.push(child);
  }
  pushChildren(root);
  while (stack.length) {
    const node = stack.pop()!;
    if ("file" in node) result.push(node);
    else {
      result.push(node.entry);
      pushChildren(node);
    }
  }
  return result;
}

export function visibleRows(rows: ChangeEntry[], collapsed: ReadonlySet<string>) {
  if (!collapsed.size) return rows;
  let hiddenBelow = Infinity;
  return rows.filter((entry) => {
    if (entry.depth > hiddenBelow) return false;
    hiddenBelow = entry.kind === "folder" && collapsed.has(entry.key) ? entry.depth : Infinity;
    return true;
  });
}

export function toggleFolders(collapsed: ReadonlySet<string>, keys: readonly string[]) {
  const next = new Set(collapsed);
  const expand = keys.some((key) => collapsed.has(key));
  for (const key of keys) {
    if (expand) next.delete(key);
    else next.add(key);
  }
  return next;
}
