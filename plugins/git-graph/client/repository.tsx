import { useActionHandler, useActionScope, useRpc } from "@getpaseo/plugin/client";
import { Modal, useToast } from "@getpaseo/plugin/client/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { actionRpc, type Action, type Change, type GitRef, type Range, type Snapshot, type Source } from "../shared/git";
import { changedCount, tracking, unavailable } from "../shared/actions";
import { workingId } from "../shared/graph";
import { toggleFolders, type FileView } from "./file-tree";
import { DesignContext, useUI } from "./ui";

export type Page = "branches" | "history" | "details";
export type Selection = typeof workingId | Range;
export type Preview = { file: Change; source: Source };
type Request = { state: Snapshot; action: Action };
type Draft = { summary: string; body: string };
type Props = {
  state: Snapshot; width: number; workspaceId: string;
  setModified?: (modified: boolean) => void;
  queryKey: string[]; refreshing: boolean; children: ReactNode;
};

function useRepository({ state, workspaceId, setModified, width, queryKey, refreshing }: Props) {
  const { compact, t } = useUI();
  const queryClient = useQueryClient();
  const [page, setPage] = useState<Page>("history");
  const [navHidden, setNavHidden] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [focus, setFocus] = useState<Selection | null>(null);
  const [reference, setReference] = useState<GitRef | null>(null);
  const [comparison, setComparison] = useState<string | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const viewKey = [...queryKey, "file-view"];
  const [fileView, updateView] = useState<FileView>(() => queryClient.getQueryData<FileView>(viewKey) ?? "tree");
  const [collapsedFolders, setCollapsedFolders] = useState<ReadonlySet<string>>(() => new Set());
  function setFileView(view: FileView) {
    updateView(view);
    queryClient.setQueryData(viewKey, view);
  }
  function fold(keys: readonly string[]) {
    setCollapsedFolders((current) => toggleFolders(current, keys));
  }
  // A standalone screen can switch workspaces without a tab to guard its draft.
  // Keep its draft in this client's cache, separate from the workspace panel.
  const draftKey = [...queryKey, "screen-draft"];
  const [draft, updateDraft] = useState<Draft>(() =>
    (!setModified && queryClient.getQueryData<Draft>(draftKey)) || { summary: "", body: "" });
  function setDraft(next: Draft) {
    updateDraft(next);
    if (!setModified) queryClient.setQueryData(draftKey, next);
  }
  const [dialog, setDialog] = useState<Request | null>(null);
  const [search, setSearch] = useState("");
  const [failure, setFailure] = useState<Error | null>(null);
  const [jump, setJump] = useState(0);
  const toast = useToast();
  const send = useRpc(actionRpc);
  const wide = !compact && width >= 1020;
  const dirty = changedCount(state);
  const selected: Selection = focus ?? (dirty || !state.head ? workingId : { hash: state.head });
  const range = selected === workingId ? null : selected;
  const filter = reference ? state.refs.find((item) => item.kind === reference.kind && item.name === reference.name) ?? null : null;
  const current = tracking(state);
  const defaultRemote = current.remote && state.remotes.includes(current.remote) ? current.remote
    : state.remotes.includes("origin") ? "origin" : state.remotes[0] ?? "";
  const unsaved = !!(draft.summary || draft.body);
  useEffect(() => {
    if (!setModified) return;
    setModified(unsaved);
    return () => setModified(false);
  }, [setModified, unsaved]);

  function select(item: Selection, reveal = true) {
    setPreview(null);
    setNavOpen(false);
    if (item === workingId || item.stash) {
      setComparison(null);
      setFocus(item);
    } else {
      setFocus({ ...item, base: comparison && comparison !== item.hash ? comparison : item.base });
    }
    if (reveal) setPage("details");
  }

  function browse(ref: GitRef | null) {
    setReference(ref);
    setSearch("");
    setJump((n) => n + 1);
    const hash = ref?.hash ?? state.head;
    select(hash ? { hash } : workingId, false);
    setPage("history");
  }

  function toggleNav() {
    if (preview && wide) {
      setPreview(null);
      setNavHidden(false);
      return;
    }
    if (compact) {
      setPreview(null);
      setPage(page === "branches" ? "history" : "branches");
    } else if (wide) setNavHidden((hidden) => !hidden);
    else setNavOpen((open) => !open);
  }

  function compare(hash: string | null) {
    setComparison(hash);
    setPreview(null);
    if (range) setFocus({ hash: range.hash });
    if (hash) setPage("history");
  }

  function swap() {
    if (!range?.base) return;
    setComparison(range.hash);
    setFocus({ hash: range.base, base: range.hash });
    setPreview(null);
  }

  function refresh() {
    setFailure(null);
    void queryClient.invalidateQueries({ queryKey });
  }

  const mutation = useMutation({
    mutationFn: ({ action, state: original }: Request) => send({ workspaceId, revision: original.revision, action }),
    retry: false,
    onSuccess: (_, { action }) => {
      setDialog(null);
      setFailure(null);
      if (action.kind === "commit") setDraft({ summary: "", body: "" });
      if (action.kind === "stage" || action.kind === "unstage") {
        if (!action.hunk) setPreview(null);
      } else {
        toast.show(action.kind === "commit" ? t("committed") : t(action.kind) + " · " + t("success"), { variant: "success" });
        if (action.kind !== "push" && action.kind !== "fetch") {
          setComparison(null);
          setReference(null);
          setPreview(null);
          setFocus(action.kind === "apply" ? workingId : null);
          setPage(action.kind === "apply" ? "details" : "history");
          setJump((n) => n + 1);
        }
      }
    },
    onError: (error: Error) => {
      setFailure(error);
      if (error.message.includes("GIT_GRAPH_STALE")) setDialog(null);
    },
    onSettled: async (_, error, { action }) => {
      const key = [...queryKey, "snapshot"];
      await queryClient.invalidateQueries({ queryKey: key });
      if (error || !("hunk" in action) || !action.hunk) return;
      const latest = queryClient.getQueryData<Snapshot>(key);
      const kind = action.kind === "stage" ? "unstaged" : "staged";
      const file = latest?.[kind].find((entry) => entry.path === action.path);
      setPreview((old) => {
        if (old?.file.path !== action.path || old?.source.kind !== kind) return old;
        return latest && file ? { file, source: { kind, revision: latest.revision } } : null;
      });
    },
  });

  function request(action: Action) {
    if (mutation.isPending) return;
    const reason = unavailable(state, action.kind);
    if (reason) {
      toast.show(t(reason), { variant: "warning" });
      return;
    }
    setFailure(null);
    setNavOpen(false);
    if (["stage", "unstage", "commit"].includes(action.kind)) mutation.mutate({ state, action });
    else setDialog({ state, action });
  }

  const scope = useActionScope("graph");
  useActionHandler("back", () => {
    if (preview) setPreview(null);
    else if (search) setSearch("");
    else if (comparison) compare(null);
    else if (compact && page !== "history") setPage("history");
    else return { handled: false };
  }, { scope });

  return {
    state, selected, range, dirty, filter, select, browse, jump, comparison, compare, swap,
    fileView, setFileView, collapsedFolders, fold,
    width, wide, page, setPage, navHidden, toggleNav, navOpen, setNavOpen, search, setSearch, scope,
    preview, setPreview, draft, setDraft, workspaceId, queryKey, refresh, refreshing,
    failure, setFailure, dialog, setDialog, request, submit: mutation.mutate,
    pending: mutation.isPending, defaultRemote,
  };
}

const Context = createContext<ReturnType<typeof useRepository> | null>(null);

export function Repository(props: Props) {
  return <Context.Provider value={useRepository(props)}>{props.children}</Context.Provider>;
}

export function useRepo() {
  const value = useContext(Context);
  if (!value) throw new Error("Git repository unavailable");
  return value;
}

// Paseo mounts compact sheets in a separate React tree. It restores the SDK's
// context there, but the panel's own providers need to cross that boundary too.
export function RepositoryModal({ title, onClose, list, children }: {
  title: string; onClose: () => void; list?: boolean; children: ReactNode;
}) {
  const design = useUI();
  const repository = useRepo();
  return <Modal open title={title} onOpenChange={(open) => { if (!open) onClose(); }}>
    <Modal.Content scrollable={!list} contentContainerStyle={list ? { padding: 0, gap: 0 } : undefined}>
      <DesignContext.Provider value={design}>
        <Context.Provider value={repository}>{children}</Context.Provider>
      </DesignContext.Provider>
    </Modal.Content>
  </Modal>;
}
