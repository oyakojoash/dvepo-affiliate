"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import { useAffiliateAuth } from "../context/AffiliateAuthContext";
import { useMessaging } from "../context/MessagingContext";
import {
  createClientMessageId,
  getConversation,
  getConversationMessages,
  getConversations,
  getLatestMessage,
  markConversationRead,
  sendConversationMessage,
} from "../services/messageService";

const MESSAGE_LIMIT = 2000;

function formatTimestamp(value, compact = false) {
  if (!value) return "No messages yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time unavailable";
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return new Intl.DateTimeFormat("en-KE", sameDay
    ? { hour: "numeric", minute: "2-digit" }
    : compact
      ? { day: "numeric", month: "short" }
      : { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(date);
}

function customerLabel(conversation) {
  const id = conversation.customerId;
  return id ? `Customer · ${id.slice(-6)}` : "Customer";
}

function messageError(error) {
  return error?.message || "Messages could not be loaded. Please try again.";
}

export default function MessagesPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [inboxLoading, setInboxLoading] = useState(true);
  const [inboxRefreshing, setInboxRefreshing] = useState(false);
  const [inboxError, setInboxError] = useState("");
  const [inboxCursor, setInboxCursor] = useState(null);
  const [inboxHasMore, setInboxHasMore] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageCursor, setMessageCursor] = useState(null);
  const [messageHasMore, setMessageHasMore] = useState(false);
  const [threadLoading, setThreadLoading] = useState(false);
  const [olderLoading, setOlderLoading] = useState(false);
  const [threadError, setThreadError] = useState("");
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const requestId = useRef(0);
  const sendingRef = useRef(false);
  const pendingMessageRef = useRef(null);
  const bottomRef = useRef(null);
  const { logout } = useAffiliateAuth();
  const { refreshUnreadCount } = useMessaging();

  const handleExpiredSession = useCallback((error) => {
    if (error?.status === 401) void logout().catch(() => {});
  }, [logout]);

  const loadInbox = useCallback(async ({ before, append = false } = {}) => {
    if (append) setInboxRefreshing(true);
    else if (before) setInboxRefreshing(true);
    else setInboxLoading(true);
    setInboxError("");
    try {
      const result = await getConversations({ before });
      const rows = Array.isArray(result?.conversations) ? result.conversations : [];
      setConversations((current) => {
        if (!append && !before) return rows;
        const byId = new Map(current.map((conversation) => [conversation.id, conversation]));
        for (const conversation of rows) byId.set(conversation.id, conversation);
        return [...byId.values()];
      });
      setInboxCursor(result?.nextCursor ?? null);
      setInboxHasMore(Boolean(result?.hasMore));
      await refreshUnreadCount().catch(() => {});
    } catch (error) {
      handleExpiredSession(error);
      setInboxError(messageError(error));
    } finally {
      setInboxLoading(false);
      setInboxRefreshing(false);
    }
  }, [handleExpiredSession, refreshUnreadCount]);

  useEffect(() => {
    const timer = window.setTimeout(() => loadInbox(), 0);
    return () => window.clearTimeout(timer);
  }, [loadInbox]);

  const filteredConversations = useMemo(() => conversations.filter((conversation) => {
    const lastMessage = getLatestMessage(conversation)?.text ?? "";
    const matchesQuery = `${customerLabel(conversation)} ${conversation.customerId ?? ""} ${lastMessage}`
      .toLowerCase().includes(query.trim().toLowerCase());
    return matchesQuery && (filter === "all" || (conversation.affiliateUnreadCount ?? 0) > 0);
  }), [conversations, filter, query]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [selectedId, threadLoading]);

  const openConversation = useCallback(async (conversation) => {
    const currentRequest = ++requestId.current;
    setSelectedId(conversation.id);
    setSelectedConversation(conversation);
    setMessages([]);
    setMessageCursor(null);
    setMessageHasMore(false);
    setMobileChatOpen(true);
    setThreadError("");
    setDraft("");
    setThreadLoading(true);
    try {
      const [detail, history] = await Promise.all([
        getConversation(conversation.id),
        getConversationMessages(conversation.id),
      ]);
      if (currentRequest !== requestId.current) return;
      const actualConversation = detail?.conversation ?? conversation;
      setSelectedConversation(actualConversation);
      setMessages(Array.isArray(history?.messages) ? history.messages : []);
      setMessageCursor(history?.nextCursor ?? null);
      setMessageHasMore(Boolean(history?.hasMore));
      try {
        await markConversationRead(conversation.id);
        if (currentRequest === requestId.current) {
          setConversations((current) => current.map((item) => item.id === conversation.id
            ? { ...item, affiliateUnreadCount: 0 }
            : item));
          await refreshUnreadCount().catch(() => {});
        }
      } catch (error) {
        handleExpiredSession(error);
        if (currentRequest === requestId.current) setThreadError(`Conversation loaded, but read status could not be updated: ${messageError(error)}`);
      }
    } catch (error) {
      handleExpiredSession(error);
      if (currentRequest === requestId.current) setThreadError(messageError(error));
    } finally {
      if (currentRequest === requestId.current) setThreadLoading(false);
    }
  }, [handleExpiredSession, refreshUnreadCount]);

  async function loadOlderMessages() {
    if (!selectedId || !messageCursor || olderLoading) return;
    setOlderLoading(true);
    setThreadError("");
    try {
      const result = await getConversationMessages(selectedId, { before: messageCursor });
      const older = Array.isArray(result?.messages) ? result.messages : [];
      setMessages((current) => {
        const known = new Set(current.map((message) => message.id));
        return [...older.filter((message) => !known.has(message.id)), ...current];
      });
      setMessageCursor(result?.nextCursor ?? null);
      setMessageHasMore(Boolean(result?.hasMore));
    } catch (error) {
      handleExpiredSession(error);
      setThreadError(messageError(error));
    } finally {
      setOlderLoading(false);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || text.length > MESSAGE_LIMIT || !selectedId || sendingRef.current) return;

    sendingRef.current = true;
    setSending(true);
    setThreadError("");
    const clientMessageId = pendingMessageRef.current?.text === text
      ? pendingMessageRef.current.id
      : createClientMessageId();
    pendingMessageRef.current = { text, id: clientMessageId };
    try {
      const result = await sendConversationMessage(selectedId, {
        text,
        clientMessageId,
      });
      const sentMessage = result?.message;
      if (!sentMessage?.id) throw new Error("The server did not return the sent message. Refresh the conversation before retrying.");
      setMessages((current) => current.some((message) => message.id === sentMessage.id)
        ? current
        : [...current, sentMessage].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
      window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }), 0);
      setConversations((current) => current.map((conversation) => conversation.id === selectedId
        ? { ...conversation, lastMessage: sentMessage.text, lastMessageAt: sentMessage.createdAt, updatedAt: sentMessage.createdAt }
        : conversation));
      setDraft("");
      pendingMessageRef.current = null;
      await loadInbox();
    } catch (error) {
      handleExpiredSession(error);
      setThreadError(messageError(error));
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  const selectedName = selectedConversation ? customerLabel(selectedConversation) : "Customer";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <div className="min-h-screen lg:pl-64">
        <Header title="Messages" onMenuClick={() => setMobileOpen(true)} />
        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
          <section className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-cyan-700">Affiliate inbox</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Messages</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Read and reply to messages from Customers who have contacted you.</p>
            </div>
            <button type="button" onClick={() => loadInbox()} disabled={inboxRefreshing || inboxLoading} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-wait disabled:opacity-60">{inboxRefreshing || inboxLoading ? "Refreshing…" : "Refresh inbox"}</button>
          </section>

          <section aria-label="Messages inbox" className="grid min-h-[620px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[340px_minmax(0,1fr)]">
            <aside className={`${mobileChatOpen ? "hidden lg:flex" : "flex"} min-h-0 flex-col border-b border-slate-200 lg:border-b-0 lg:border-r`} aria-label="Conversation list">
              <div className="border-b border-slate-100 p-4">
                <label htmlFor="conversation-search" className="mb-1.5 block text-xs font-semibold text-slate-600">Search conversations</label>
                <input id="conversation-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Customer or message" className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" />
                <div className="mt-3 flex gap-2" aria-label="Conversation filters">
                  {[{ id: "all", label: "All" }, { id: "unread", label: "Unread" }].map((option) => <button key={option.id} type="button" aria-pressed={filter === option.id} onClick={() => setFilter(option.id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${filter === option.id ? "bg-cyan-100 text-cyan-800" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{option.label}{option.id === "unread" ? ` (${conversations.filter((item) => (item.affiliateUnreadCount ?? 0) > 0).length})` : ""}</button>)}
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {inboxLoading ? <p className="p-6 text-center text-sm text-slate-500" role="status">Loading conversations…</p> : null}
                {inboxError && <div className="m-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800" role="alert"><p>{inboxError}</p><button type="button" onClick={() => loadInbox()} className="mt-2 font-semibold underline">Try again</button></div>}
                {!inboxLoading && filteredConversations.map((conversation) => {
                  const lastMessage = getLatestMessage(conversation);
                  const name = customerLabel(conversation);
                  const initials = "C";
                  const active = conversation.id === selectedId;
                  const unread = conversation.affiliateUnreadCount ?? 0;
                  return <button key={conversation.id} type="button" onClick={() => openConversation(conversation)} aria-pressed={active} className={`flex w-full items-start gap-3 border-b border-slate-100 p-4 text-left transition hover:bg-cyan-50/60 ${active ? "bg-cyan-50" : "bg-white"}`}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-sm font-bold text-cyan-800" aria-hidden="true">{initials}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold text-slate-900">{name}</span><span className="shrink-0 text-[11px] text-slate-400">{formatTimestamp(lastMessage?.createdAt, true)}</span></span>
                      <span className="mt-1 block truncate text-xs text-slate-500">{lastMessage?.text ?? "No messages yet"}</span>
                    </span>
                    {unread > 0 && <span className="mt-5 flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-600 px-1.5 text-[10px] font-bold text-white" aria-label={`${unread} unread`}>{unread}</span>}
                  </button>;
                })}
                {!inboxLoading && !inboxError && filteredConversations.length === 0 && <div className="p-8 text-center"><p className="text-sm font-semibold text-slate-700">{conversations.length === 0 ? "No conversations yet" : "No conversations found"}</p><p className="mt-1 text-xs leading-5 text-slate-500">{conversations.length === 0 ? "Customer conversations will appear here when they contact you." : "Try another Customer ID or switch the filter."}</p></div>}
                {inboxHasMore && <div className="p-4 text-center"><button type="button" onClick={() => loadInbox({ before: inboxCursor, append: true })} disabled={inboxRefreshing} className="text-xs font-semibold text-cyan-700 hover:text-cyan-900 disabled:opacity-60">{inboxRefreshing ? "Loading…" : "Load older conversations"}</button></div>}
              </div>
            </aside>

            <section className={`${mobileChatOpen ? "flex" : "hidden lg:flex"} min-h-[620px] min-w-0 flex-col`} aria-label="Selected conversation">
              {selectedId ? <>
                <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 sm:px-6">
                  <button type="button" onClick={() => setMobileChatOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 lg:hidden" aria-label="Back to inbox">Back</button>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-100 text-sm font-bold text-cyan-800" aria-hidden="true">C</span>
                  <div className="min-w-0"><h3 className="truncate text-sm font-bold text-slate-900">{selectedName}</h3><p className="text-xs text-slate-500">Customer conversation</p></div>
                  <button type="button" onClick={() => { const conversation = conversations.find((item) => item.id === selectedId); if (conversation) openConversation(conversation); }} disabled={threadLoading} className="ml-auto rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">Refresh</button>
                </header>
                {threadError && <div className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800 sm:px-6" role="alert"><p>{threadError}</p><button type="button" onClick={() => { const conversation = conversations.find((item) => item.id === selectedId); if (conversation) openConversation(conversation); }} className="mt-1 font-semibold underline">Retry conversation</button></div>}
                <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/70 p-4 sm:p-6" aria-live="polite" aria-label="Message history">
                  {messageHasMore && <div className="text-center"><button type="button" onClick={loadOlderMessages} disabled={olderLoading || threadLoading} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">{olderLoading ? "Loading older messages…" : "Load older messages"}</button></div>}
                  {threadLoading ? <p className="py-8 text-center text-sm text-slate-500" role="status">Loading conversation…</p> : messages.map((message) => {
                    const outgoing = message.senderType === "affiliate";
                    return <div key={message.id} className={`flex ${outgoing ? "justify-end" : "justify-start"}`}>
                      <article className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[75%] ${outgoing ? "rounded-br-md bg-cyan-600 text-white" : "rounded-bl-md border border-slate-200 bg-white text-slate-800"}`}>
                        <p className={`mb-1 text-[10px] font-semibold ${outgoing ? "text-cyan-100" : "text-cyan-700"}`}>{outgoing ? "You" : "Customer"}</p>
                        <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.text}</p>
                        <time dateTime={message.createdAt} className={`mt-1.5 block text-right text-[10px] ${outgoing ? "text-cyan-100" : "text-slate-400"}`}>{formatTimestamp(message.createdAt)}</time>
                      </article>
                    </div>;
                  })}
                  {!threadLoading && messages.length === 0 && !threadError && <p className="py-8 text-center text-sm text-slate-500">There are no messages in this conversation yet.</p>}
                  <div ref={bottomRef} />
                </div>
                <form onSubmit={sendMessage} className="border-t border-slate-200 bg-white p-4 sm:p-5">
                  <label htmlFor="message-draft" className="sr-only">Write a reply to the Customer</label>
                  <div className="flex items-end gap-2">
                    <textarea id="message-draft" rows="2" maxLength={MESSAGE_LIMIT} value={draft} onChange={(event) => { if (pendingMessageRef.current?.text !== event.target.value.trim()) pendingMessageRef.current = null; setDraft(event.target.value); }} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Write a reply…" className="min-h-11 min-w-0 flex-1 resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" />
                    <button type="submit" disabled={!draft.trim() || draft.trim().length > MESSAGE_LIMIT || sending || threadLoading} className="rounded-lg bg-cyan-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500">{sending ? "Sending…" : "Send"}</button>
                  </div>
                  <p className="mt-2 flex justify-between gap-3 text-[11px] text-slate-400"><span>Enter to send · Shift+Enter for a new line.</span><span>{draft.length}/{MESSAGE_LIMIT}</span></p>
                </form>
              </> : <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cyan-50 text-cyan-700" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-7 w-7"><path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h6m-8 8 2.5-3H18a3 3 0 0 0 3-3V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v14Z" /></svg></span>
                <h3 className="mt-4 text-base font-bold text-slate-800">Choose a conversation</h3>
                <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">Select a Customer from your inbox to view the message history.</p>
              </div>}
            </section>
          </section>
        </main>
      </div>
    </div>
  );
}
