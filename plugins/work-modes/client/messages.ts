import { defineTranslations } from "@getpaseo/plugin/client";
import { labels } from "../shared/modes";

export const messages = defineTranslations({
  resources: {
    en: {
      title: "Work modes",
      configure: "Mode settings…",
      picker: "Attach one mode for this request",
      search: "Find a mode",
      agent: "Agent",
      ...labels.en,
      conflict: "Choose one mode",
      hints: {
        agent: "Use normal behavior and leave Codex Plan.",
        plan: "Next request · Review a plan before coding.",
        native: "Codex · Stay in Plan until you exit or approve.",
        debug: "Next request · Reproduce, fix and verify.",
        multitask: "Next request · Ask for parallel subagents.",
        ask: "Next request · Ask for an answer without edits.",
      },
      loading: "Loading work modes…",
      unavailable: "Work modes unavailable",
      retry: "Reload",
      reset: "Reset settings",
      native: "Use built-in Codex Plan",
      nativeHint:
        "Applies when selecting Plan in the composer. Turn off to request a plan for one message instead.",
      workers: "Concurrent subagents",
      workersHint:
        "Multitask requests up to this many when available. Parallel work may use more tokens.",
      notes: "Extra instructions",
      noteHint:
        "Saved on this host. Sent with the next request when you select the mode. Leave blank for the built-in instructions.",
      placeholder: "Optional instructions",
      saved: "Changes saved",
      unsaved: "Unsaved changes",
      save: "Save",
      discard: "Discard and reload",
      limit:
        "These modes give instructions to the agent. Ask does not enforce a read-only sandbox. Your permissions stay the same.",
    },
    ko: {
      title: "작업 모드",
      configure: "모드 설정…",
      picker: "이번 요청에 적용할 모드 하나 선택",
      search: "모드 검색",
      agent: "일반",
      ...labels.ko,
      conflict: "모드 하나 선택",
      hints: {
        agent: "작업 지침을 빼고 Codex 계획 모드를 종료합니다.",
        plan: "이번 요청 · 구현 전에 계획을 검토합니다.",
        native: "Codex · 승인하거나 종료할 때까지 유지합니다.",
        debug: "이번 요청 · 오류를 재현하고 수정한 뒤 검증합니다.",
        multitask: "이번 요청 · 하위 에이전트에 병렬 작업을 요청합니다.",
        ask: "이번 요청 · 파일 수정 없이 답변을 요청합니다.",
      },
      loading: "작업 모드 불러오는 중…",
      unavailable: "작업 모드를 불러올 수 없습니다",
      retry: "다시 불러오기",
      reset: "설정 초기화",
      native: "Codex 내장 계획 모드 사용",
      nativeHint:
        "입력창에서 계획을 선택할 때 적용합니다. 끄면 다음 메시지 한 건에만 계획을 요청합니다.",
      workers: "동시 하위 에이전트 수",
      workersHint:
        "멀티태스크에서 동시에 작업하도록 요청할 하위 에이전트의 최대 수입니다. 토큰 사용량이 늘 수 있습니다.",
      notes: "모드별 추가 지침",
      noteHint:
        "이 호스트에 저장하며 모드를 선택한 다음 요청에 함께 보냅니다. 비워 두면 기본 지침을 사용합니다.",
      placeholder: "추가 지침 입력 (선택)",
      saved: "변경 사항을 저장했습니다",
      unsaved: "저장하지 않은 변경 사항이 있습니다",
      save: "저장",
      discard: "변경 취소 후 다시 불러오기",
      limit:
        "작업 모드는 에이전트에 지침을 전달합니다. 질문 모드에서도 파일 쓰기 권한은 그대로 유지됩니다.",
    },
  },
});
