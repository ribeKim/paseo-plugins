import { describe, expect, test } from "vitest";
import { messages } from "../client/i18n";
import en from "../client/locales/en.json";
import ko from "../client/locales/ko.json";
import zhCN from "../client/locales/zh-CN.json";
import { compactAgo } from "../client/model";

describe("translations", () => {
  test.each([["ko", ko], ["zh-CN", zhCN]] as const)("%s covers every English key", (locale, resource) => {
    expect(messages.resources[locale]).toEqual(resource);
    expect(resource).toEqual(JSON.parse(JSON.stringify(en), (_, value) =>
      typeof value === "string" ? expect.stringMatching(/\S/) : value,
    ));
  });

  test("shows compact Korean times and dates", () => {
    const now = Date.parse("2026-11-16T12:00:00");
    expect(compactAgo(now, now, "ko")).toBe("지금");
    expect(compactAgo(now - 300_000, now, "ko-KR")).toBe("5분 전");
    expect(compactAgo(now - 10_800_000, now, "ko")).toBe("3시간 전");
    expect(compactAgo(now - 172_800_000, now, "ko")).toBe("2일 전");
    expect(compactAgo(Date.parse("2026-11-02T12:00:00"), now, "ko")).toBe("11월 2일");
  });
});
