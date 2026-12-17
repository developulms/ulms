import { useCallback, useEffect, useState, type FormEvent } from "react";

type Request = <T>(path: string, init?: RequestInit) => Promise<T>;
type Conversation = {
  id: string;
  title: string;
  status: "active" | "archived";
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};
type Message = {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "tool";
  content: string;
  status: "received" | "processing" | "completed" | "failed" | "cancelled";
  createdAt: string;
};

function isConversation(value: unknown): value is Conversation {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.title === "string" &&
    (item.status === "active" || item.status === "archived") &&
    Number.isInteger(item.messageCount) && typeof item.createdAt === "string" &&
    typeof item.updatedAt === "string";
}
function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.conversationId === "string" &&
    ["user", "assistant", "tool"].includes(String(item.role)) &&
    typeof item.content === "string" &&
    ["received", "processing", "completed", "failed", "cancelled"].includes(String(item.status)) &&
    typeof item.createdAt === "string";
}
function isConversationList(value: unknown): value is Conversation[] {
  return Array.isArray(value) && value.every(isConversation);
}
function isMessageList(value: unknown): value is Message[] {
  return Array.isArray(value) && value.every(isMessage);
}

export default function ChatAgentWorkspace({ request }: { request: Request }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadConversations = useCallback(async (preferredId?: string | null) => {
    const result: unknown = await request<unknown>("/agent/conversations?limit=50");
    if (!isConversationList(result)) throw new Error("The conversation response failed integrity validation.");
    setConversations(result);
    const nextId = preferredId && result.some(item => item.id === preferredId)
      ? preferredId
      : activeId && result.some(item => item.id === activeId) ? activeId : result[0]?.id ?? null;
    setActiveId(nextId);
    return nextId;
  }, [request, activeId]);

  const loadMessages = useCallback(async (conversationId: string): Promise<Message[]> => {
    const result: unknown = await request<unknown>("/agent/conversations/" + encodeURIComponent(conversationId) + "/messages?limit=100");
    if (!isMessageList(result)) throw new Error("The message response failed integrity validation.");
    return result;
  }, [request]);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    void request<unknown>("/agent/conversations?limit=50").then(result => {
      if (!current) return;
      if (!isConversationList(result)) throw new Error("The conversation response failed integrity validation.");
      setConversations(result);
      const first = result[0]?.id ?? null;
      setActiveId(first);
      // The active-conversation effect owns message loading. Keeping one
      // request path avoids duplicate fetches and stale initial responses.
      setMessages([]);
    }).catch(reason => {
      if (current) setError(reason instanceof Error ? reason.message : "Unable to load conversations.");
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [request]);

  useEffect(() => {
    if (!activeId) { setMessages([]); return; }
    let current = true;
    // Clear the previous conversation immediately, then apply the response
    // only while this conversation is still selected.
    setMessages([]);
    void loadMessages(activeId).then(result => {
      if (current) setMessages(result);
    }).catch(reason => {
      if (current) setError(reason instanceof Error ? reason.message : "Unable to load messages.");
    });
    return () => { current = false; };
  }, [activeId, loadMessages]);

  useEffect(() => {
    if (!activeId || !messages.some(item => item.role === "user" && (item.status === "received" || item.status === "processing"))) return;
    let current = true;
    const timer = window.setInterval(() => {
      void loadMessages(activeId).then(result => {
        if (current) setMessages(result);
      }).catch(reason => {
        if (current) setError(reason instanceof Error ? reason.message : "Unable to refresh agent messages.");
      });
    }, 2000);
    return () => { current = false; window.clearInterval(timer); };
  }, [activeId, messages, loadMessages]);

  async function createConversation(event: FormEvent) {
    event.preventDefault();
    if (sending) return;
    setSending(true); setError(""); setNotice("");
    try {
      const result: unknown = await request<unknown>("/agent/conversations", {
        method: "POST",
        body: JSON.stringify({ ...(title.trim() ? { title: title.trim() } : {}) })
      });
      if (!isConversation(result)) throw new Error("The server returned an invalid conversation.");
      setTitle("");
      await loadConversations(result.id);
      setMessages([]);
      setNotice("Conversation created and saved in this institution.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to create the conversation.");
    } finally { setSending(false); }
  }

  async function cancelMessage(message: Message) {
    if (message.role !== "user" || (message.status !== "received" && message.status !== "processing")) return;
    setError(""); setNotice("");
    try {
      const result: unknown = await request<unknown>(
        "/agent/conversations/" + encodeURIComponent(message.conversationId) +
        "/messages/" + encodeURIComponent(message.id) + "/cancel",
        { method: "POST" }
      );
      if (!isMessage(result)) throw new Error("The server returned an invalid cancellation result.");
      setMessages(current => current.map(item => item.id === result.id ? result : item));
      setNotice(result.status === "cancelled"
        ? "Execution cancelled. No further tool calls or response will be committed."
        : "This message had already reached a terminal state and could not be cancelled.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to cancel this execution.");
    }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (!activeId || !draft.trim() || sending) return;
    const content = draft.trim();
    setSending(true); setError(""); setNotice("");
    try {
      const result: unknown = await request<unknown>("/agent/conversations/" + encodeURIComponent(activeId) + "/messages", {
        method: "POST",
        body: JSON.stringify({ content })
      });
      if (!isMessage(result)) throw new Error("The server returned an invalid message.");
      setMessages(current => [...current, result]);
      setDraft("");
      await loadConversations(activeId);
      setNotice("Your message is saved. Waiting for the configured agent worker to process it.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to send the message.");
    } finally { setSending(false); }
  }

  const activeConversation = conversations.find(item => item.id === activeId);
  return <section className="agent-workspace" aria-label="Autonomous Chat Agent">
    <div className="agent-toolbar">
      <div><p className="eyebrow">ULMS AI ECOSYSTEM</p><h2>Chat Agent</h2><p>Tenant-isolated conversations with an auditable execution foundation.</p></div>
      <form className="agent-new-conversation" onSubmit={createConversation}>
        <label className="sr-only" htmlFor="agent-conversation-title">Conversation title</label>
        <input id="agent-conversation-title" value={title} maxLength={120} onChange={event => setTitle(event.target.value)} placeholder="Optional conversation title"/>
        <button className="btn primary" type="submit" disabled={sending}>{sending ? "Working…" : "＋ New chat"}</button>
      </form>
    </div>
    <div className="agent-layout">
      <aside className="agent-conversation-list" aria-label="Conversation history">
        <h3>Conversations</h3>
        {loading ? <p className="loading" role="status">Loading conversations…</p> : conversations.length === 0
          ? <p className="muted">No conversations yet. Start a new chat.</p>
          : conversations.map(item => <button type="button" key={item.id} className={"agent-conversation-item " + (activeId === item.id ? "active" : "")} onClick={() => { setActiveId(item.id); setError(""); setNotice(""); }}>
              <b>{item.title}</b><small>{item.messageCount} messages · {new Date(item.updatedAt).toLocaleString()}</small>
            </button>)}
      </aside>
      <div className="agent-chat-panel">
        {activeConversation ? <>
          <div className="agent-chat-heading"><div><h3>{activeConversation.title}</h3><p>Private to your authenticated account and selected institution</p></div><span className="pill green">Tenant scoped</span></div>
          <div className="agent-message-list" aria-live="polite" aria-relevant="additions text">
            {messages.length === 0 ? <div className="agent-empty"><span aria-hidden="true">✧</span><h3>Start a conversation</h3><p>Ask a question or describe a task. Your message will be stored securely.</p></div>
              : messages.map(item => <article key={item.id} className={"agent-message " + item.role}>
                  <div className="agent-message-meta"><b>{item.role === "user" ? "You" : item.role === "assistant" ? "ULMS Agent" : "Tool"}</b><small>{new Date(item.createdAt).toLocaleString()}</small></div>
                  <p>{item.content}</p>
                  <div className="agent-message-actions">
                    <small className="agent-message-status">{item.status}</small>
                    {item.role === "user" && (item.status === "received" || item.status === "processing") &&
                      <button type="button" className="btn secondary" onClick={() => void cancelMessage(item)}>Cancel execution</button>}
                  </div>
                </article>)}
          </div>
          <form className="agent-composer" onSubmit={sendMessage}>
            <label className="sr-only" htmlFor="agent-message-input">Your message</label>
            <textarea id="agent-message-input" value={draft} maxLength={16000} rows={3} onChange={event => setDraft(event.target.value)} placeholder="Message the ULMS Chat Agent…" disabled={sending}/>
            <div className="agent-composer-footer"><small>Messages are limited to 16,000 characters.</small><button className="btn primary" type="submit" disabled={sending || !draft.trim()}>{sending ? "Sending…" : "Send message"}</button></div>
          </form>
        </> : <div className="agent-empty"><span aria-hidden="true">✧</span><h3>Your Chat Agent workspace</h3><p>Create a conversation to begin.</p></div>}
      </div>
    </div>
    <div className="agent-runtime-notice"><b>{messages.some(item => item.role === "assistant") ? "Runtime status: assistant response received." : "Runtime status: conversation storage active · agent execution depends on provider and worker configuration."}</b><p>Cancellation is cooperative: the worker checks before each model round, tool call and final commit. Streaming, approvals and persistent agent memory remain subsequent delivery gates. The interface does not simulate an AI response.</p></div>
    {notice && <p className="success-note" role="status">{notice}</p>}
    {error && <p className="alert" role="alert">{error}</p>}
  </section>;
}
