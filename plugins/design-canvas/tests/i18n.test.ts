import { describe, expect, test } from "vitest";
import en from "../client/locales/en.json";
import ko from "../client/locales/ko.json";
import zhCN from "../client/locales/zh-CN.json";

const placeholders = (text: string) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

describe("translations", () => {
  test.each([["ko", ko], ["zh-CN", zhCN]] as const)("%s covers every English key and placeholder", (_, resource) => {
    const english = en as Record<string, string>;
    const translated = resource as Record<string, string>;
    expect(Object.keys(translated).sort()).toEqual(Object.keys(english).sort());
    for (const [key, text] of Object.entries(english)) expect(placeholders(translated[key]!), key).toEqual(placeholders(text));
  });
});
