import { scoped } from "@/lib/account-scope";
import Campaign from "@/models/Campaign";
import Contact from "@/models/Contact";
import Message from "@/models/Message";

// unsubscribe/route.js credits the newest of the 5 campaigns that had already started, and that was actually sent.
export const UNSUBSCRIBE_CREDIT_WINDOW = 5;
// Footer confirmations are "link", one-click mail-app buttons are "mail-app", provider events are "provider".
// A missing via is an older record of the same credit. Imports and hand edits do not increment campaign stats.
const COUNTED_VIAS = new Set(["link", "mail-app", "provider"]);

export function countsAsSendUnsubscribe(via) {
	return via == null || via === "" || COUNTED_VIAS.has(via);
}

export function unsubscribeVia(contact) {
	const at = contact?.unsubscribedAt ? new Date(contact.unsubscribedAt).getTime() : NaN;
	const changes = (contact?.statusChanges ?? []).filter((item) => item?.to === "unsubscribed" && item.at);
	if (!Number.isFinite(at) || changes.length === 0) return null;
	changes.sort((a, b) => Math.abs(new Date(a.at).getTime() - at) - Math.abs(new Date(b.at).getTime() - at));
	return changes[0].via ?? null;
}

// campaigns: { id, startedAt }, newest or any order. messages: { campaignId, sentAt } already sent to this contact.
// The campaign MailCheap would have incremented, or null when none of the window was sent before they left.
export function creditedCampaignId({ campaigns, messages, unsubscribedAt }) {
	const at = new Date(unsubscribedAt).getTime();
	if (!Number.isFinite(at)) return null;
	const window = [...campaigns]
		.filter((campaign) => campaign?.startedAt && new Date(campaign.startedAt).getTime() <= at)
		.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
		.slice(0, UNSUBSCRIBE_CREDIT_WINDOW);
	for (const campaign of window) {
		const sent = messages.some(
			(message) => message.campaignId === campaign.id && message.sentAt && new Date(message.sentAt).getTime() <= at
		);
		if (sent) return campaign.id;
	}
	return null;
}

// Contacts whose unsubscribe is counted on this campaign. One address can only credit its latest sent issue.
export async function findCampaignUnsubscribers(account, campaign) {
	if (!campaign?.startedAt || !campaign.newsletterId) return [];
	const contacts = await Contact.find(
		scoped(account, { newsletterId: campaign.newsletterId, unsubscribedAt: { $gte: campaign.startedAt } })
	)
		.select({ unsubscribedAt: 1, statusChanges: 1 })
		.lean();
	const eligible = contacts.filter((contact) => countsAsSendUnsubscribe(unsubscribeVia(contact)));
	if (!eligible.length) return [];
	const latestAt = eligible.reduce(
		(max, contact) => (contact.unsubscribedAt > max ? contact.unsubscribedAt : max),
		campaign.startedAt
	);
	const campaigns = await Campaign.find(
		scoped(account, { newsletterId: campaign.newsletterId, startedAt: { $ne: null, $lte: latestAt } })
	)
		.sort({ startedAt: -1 })
		.select({ startedAt: 1 })
		.lean();
	const messages = await Message.find(
		scoped(account, {
			kind: "campaign",
			contactId: { $in: eligible.map((contact) => contact._id) },
			campaignId: { $in: campaigns.map((item) => item._id) },
			sentAt: { $ne: null },
		})
	)
		.select({ contactId: 1, campaignId: 1, sentAt: 1 })
		.lean();
	const sentByContact = new Map();
	for (const message of messages) {
		const key = String(message.contactId);
		const list = sentByContact.get(key) ?? [];
		list.push({ campaignId: String(message.campaignId), sentAt: message.sentAt });
		sentByContact.set(key, list);
	}
	const target = String(campaign._id);
	const listed = campaigns.map((item) => ({ id: String(item._id), startedAt: item.startedAt }));
	return eligible.filter(
		(contact) =>
			creditedCampaignId({
				campaigns: listed,
				messages: sentByContact.get(String(contact._id)) ?? [],
				unsubscribedAt: contact.unsubscribedAt,
			}) === target
	);
}
