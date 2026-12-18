import { expect, it } from "vitest";
import { moveTab, orderedTabs, useTabOrder } from "./tab-order";

it("reorders mixed tabs per space and appends new tabs in creation order", () => {
  const ids = ["shell", "chat", "browser"];
  moveTab("one", ids, "browser", 0);
  const tabs = ["shell", "browser", "agent", "new"].map(id => ({ id }));
  expect(orderedTabs(tabs, useTabOrder.getState().one).map(t => t.id)).toEqual(["browser", "shell", "agent", "new"]);
  expect(orderedTabs(tabs, useTabOrder.getState().two)).toEqual(tabs);
  expect(ids).toEqual(["shell", "chat", "browser"]);
});

it("ignores out-of-bounds moves and stale drag sources", () => {
  moveTab("other", ["a", "b"], "b", 2);
  moveTab("other", ["a", "b"], "closed", 0);
  expect(useTabOrder.getState().other).toBeUndefined();
});
