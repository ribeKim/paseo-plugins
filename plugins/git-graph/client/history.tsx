import { useActionHandler, useRpc } from "@getpaseo/plugin/client";
import { FlatList, Icon } from "@getpaseo/plugin/client/ui";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { View, type FlatList as NativeList, type TextInput as NativeInput } from "react-native";
import { buildGraph, graphIcon, workingId, type GraphRow } from "../shared/graph";
import { historyRpc, type Commit, type GitRef } from "../shared/git";
import { useRepo } from "./repository";
import { Avatar, Button, Click, Count, Label, Notice, Search, errorMessage, fill, line, mix, row, useUI } from "./ui";

function when(time: number, locale: string, now: string) {
  const seconds = Math.floor(Date.now() / 1000) - time;
  const ko = locale.startsWith("ko");
  if (seconds >= 0 && seconds < 60) return now;
  if (seconds >= 60 && seconds < 3600) return Math.floor(seconds / 60) + (ko ? "분 전" : "m ago");
  if (seconds >= 3600 && seconds < 86400) return Math.floor(seconds / 3600) + (ko ? "시간 전" : "h ago");
  return new Date(time * 1000).toLocaleDateString(locale, { month: "short", day: "numeric" });
}

export function RefBadge({ item, color, more = 0, maxWidth }: {
  item: GitRef; color: string; more?: number; maxWidth?: number;
}) {
  const { c, sm } = useUI();
  const icon = item.kind === "remote" ? "Cloud" : item.kind === "tag" ? "Tag" : "GitBranch";
  const ink = mix(color, c.foreground, 0.68);
  return <View style={{ ...row, gap: 4, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 5, maxWidth,
    backgroundColor: mix(color, c.surface0, 0.16) }}>
    <Icon name={icon} color={ink} size={12} />
    <Label color={ink} bold small style={{ fontSize: Math.max(11, sm - 1) }}>{item.name}</Label>
    {!!more && <Label small color={ink} style={{ flexShrink: 0 }}>+{more}</Label>}
  </View>;
}

type Item = { commit: Commit; graph?: GraphRow; refs: GitRef[] };

export function History() {
  const { c, t, base, sm, colors, locale, divider, compact } = useUI();
  const { state, filter, dirty, range, select, queryKey, workspaceId, search, setSearch, scope,
    comparison, compare, jump, browse, preview, page } = useRepo();
  const [width, setWidth] = useState(500);
  const read = useRpc(historyRpc);
  const list = useRef<NativeList<Item>>(null);
  const searchBox = useRef<NativeInput>(null);
  const start = filter?.hash ?? null;
  const needle = search.trim().toLowerCase();
  const [settled, setSettled] = useState("");
  useEffect(() => {
    if (!needle) { setSettled(""); return; }
    const timer = setTimeout(() => setSettled(needle), 240);
    return () => clearTimeout(timer);
  }, [needle]);
  const lookup = needle && needle === settled ? needle : "";
  const refs = useMemo(() => {
    const groups = new Map<string, GitRef[]>();
    for (const ref of state.refs) {
      const labels = groups.get(ref.hash) ?? [];
      if (ref.kind === "local" && ref.name === state.branch) labels.unshift(ref);
      else labels.push(ref);
      groups.set(ref.hash, labels);
    }
    return groups;
  }, [state.refs, state.branch]);

  const history = useInfiniteQuery({
    queryKey: [...queryKey, "history", start, state.head, state.refsId, lookup],
    initialPageParam: { offset: 0 } as { offset: number; after?: string },
    queryFn: ({ pageParam }) => read({ workspaceId, start, ...pageParam, search: lookup }),
    getNextPageParam: (last) => last.more ? last.next : undefined,
    staleTime: 30_000, retry: false,
  });

  const graph = useMemo(() => {
    const commits = history.data?.pages.flatMap((page) => page.commits) ?? [];
    if (!lookup && (!start || start === state.head)) {
      commits.unshift({
        hash: workingId, parents: state.head ? [state.head] : [], author: "", subject: "", time: 0,
      });
    }
    const { rows, columns } = lookup ? { rows: [], columns: 1 } : buildGraph(commits);
    const items = commits.map((commit, index) => ({
      commit, graph: rows[index], refs: refs.get(commit.hash) ?? [],
    }));
    return { items, columns };
  }, [history.data, state.head, start, refs, lookup]);

  const items = useMemo(() => !needle || lookup ? graph.items : graph.items.filter(({ commit, refs }) =>
    commit.hash !== workingId && [commit.subject, commit.hash, commit.author, ...refs.map((ref) => ref.name)]
      .some((field) => field.toLowerCase().includes(needle)),
  ), [graph.items, needle, lookup]);
  const selectedHash = range?.hash ?? workingId;
  const selectedIndex = items.findIndex((item) => item.commit.hash === selectedHash);
  const stacked = width < 600 || compact;
  const height = Math.ceil((stacked ? Math.max(56, base * 2 + 27) : Math.max(40, base + 25)) / 2) * 2;
  const refWidth = width >= 735 ? Math.min(155, Math.round(width * 0.17)) : 0;
  const graphWidth = needle ? 38 : Math.max(height, 54, 2 * Math.ceil(Math.min(24 + graph.columns * 17, width * 0.26) / 2));
  const authorWidth = width >= 895 ? 134 : width >= 620 ? 36 : 0;
  const dateWidth = Math.max(70, sm * 6);
  const hashWidth = width >= 815 ? Math.round(sm * 5.7) : 0;
  const enabled = !preview && (!compact || page === "history");

  function move(delta: number) {
    if (!items.length) return;
    const index = selectedIndex < 0 ? (delta > 0 ? 0 : items.length - 1) : (selectedIndex + delta + items.length) % items.length;
    const hash = items[index].commit.hash;
    select(hash === workingId ? workingId : { hash }, false);
    list.current?.scrollToIndex({ index, viewPosition: 0.4, animated: false });
  }
  useActionHandler("find", () => searchBox.current?.focus(), { scope, enabled });
  useActionHandler("next", () => move(1), { scope, enabled });
  useActionHandler("previous", () => move(-1), { scope, enabled });
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [jump, needle, start]);

  function render({ item }: { item: Item }) {
    const { commit, graph: path, refs: labels } = item;
    const working = commit.hash === workingId;
    const chosen = commit.hash === selectedHash;
    const color = colors[(path?.color ?? 0) % colors.length];
    const label = labels[0];
    const text = working ? (dirty ? t("uncommitted") : t("clean")) : commit.subject || t("noMessage");
    const date = when(commit.time, locale, t("justNow"));
    const badge = label && <RefBadge item={label} color={label.kind === "tag" ? c.statusWarning : color}
      more={labels.length - 1} maxWidth={refWidth ? refWidth - 10 : Math.min(125, Math.round(width * 0.3))} />;
    return <Click label={working ? text : commit.hash.slice(0, 8) + " " + text} selected={chosen}
      onPress={() => select(working ? workingId : { hash: commit.hash })}
      style={{ ...row, height, paddingRight: 12, backgroundColor: working ? c.surface1 : undefined }}>
      {chosen && <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 3, backgroundColor: color }} />}
      {!!refWidth && <View style={{ width: refWidth, alignItems: "flex-end", paddingLeft: 8 }}>{badge}</View>}
      <View style={{ width: graphWidth, height, overflow: "hidden", justifyContent: "center" }}>
        {needle || !path
          ? <View style={{ alignItems: "center" }}><Icon name="GitCommitHorizontal" color={color} size={18} /></View>
          : <View style={{ position: "absolute", top: (height - graphWidth) / 2, left: 0 }}>
              <Icon size={graphWidth} icon={graphIcon(path, graph.columns, graphWidth, height, colors, c.surface0, chosen)} />
            </View>}
      </View>
      <View style={{ ...fill, justifyContent: "center", gap: 4, paddingRight: 7 }}>
        <View style={{ ...line }}>
          {!refWidth && !stacked && badge}
          {working && <Icon name={dirty ? "Files" : "CircleCheck"} size={15} color={dirty ? c.statusWarning : c.statusSuccess} />}
          {comparison === commit.hash && <Icon name="GitCompare" size={14} color={c.statusWarning} />}
          <Label bold={chosen || working} style={{ fontSize: Math.max(sm, base - 1) }}>{text}</Label>
          {working && !!dirty && <Count value={dirty} color={c.statusWarning} />}
        </View>
        {stacked && !working && <View style={{ ...line }}>
          {!refWidth && badge}
          <Label code muted small>{commit.hash.slice(0, 7)}</Label>
          <Label small muted style={fill}>{commit.author}</Label>
          {width >= 345 && <Label muted small>{date}</Label>}
        </View>}
      </View>
      {!working && !stacked && <>
        {!!authorWidth && <View style={{ ...line, width: authorWidth }}>
          <Avatar name={commit.author} />
          {authorWidth > 40 && <Label small muted>{commit.author}</Label>}
        </View>}
        <Label small muted style={{ width: dateWidth, textAlign: "right" }}>{date}</Label>
        {!!hashWidth && <Label small muted code style={{ width: hashWidth, textAlign: "right" }}>{commit.hash.slice(0, 7)}</Label>}
      </>}
    </Click>;
  }

  return <View style={fill} onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
    <View style={{ ...line, ...divider, paddingHorizontal: 10, minHeight: compact ? 55 : 49 }}>
      {width > 435 && <View style={{ ...line, maxWidth: "42%" }}>
        <Icon name="GitGraph" size={16} color={c.foregroundMuted} />
        <Label bold>{filter?.name ?? t("history")}</Label>
        {filter && <Button small label={t("all")} icon="X" onPress={() => browse(null)} />}
      </View>}
      <View style={{ ...line, ...fill, justifyContent: "flex-end" }}>
        <View style={{ ...row, ...fill, maxWidth: width > 435 ? 280 : undefined }}>
          <Search inputRef={searchBox} value={search} set={setSearch} placeholder={t("search")} onSubmit={() => move(1)} />
        </View>
        {!!needle && <Count value={items.length} />}
        {!needle && <Button small label={t("jump")} icon="Crosshair" disabled={!state.head} onPress={() => browse(null)} />}
      </View>
    </View>
    {filter && width <= 435 && <View style={{ ...line, ...divider, paddingHorizontal: 10, minHeight: 34 }}>
      <Icon name="GitBranch" size={14} color={c.foregroundMuted} />
      <Label bold small style={fill}>{filter.name}</Label>
      <Button small label={t("all")} icon="X" onPress={() => browse(null)} />
    </View>}
    {comparison && <View style={{ ...line, ...divider, paddingHorizontal: 10, backgroundColor: c.surface1, minHeight: 36 }}>
      <Icon name="GitCompare" size={14} color={c.statusWarning} />
      <Label small style={fill}>{range?.base ? range.base.slice(0, 8) + " → " + range.hash.slice(0, 8) : t("compareHint", { hash: comparison.slice(0, 8) })}</Label>
      <Button label={t("stop")} icon="X" small onPress={() => compare(null)} />
    </View>}
    {!stacked && <View style={{ ...row, ...divider, height: 29, paddingRight: 12, backgroundColor: c.surface1 }}>
      {!!refWidth && <Label small muted style={{ width: refWidth, paddingLeft: 12 }}>{t("references")}</Label>}
      <View style={{ width: graphWidth, paddingLeft: 8 }}>
        {!needle && <Label small muted style={{ fontSize: sm - 1 }}>{t("graph")}</Label>}
      </View>
      <Label small muted style={fill}>{t("message")}</Label>
      {authorWidth > 40 && <Label small muted style={{ width: authorWidth }}>{t("author")}</Label>}
      <Label small muted style={{ width: dateWidth, textAlign: "right" }}>{t("date")}</Label>
      {!!hashWidth && <Label small muted style={{ width: hashWidth, textAlign: "right" }}>{t("hash")}</Label>}
    </View>}
    {history.isPending ? <Notice icon="GitGraph" title={t("loading")} /> :
      <FlatList ref={list} style={fill} data={items} keyExtractor={(item) => item.commit.hash}
        getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
        renderItem={render} initialNumToRender={22} windowSize={7}
        ListFooterComponent={<View style={{ padding: 10 }}>
          {history.isError && <Notice icon="CircleAlert" title={t("failed")} detail={errorMessage(history.error, t)} danger
            action={<Button text={t("retry")} label={t("retry")} onPress={() => void history.refetch()} />} />}
          {!history.isError && items.length === 0 && !!lookup &&
            <Notice icon="Search" title={t(history.hasNextPage ? "noMatchesYet" : "noResults")} />}
          {!history.isError && !needle && !history.data?.pages[0]?.commits.length &&
            <Notice icon="GitCommitHorizontal" title={t("noHistory")} detail={t("first")} />}
          {history.hasNextPage && <Button label={t(lookup ? "olderMatches" : "load")} icon="ChevronDown"
            disabled={history.isFetchingNextPage || needle !== lookup}
            text={history.isFetchingNextPage ? t("loading") : t(lookup ? "olderMatches" : "load")}
            onPress={() => void history.fetchNextPage()} />}
        </View>} />}
  </View>;
}
