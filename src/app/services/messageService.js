import { apiRequest } from "../../lib/api";

const MESSAGING_HEADERS = { "X-Messaging-Account-Type": "affiliate" };

function withAccountType(options = {}) {
  return {
    ...options,
    headers: { ...MESSAGING_HEADERS, ...options.headers },
  };
}

export async function getConversations({ before, limit = 30 } = {}) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (before) query.set("before", before);
  return apiRequest(`/api/messages/conversations?${query}`, withAccountType());
}

export async function getConversation(conversationId) {
  return apiRequest(`/api/messages/conversations/${encodeURIComponent(conversationId)}`, withAccountType());
}

export async function getConversationMessages(conversationId, { before, limit = 30 } = {}) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (before) query.set("before", before);
  return apiRequest(`/api/messages/conversations/${encodeURIComponent(conversationId)}/messages?${query}`, withAccountType());
}

export async function sendConversationMessage(conversationId, { text, clientMessageId }) {
  return apiRequest(`/api/messages/conversations/${encodeURIComponent(conversationId)}/messages`, withAccountType({
    method: "POST",
    body: { text, clientMessageId },
  }));
}

export async function markConversationRead(conversationId) {
  return apiRequest(`/api/messages/conversations/${encodeURIComponent(conversationId)}/read`, withAccountType({ method: "PATCH" }));
}

export async function getAffiliateUnreadCount() {
  return apiRequest("/api/messages/unread-count", withAccountType());
}

export function getLatestMessage(conversation) {
  return conversation.lastMessage ? { text: conversation.lastMessage, createdAt: conversation.lastMessageAt } : null;
}

export function createClientMessageId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 14)}`;
}
