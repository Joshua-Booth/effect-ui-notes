import { expect } from "storybook/test";

import { ConnectionStatusCases } from "./connection-status.cases.ts";

import { fromCase } from "#.storybook/cases";
import { connectionReported, offlineBrowser } from "#.storybook/offline";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "app/root/ConnectionStatus" });

export const Online = meta.story(fromCase(ConnectionStatusCases.online));
export const Offline = meta.story({
  ...fromCase(ConnectionStatusCases.offline),
  beforeEach: offlineBrowser,
});
export const OfflineOnAPhone = meta.story({
  ...fromCase(ConnectionStatusCases.offline),
  beforeEach: offlineBrowser,
  globals: { viewport: { value: "mobile2", isRotated: false } },
});
export const BackOnline = meta.story(
  fromCase(ConnectionStatusCases.backOnline)
);

Online.test(
  "keeps an empty status in the page, so a change is announced",
  async ({ canvas }) => {
    await expect(canvas.getByRole("status")).toHaveTextContent("");
  }
);

Offline.test(
  "says the connection is gone and what that means",
  async ({ canvas }) => {
    await connectionReported();
    await expect(canvas.getByRole("status")).toHaveTextContent(
      "You're offline. Changes can't be saved until you reconnect."
    );
  }
);

OfflineOnAPhone.test(
  "keeps only the short line on a phone, and the rest for screen readers",
  async ({ canvas }) => {
    await connectionReported();
    const status = canvas.getByRole("status");
    await expect(status).toHaveTextContent(
      "You're offline. Changes can't be saved until you reconnect."
    );
    const detail = canvas.getByText(
      "Changes can't be saved until you reconnect."
    );
    await expect(detail.getBoundingClientRect().width).toBeLessThanOrEqual(1);
  }
);

BackOnline.test("says the connection is back", async ({ canvas }) => {
  await expect(canvas.getByRole("status")).toHaveTextContent(
    "You're back online."
  );
});
