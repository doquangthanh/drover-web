import { describe, expect, it } from "vitest";
import { isDefaultChatName, promptTopic } from "./prompt-topic";

describe("promptTopic", () => {
  it("keeps the first words of a real request", () => {
    expect(promptTopic("hãy sửa lỗi login trên trang admin khi token hết hạn rồi chạy test lại giúp mình"))
      .toBe("sửa lỗi login trên trang admin khi token hết hạn");
    expect(promptTopic("Fix the flaky upload test\nmore details here")).toBe("Fix the flaky upload test");
  });
  it("skips commands, short replies and plain go-aheads", () => {
    for (const t of ["/clear", "!ls", "@src/app.ts", "ok", "tiếp đi", "Continue.", "hi", "   "]) expect(promptTopic(t)).toBeNull();
  });
  it("cuts long words at 58 letters", () => {
    expect(Array.from(promptTopic("x".repeat(80))!).length).toBe(58);
  });
});

describe("isDefaultChatName", () => {
  it("knows the folder name and the fallback", () => {
    expect(isDefaultChatName("eCamOpsService", "/home/me/saas/eCamOpsService")).toBe(true);
    expect(isDefaultChatName("eCamOpsService", "C:\\work\\eCamOpsService\\")).toBe(true);
    expect(isDefaultChatName("chat", "/")).toBe(true);
    expect(isDefaultChatName("Fix login bug", "/home/me/saas/eCamOpsService")).toBe(false);
  });
});
