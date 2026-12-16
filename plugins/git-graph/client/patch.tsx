import { useRpc } from "@getpaseo/plugin/client";
import { FlatList, Icon, ScrollView } from "@getpaseo/plugin/client/ui";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Text, View, type TextStyle } from "react-native";
import { diffLines, splitLines, type DiffLine, type DiffPair } from "../shared/diff";
import { patchRpc } from "../shared/git";
import { useRepo, type Preview } from "./repository";
import { Button, Label, Notice, errorMessage, fill, line, mix, mono, row, useUI } from "./ui";

export function Patch({ preview }: { preview: Preview }) {
  const { source, file } = preview;
  const { c, t, code, sm, compact, divider } = useUI();
  const { state, queryKey, workspaceId, setPreview, pending, request, refresh } = useRepo();
  const [wrap, setWrap] = useState(true);
  const [sideBySide, setSideBySide] = useState<boolean | null>(null);
  const [width, setWidth] = useState(0);
  const split = width >= 580 && (sideBySide ?? width >= 760);
  const read = useRpc(patchRpc);
  const stale = source.kind !== "history" && source.revision !== state.revision;
  const result = useQuery({
    queryKey: [...queryKey, "patch", source, file.path],
    queryFn: () => read({ workspaceId, source, path: file.path }), retry: false, staleTime: Infinity,
    enabled: !stale,
  });
  const { rows, added, removed } = useMemo(() => diffLines(result.data?.text ?? ""), [result.data?.text]);
  const pairs = useMemo(() => split ? splitLines(rows) : [], [rows, split]);
  const longest = useMemo(() => rows.reduce((n, item) => Math.max(n, item.text.length), 0), [rows]);
  const toggle = source.kind === "staged" ? "unstage" : "stage";
  const title = source.kind === "history" ? source.range.hash.slice(0, 8) : t(source.kind);
  const blocked = pending || stale || !!state.operation || !!state.conflicts.length || result.isError || result.isPending;
  const size = Math.max(11, code);
  const lineHeight = Math.ceil(size * 1.7);
  const numberStyle: TextStyle = {
    fontFamily: mono, fontSize: Math.min(sm, size), lineHeight, width: compact ? 33 : 42, paddingRight: 6,
    textAlign: "right", color: c.foregroundMuted, fontVariant: ["tabular-nums"],
  };
  const wide = Math.max(width, Math.min(16384, (longest * size * 0.7 + 164) * (split ? 2 : 1)));
  const label = t(toggle === "stage" ? "stageHunk" : "unstageHunk");

  function header(item: DiffLine) {
    const patchId = result.data?.patchId;
    const index = item.hunkIndex;
    return <View style={{ ...line, backgroundColor: c.surface2, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Label small muted code selectable lines={0} style={fill}>{item.text}</Label>
      {patchId && index !== undefined &&
        <Button small label={label + " " + (index + 1)} text={label} icon={toggle === "stage" ? "Plus" : "Minus"}
          color={c.foreground} disabled={blocked} onPress={() => request({ kind: toggle, path: file.path, hunk: { patchId, index } })} />}
    </View>;
  }

  function cell(item?: DiffLine, side?: "left" | "right") {
    const extra = item?.kind === "add";
    const minus = item?.kind === "remove";
    const ink = extra ? c.statusSuccess : minus ? c.statusDanger : c.foregroundMuted;
    const backgroundColor = !item ? c.surface1 : extra || minus ? mix(ink, c.surface0, 0.14) : c.surface0;
    return <View style={{ ...row, alignItems: "flex-start", backgroundColor, minHeight: lineHeight, paddingRight: 9,
      flex: side ? 1 : undefined, borderLeftWidth: side === "right" ? 1 : 0, borderColor: c.border }}>
      {side !== "right" && <Text style={numberStyle}>{item?.before ?? ""}</Text>}
      {side !== "left" && <Text style={numberStyle}>{item?.after ?? ""}</Text>}
      <Text style={{ ...numberStyle, color: ink, width: 20 }}>{extra ? "+" : minus ? "−" : " "}</Text>
      <Text selectable style={{ ...fill, color: c.foreground, fontSize: size, fontFamily: mono, lineHeight }}>{item?.text || " "}</Text>
    </View>;
  }

  function renderPair({ item }: { item: DiffPair }) {
    return item.header ? header(item.header) : <View style={{ flexDirection: "row" }}>
      {cell(item.left, "left")}{cell(item.right, "right")}
    </View>;
  }
  function renderLine({ item }: { item: DiffLine }) {
    return item.kind === "hunk" || item.kind === "note" ? header(item) : cell(item);
  }
  const listStyle = { ...fill, width: wrap ? undefined : wide };
  const list = split
    ? <FlatList key="pair" style={listStyle} data={pairs} renderItem={renderPair}
        keyExtractor={(_, index) => String(index)} initialNumToRender={40} windowSize={5} />
    : <FlatList key="line" style={listStyle} data={rows} renderItem={renderLine}
        keyExtractor={(_, index) => String(index)} initialNumToRender={40} windowSize={5} />;
  return <View style={fill} onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
    <View style={{ ...line, ...divider, paddingHorizontal: 8, minHeight: 49 }}>
      <Button label={t("back")} icon="ArrowLeft" onPress={() => setPreview(null)} />
      <View style={fill}>
        <Label bold>{file.path.split("/").pop()}</Label>
        <Label small muted>{title}</Label>
      </View>
      {width >= 580 && !result.data?.binary && <Button label={t("split")} icon="Columns2" text={t("split")}
        active={split} small onPress={() => setSideBySide(!split)} />}
      <Button label={t("wrap")} icon="WrapText" active={wrap} onPress={() => setWrap(!wrap)} />
      {(source.kind === "staged" || source.kind === "unstaged") &&
        <Button small label={t(toggle)} text={t(toggle)} icon={toggle === "stage" ? "Plus" : "Minus"}
          disabled={blocked} primary onPress={() => request({ kind: toggle, path: file.path })} />}
    </View>
    <View style={{ ...line, ...divider, paddingHorizontal: 12, minHeight: 36, paddingVertical: 6, backgroundColor: c.surface1 }}>
      <Icon name="FileDiff" size={14} color={c.foregroundMuted} />
      <Label code small muted selectable lines={0} style={fill}>{file.previous ? file.previous + " → " + file.path : file.path}</Label>
      {!result.data?.binary && <>
        <Label code small color={c.statusSuccess}>+{added}</Label>
        <Label code small color={c.statusDanger}>−{removed}</Label>
      </>}
    </View>
    {split && !!rows.length && !result.data?.binary && <View style={{ ...row, ...divider }}>
      <Label small muted style={{ ...fill, padding: 8 }}>{t("before")}</Label>
      <Label small muted style={{ ...fill, padding: 8, borderLeftWidth: 1, borderColor: c.border }}>{t("after")}</Label>
    </View>}
    {result.data?.truncated && <Label small lines={0} color={c.statusWarning} style={{ padding: 10 }}>{t("truncated")}</Label>}
    {stale || result.isError ? <Notice icon="CircleAlert" title={stale ? t("stale") : t("failed")} danger
        detail={stale ? undefined : errorMessage(result.error, t)}
        action={<Button label={t("refresh")} text={t("refresh")} onPress={() => { setPreview(null); refresh(); }} />} />
      : result.isPending ? <Notice icon="FileDiff" title={t("loading")} />
      : result.data.binary ? <Notice icon="File" title={t("binary")} />
      : !rows.length ? <Notice icon="File" title={t("noPatch")} />
      : wrap ? list : <ScrollView horizontal style={fill} contentContainerStyle={{ width: wide }}>{list}</ScrollView>}
  </View>;
}
