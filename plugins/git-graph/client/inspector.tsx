import { useRpc } from "@getpaseo/plugin/client";
import { copyText, FlatList, Icon, TextInput, useToast } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { View, type TextStyle } from "react-native";
import { inspectRpc, type Inspection, type Range } from "../shared/git";
import { workingId } from "../shared/graph";
import { ChangeRow, FileViewControls } from "./file-list";
import { changeRows, visibleRows, type ChangeEntry } from "./file-tree";
import { RefBadge } from "./history";
import { useRepo } from "./repository";
import { Avatar, Button, Click, Count, Label, Notice, errorMessage, fill, line, row, useUI } from "./ui";

function CommitForm() {
  const { c, t, base, sm, compact } = useUI();
  const { state, request, pending, draft, setDraft } = useRepo();
  const [expanded, setExpanded] = useState(!!draft.body);
  const message = [draft.summary.trim(), draft.body.trim()].filter(Boolean).join("\n\n");
  const disabled = pending || !draft.summary.trim() || !state.staged.length || !state.branch;
  const title = state.branch ? t("commitTo", { branch: state.branch }) : t("commit");
  const inputStyle: TextStyle = { fontSize: compact ? base : sm + 1, color: c.foreground, padding: 10 };
  return <View style={{ gap: 10, padding: 12, borderTopWidth: 1, borderColor: c.border, backgroundColor: c.surface1 }}>
    <View style={{ borderRadius: 7, borderColor: c.border, borderWidth: 1, backgroundColor: c.surface0, overflow: "hidden" }}>
      <View style={{ ...row }}>
        <TextInput accessibilityLabel={t("summary")} placeholder={t("summary")} placeholderTextColor={c.foregroundMuted}
          value={draft.summary} onChangeText={(summary) => setDraft({ ...draft, summary })}
          maxLength={512} editable={!pending} style={{ ...inputStyle, ...fill, minHeight: 39 }} />
        <Button icon={expanded ? "ChevronUp" : "ChevronDown"} label={t("expand")} small onPress={() => setExpanded(!expanded)} />
      </View>
      {expanded && <TextInput multiline accessibilityLabel={t("description")} placeholder={t("description")}
        placeholderTextColor={c.foregroundMuted} value={draft.body} onChangeText={(body) => setDraft({ ...draft, body })}
        maxLength={15000} editable={!pending} style={{ ...inputStyle, height: 74, textAlignVertical: "top", borderTopWidth: 1, borderColor: c.border }} />}
    </View>
    <Button primary wide label={title} text={title} icon="GitCommitHorizontal" disabled={disabled}
      onPress={() => request({ kind: "commit", message })} />
  </View>;
}

type Section = "staged" | "unstaged" | "conflict";
type WorkingItem = { section: Section; key: string; entry?: ChangeEntry; count: number };

function WorkingTree() {
  const { c, t, divider, compact } = useUI();
  const { state, dirty, request, pending, fileView, collapsedFolders } = useRepo();
  const [closed, setClosed] = useState<Partial<Record<Section, boolean>>>({});
  const blocked = !!state.operation || !!state.conflicts.length;
  const { groups, folders } = useMemo(() => {
    const groups = (["conflict", "unstaged", "staged"] as const).map((section) => {
      const files = section === "conflict" ? state.conflicts : state[section];
      return { section, count: files.length, rows: changeRows(files, section, fileView) };
    });
    const folders = groups.flatMap(({ rows }) => rows.filter((entry) => entry.kind === "folder").map((entry) => entry.key));
    return { groups, folders };
  }, [state.conflicts, state.unstaged, state.staged, fileView]);
  const entries = useMemo(() => {
    const items: WorkingItem[] = [];
    for (const { section, count, rows } of groups) {
      if (!count && section === "conflict") continue;
      items.push({ section, key: section, count });
      if (closed[section]) continue;
      for (const entry of visibleRows(rows, collapsedFolders)) {
        items.push({ section, key: entry.key, count, entry });
      }
    }
    return items;
  }, [groups, closed, collapsedFolders]);
  function render({ item }: { item: WorkingItem }) {
    const { section, count, entry } = item;
    if (entry) return <ChangeRow entry={entry} source={{ kind: section, revision: state.revision }} />;
    const stage = section === "unstaged";
    const title = t(stage ? "stageAll" : "unstageAll");
    return <View style={{ ...row, ...divider, backgroundColor: c.surface1, paddingHorizontal: 6 }}>
      <Click label={t(section)} expanded={!closed[section]} onPress={() => setClosed({ ...closed, [section]: !closed[section] })}
        style={{ ...line, flex: 1, minHeight: compact ? 44 : 37, paddingHorizontal: 4 }}>
        <Icon name={closed[section] ? "ChevronRight" : "ChevronDown"} size={14} color={c.foregroundMuted} />
        <Label bold small>{t(section)}</Label>
        <Count value={count} color={count ? section === "conflict" ? c.statusDanger : stage ? c.statusWarning : c.statusSuccess : undefined} />
      </Click>
      {!!count && section !== "conflict" && <Button small text={title} label={title} disabled={blocked || pending}
        onPress={() => request({ kind: stage ? "stage" : "unstage" })} />}
    </View>;
  }
  return <>
    <View style={{ ...line, ...divider, paddingHorizontal: 10, minHeight: 49 }}>
      <View style={{ ...line, ...fill }}>
        <Label bold>{t("working")}</Label>
        <Count value={dirty} />
      </View>
      <FileViewControls folders={folders} />
    </View>
    {(blocked || !state.branch) && <View style={{ ...divider, gap: 5, padding: 12 }}>
      {state.operation && <Label bold color={c.statusWarning}>{t("operation")} · {state.operation}</Label>}
      <Label muted small lines={0}>{t(blocked ? "inProgress" : "detached")}</Label>
    </View>}
    {dirty ? <FlatList style={fill} data={entries} keyExtractor={(item) => item.key} renderItem={render}
      ListFooterComponent={!state.staged.length && !blocked
        ? <Label small muted style={{ padding: 15 }}>{t("noStaged")}</Label> : null} />
      : <Notice icon="CircleCheck" title={t("clean")} detail={t("ready")} />}
    {!blocked && !!state.branch && !!dirty && <CommitForm />}
  </>;
}

function CommitInfo({ range, detail, folders }: { range: Range; detail: Inspection; folders: string[] }) {
  const { t, c, colors, locale, divider, base } = useUI();
  const { state, filter, select, request, comparison, compare, swap, pending } = useRepo();
  const { hash, stash } = range;
  const labels = state.refs.filter((ref) => ref.hash === hash);
  const chosen = (filter?.hash === hash ? filter : labels.find((ref) => ref.kind === "local") ?? labels[0]);
  const [title, ...body] = detail.message.split("\n");
  const toast = useToast();
  const totals = detail.files.reduce(({ added, removed }, file) => ({
    added: added + (file.added ?? 0), removed: removed + (file.removed ?? 0),
  }), { added: 0, removed: 0 });
  async function copy() {
    try { await copyText(hash); toast.show(t("copied"), { variant: "success" }); }
    catch { toast.error(t("copyError")); }
  }

  return <>
    <View style={{ ...divider, padding: 13, gap: 12 }}>
      <View style={line}>
        <Avatar name={detail.author} size={31} />
        <View style={fill}>
          <Label bold small>{detail.author}</Label>
          <Label muted small>{new Date(detail.time * 1000).toLocaleString(locale, {
            year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
          })}</Label>
        </View>
      </View>
      <Label selectable bold lines={0} style={{ fontSize: base + 1, lineHeight: Math.round(base * 1.5) }}>{title || t("noMessage")}</Label>
      {!!body.join("").trim() && <Label selectable muted lines={0} small style={{ lineHeight: Math.round(base * 1.45) }}>{body.join("\n").trim()}</Label>}
      <View style={{ ...row, gap: 4 }}>
        <Icon name={stash ? "Archive" : "GitCommitHorizontal"} size={16} color={c.foregroundMuted} />
        <Label code small selectable>{hash.slice(0, 10)}</Label>
        <Button small label={t("copy")} icon="Copy" onPress={copy} />
        <View style={fill} />
        {!stash && hash === state.head && <Label bold small color={c.statusSuccess}>HEAD</Label>}
      </View>
      {!!labels.length && <View style={{ ...line, flexWrap: "wrap" }}>
        {labels.map((ref, i) => <RefBadge key={ref.kind + ref.name} item={ref}
          color={ref.kind === "tag" ? c.statusWarning : colors[i % colors.length]} />)}
      </View>}
      {stash ? <Button label={t("apply")} text={t("apply")} icon="ArchiveRestore" primary disabled={pending}
        onPress={() => request({ kind: "apply", hash })} /> : <>
        {chosen && chosen.kind !== "tag" && !(chosen.kind === "local" && chosen.name === state.branch) &&
          <View style={{ ...line, flexWrap: "wrap" }}>
            {chosen.kind === "local"
              ? <Button small primary label={t("switch")} icon="ArrowRightLeft" text={t("switch")} disabled={pending}
                  onPress={() => request({ kind: "switch", branch: chosen.name, hash })} />
              : <Button small primary label={t("track")} icon="GitBranch" text={t("track")} disabled={pending}
                  onPress={() => request({ kind: "branch", branch: chosen.name.replace(/^[^/]+\//, ""), hash, track: chosen.name })} />}
            {hash !== state.head && <Button small label={t("merge")} text={t("merge")} icon="GitMerge" disabled={pending}
              onPress={() => request({ kind: "merge", branch: chosen.name, hash })} />}
          </View>}
        <View style={{ ...row, flexWrap: "wrap", gap: 3 }}>
          <Button small label={t("create")} icon="GitBranchPlus" text={t("branch")} disabled={pending}
            onPress={() => request({ kind: "branch", branch: "", hash })} />
          <Button small label={t(comparison ? "stop" : "compare")} icon="GitCompare" text={t("compare")} active={!!comparison}
            onPress={() => compare(comparison ? null : hash)} />
          {detail.parents.length <= 1 && hash !== state.head &&
            <Button small label={t("cherryPick")} icon="Cherry" text={t("cherryPick")} disabled={pending}
              onPress={() => request({ kind: "cherryPick", hash })} />}
        </View>
        {!comparison && detail.parents.length > 0 && <View style={{ ...row, flexWrap: "wrap", gap: 4 }}>
          <Label small muted>{t("parent")}</Label>
          {detail.parents.map((parent) => <Button key={parent} label={t("parent") + " " + parent} text={parent.slice(0, 7)}
            small active={detail.parents.length > 1 && parent === detail.base}
            onPress={() => select(detail.parents.length > 1 ? { hash, base: parent } : { hash: parent })} />)}
        </View>}
      </>}
    </View>
    {comparison && <View style={{ ...line, ...divider, paddingHorizontal: 10, minHeight: 43 }}>
      <Label style={fill} small code={!!range.base} lines={2}>
        {range.base ? range.base.slice(0, 8) + " → " + hash.slice(0, 8) : t("compareHint", { hash: comparison.slice(0, 8) })}
      </Label>
      {range.base && <Button small label={t("swap")} icon="ArrowRightLeft" onPress={swap} />}
      <Button small label={t("stop")} icon="X" onPress={() => compare(null)} />
    </View>}
    <View style={{ ...line, ...divider, backgroundColor: c.surface1, minHeight: 43, paddingHorizontal: 10 }}>
      <Label bold small>{t("files")}</Label>
      <Count value={detail.files.length} />
      <Label small code color={c.statusSuccess}>+{totals.added}</Label>
      <Label small code color={c.statusDanger}>−{totals.removed}</Label>
      <View style={fill} />
      <FileViewControls folders={folders} iconsOnly />
    </View>
  </>;
}

function CommitDetails({ range }: { range: Range }) {
  const { t } = useUI();
  const { workspaceId, queryKey } = useRepo();
  const inspect = useRpc(inspectRpc);
  const result = useQuery({
    queryKey: [...queryKey, "inspect", range], queryFn: () => inspect({ workspaceId, range }),
    staleTime: Infinity, retry: false,
  });
  if (result.isPending) return <Notice title={t("loading")} icon="GitCommitHorizontal" />;
  if (result.isError) return <Notice title={t("failed")} detail={errorMessage(result.error, t)} icon="CircleAlert" danger
    action={<Button label={t("retry")} text={t("retry")} onPress={() => void result.refetch()} />} />;
  return <CommitFiles range={range} detail={result.data} />;
}

function CommitFiles({ range, detail }: { range: Range; detail: Inspection }) {
  const { t } = useUI();
  const { fileView, collapsedFolders } = useRepo();
  const { rows, folders } = useMemo(() => {
    const rows = changeRows(detail.files, "history:" + range.hash + ":" + (range.base ?? ""), fileView);
    const folders = rows.filter((entry) => entry.kind === "folder").map((entry) => entry.key);
    return { rows, folders };
  }, [detail.files, fileView, range.hash, range.base]);
  const visible = useMemo(() => visibleRows(rows, collapsedFolders), [rows, collapsedFolders]);
  return <FlatList style={fill} data={visible} keyExtractor={(entry) => entry.key}
    ListHeaderComponent={<CommitInfo range={range} detail={detail} folders={folders} />}
    renderItem={({ item }) => <ChangeRow entry={item} source={{ kind: "history", range }} />}
    ListEmptyComponent={<Label small muted style={{ padding: 15 }}>{t("noFiles")}</Label>} />;
}

export function Inspector() {
  const { c } = useUI();
  const { selected } = useRepo();
  return <View style={{ ...fill, backgroundColor: c.surface0 }}>
    {selected === workingId ? <WorkingTree /> : <CommitDetails key={selected.hash} range={selected} />}
  </View>;
}
