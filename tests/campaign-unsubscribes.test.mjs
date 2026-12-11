import assert from "node:assert/strict";
import test from "node:test";
import { countsAsSendUnsubscribe, creditedCampaignId, unsubscribeVia } from "../lib/campaign-unsubscribes.js";

const sentAt = "2026-11-01T00:00:00Z";
const leftAt = "2026-11-01T03:00:00Z";
const newerAt = "2026-11-02T00:00:00Z";

test("an unsubscribe credits the newest started campaign that was actually sent", () => {
	assert.equal(countsAsSendUnsubscribe("link"), true);
	assert.equal(countsAsSendUnsubscribe("mail-app"), true);
	assert.equal(countsAsSendUnsubscribe(null), true);
	assert.equal(countsAsSendUnsubscribe("dashboard"), false);
	assert.equal(countsAsSendUnsubscribe("import"), false);
	assert.equal(
		unsubscribeVia({
			unsubscribedAt: leftAt,
			statusChanges: [{ to: "unsubscribed", at: leftAt, via: "dashboard" }],
		}),
		"dashboard"
	);
	const campaigns = [
		{ id: "older", startedAt: "2026-10-01T00:00:00Z" },
		{ id: "this", startedAt: sentAt },
		{ id: "newer", startedAt: newerAt },
	];
	assert.equal(
		creditedCampaignId({
			campaigns,
			messages: [{ campaignId: "this", sentAt }],
			unsubscribedAt: leftAt,
		}),
		"this"
	);
	assert.equal(
		creditedCampaignId({
			campaigns,
			messages: [
				{ campaignId: "this", sentAt },
				{ campaignId: "newer", sentAt: newerAt },
			],
			unsubscribedAt: "2026-11-02T03:00:00Z",
		}),
		"newer"
	);
	assert.equal(
		creditedCampaignId({
			campaigns,
			messages: [{ campaignId: "this", sentAt: "2026-11-02T04:00:00Z" }],
			unsubscribedAt: leftAt,
		}),
		null
	);
	const crowded = Array.from({ length: 5 }, (_, index) => ({ id: `later-${index}`, startedAt: `2026-12-0${index + 1}T00:00:00Z` }));
	assert.equal(
		creditedCampaignId({
			campaigns: [...crowded, { id: "this", startedAt: sentAt }],
			messages: [{ campaignId: "this", sentAt }],
			unsubscribedAt: "2026-12-06T00:00:00Z",
		}),
		null
	);
});
