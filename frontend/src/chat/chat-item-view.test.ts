import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ChatItemView } from "./chat-item-view";
import type { ChatItem } from "./chat-types";

vi.mock("./chat-actions", () => ({ chatActions: {} }));

it("renders Markdown for a user message with an attached image", () => {
  const item: ChatItem = {
    id: "message",
    kind: "user",
    text: "## Ghi chú\n\n- **Quan trọng**\n\n```sh\nnpm test\n```",
    images: [{ media_type: "image/png", data: "abc" }],
  };
  const html = renderToStaticMarkup(createElement(ChatItemView, { chatId: "chat", item }));

  expect(html).toContain('class="md-h md-h2"><span>Ghi chú</span>');
  expect(html).toContain("<li><strong>Quan trọng</strong></li>");
  expect(html).toContain("<pre>npm test</pre>");
  expect(html).toContain('src="data:image/png;base64,abc"');
});
