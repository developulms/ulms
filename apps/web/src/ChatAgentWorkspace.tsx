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
type Approval = {
  id: string;
  conversationId: string;
  toolId: string;
  summary: string;
  requesterId: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED";
  createdAt: string;
  expiresAt: string;
};
type Memory = {
  id: string;
  title: string;
  content: string;
  category: "preference" | "project_context";
  sourceConversationId?: string;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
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
function isApproval(value: unknown): value is Approval {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.conversationId === "string" &&
    typeof item.toolId === "string" && typeof item.summary === "string" &&
    typeof item.requesterId === "string" &&
    ["PENDING", "APPROVED", "REJECTED", "EXPIRED"].includes(String(item.status)) &&
    typeof item.createdAt === "string" && typeof item.expiresAt === "string";
}
function isApprovalList(value: unknown): value is Approval[] {
  return Array.isArray(value) && value.every(isApproval);
}
function isMemory(value: unknown): value is Memory {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string" && typeof item.title === "string" &&
    typeof item.content === "string" &&
    (item.category === "preference" || item.category === "project_context") &&
    typeof item.createdAt === "string" && typeof item.updatedAt === "string" &&
    typeof item.expiresAt === "string";
}
function isMemoryList(value: unknown): value is Memory[] {
  return Array.isArray(value) && value.every(isMemory);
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
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [approvalAccessError, setApprovalAccessError] = useState("");
  const [approvalBusyId, setApprovalBusyId] = useState<string | null>(null);
  const [approvalNotice, setApprovalNotice] = useState("");
  const [memories, setMemories] = useState<Memory[]>([]);
  const [memoryAccessError, setMemoryAccessError] = useState("");
  const [memoryTitle, setMemoryTitle] = useState("");
  const [memoryContent, setMemoryContent] = useState("");
  const [memoryCategory, setMemoryCategory] = useState<Memory["category"]>("preference");
  const [memoryBusy, setMemoryBusy] = useState(false);
  const [memoryNotice, setMemoryNotice] = useState("");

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
    let current = true;
    void request<unknown>("/agent/approvals?limit=50").then(result => {
      if (!current) return;
      if (!isApprovalList(result)) throw new Error("The approval queue response failed integrity validation.");
      setApprovals(result);
      setApprovalAccessError("");
    }).catch(() => {
      if (current) {
        setApprovals([]);
        setApprovalAccessError("Approval review is unavailable for this account or institution.");
      }
    });
    return () => { current = false; };
  }, [request]);

  useEffect(() => {
    let current = true;
    void request<unknown>("/agent/memories").then(result => {
      if (!current) return;
      if (!isMemoryList(result)) throw new Error("The saved-memory response failed integrity validation.");
      setMemories(result);
      setMemoryAccessError("");
    }).catch(() => {
      if (current) {
        setMemories([]);
        setMemoryAccessError("Saved memory management is unavailable for this account or institution.");
      }
    });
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


  async function saveMemory(event: FormEvent) {
    event.preventDefault();
    if (memoryBusy || !memoryTitle.trim() || !memoryContent.trim()) return;
    setMemoryBusy(true);
    setMemoryNotice("");
    setMemoryAccessError("");
    try {
      const result: unknown = await request<unknown>("/agent/memories", {
        method: "POST",
        body: JSON.stringify({
          title: memoryTitle,
          content: memoryContent,
          category: memoryCategory,
          ...(activeId ? { sourceConversationId: activeId } : {})
        })
      });
      if (!isMemory(result)) throw new Error("The server returned an invalid saved-memory record.");
      setMemories(current => [result, ...current.filter(item => item.id !== result.id)].slice(0, 25));
      setMemoryTitle("");
      setMemoryContent("");
      setMemoryNotice("Saved. This memory may be used as context in your future conversations and expires automatically.");
    } catch (reason) {
      setMemoryAccessError(reason instanceof Error ? reason.message : "Unable to save this memory.");
    } finally {
      setMemoryBusy(false);
    }
  }

  async function deleteMemory(memory: Memory) {
    if (!window.confirm("Delete this saved memory? Future agent executions will no longer receive it.")) return;
    setMemoryBusy(true);
    setMemoryNotice("");
    setMemoryAccessError("");
    try {
      await request<unknown>("/agent/memories/" + encodeURIComponent(memory.id), { method: "DELETE" });
      setMemories(current => current.filter(item => item.id !== memory.id));
      setMemoryNotice("Saved memory deleted.");
    } catch (reason) {
      setMemoryAccessError(reason instanceof Error ? reason.message : "Unable to delete this memory.");
    } finally {
      setMemoryBusy(false);
    }
  }

  async function decideApproval(approval: Approval, decision: "APPROVED" | "REJECTED") {
    const confirmation = decision === "APPROVED"
      ? "Approve this proposed action? Approval authorizes a registered worker to consume it once; this decision does not itself execute the action."
      : "Reject this proposed action?";
    if (!window.confirm(confirmation)) return;
    setApprovalBusyId(approval.id);
    setApprovalNotice("");
    setApprovalAccessError("");
    try {
      await request<unknown>("/agent/approvals/" + encodeURIComponent(approval.id) + "/decision", {
        method: "POST",
        body: JSON.stringify({ decision })
      });
      setApprovals(current => current.filter(item => item.id !== approval.id));
      setApprovalNotice("Approval " + (decision === "APPROVED" ? "approved" : "rejected") + " and recorded in the institutional audit trail.");
    } catch (reason) {
      setApprovalAccessError(reason instanceof Error ? reason.message : "Unable to record the approval decision.");
    } finally {
      setApprovalBusyId(null);
    }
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
    <div className="agent-runtime-notice"><b>{messages.some(item => item.role === "assistant") ? "Runtime status: assistant response received." : "Runtime status: conversation storage active · agent execution depends on provider and worker configuration."}</b><p>Cancellation is cooperative: the worker checks before each model round, tool call and final commit. Streaming and persistent agent memory remain subsequent delivery gates. Sensitive writes remain disabled until approval consumption is connected to registered write adapters. The interface does not simulate an AI response.</p></div>
    <section className="agent-approval-review" aria-labelledby="agent-approval-heading">
      <div className="agent-approval-heading"><div><h3 id="agent-approval-heading">Pending action approvals</h3><p>Independent review is required before approved actions can be consumed by a worker.</p></div><span className="pill">MFA required</span></div>
      {approvalAccessError && <p className="muted" role="status">{approvalAccessError}</p>}
      {approvals.length === 0 && !approvalAccessError
        ? <p className="muted">No pending approvals are assigned to your current review permissions.</p>
        : <div className="agent-approval-list">{approvals.map(approval => <article className="agent-approval-card" key={approval.id}>
            <div><b>{approval.summary}</b><small>{approval.toolId} · Requested by {approval.requesterId}</small><small>Requested {new Date(approval.createdAt).toLocaleString()}</small><small>Expires {new Date(approval.expiresAt).toLocaleString()}</small></div>
            <div className="agent-approval-actions">
              <button type="button" className="btn primary" disabled={approvalBusyId !== null} onClick={() => void decideApproval(approval, "APPROVED")}>{approvalBusyId === approval.id ? "Saving…" : "Approve"}</button>
              <button type="button" className="btn" disabled={approvalBusyId !== null} onClick={() => void decideApproval(approval, "REJECTED")}>Reject</button>
            </div>
          </article>)}</div>}
      {approvalNotice && <p className="success-note" role="status">{approvalNotice}</p>}
    </section>
    <section className="agent-memory-panel" aria-labelledby="agent-memory-heading">
      <div className="agent-approval-heading"><div><h3 id="agent-memory-heading">Saved context</h3><p>Only memories you explicitly save are used. They are private to your account and institution, and expire after 90 days.</p></div><span className="pill">User controlled</span></div>
      {memoryAccessError && <p className="muted" role="status">{memoryAccessError}</p>}
      <form className="agent-memory-form" onSubmit={saveMemory}>
        <label htmlFor="agent-memory-title">Title</label>
        <input id="agent-memory-title" value={memoryTitle} maxLength={80} onChange={event => setMemoryTitle(event.target.value)} placeholder="e.g. Response style" disabled={memoryBusy}/>
        <label htmlFor="agent-memory-category">Category</label>
        <select id="agent-memory-category" value={memoryCategory} onChange={event => setMemoryCategory(event.target.value as Memory["category"])} disabled={memoryBusy}>
          <option value="preference">Preference</option>
          <option value="project_context">Project context</option>
        </select>
        <label htmlFor="agent-memory-content">What should the agent remember?</label>
        <textarea id="agent-memory-content" value={memoryContent} maxLength={1200} rows={3} onChange={event => setMemoryContent(event.target.value)} placeholder="Save a preference or useful project context…" disabled={memoryBusy}/>
        <div className="agent-memory-form-footer"><small>Do not save passwords, access tokens, contact details or other sensitive information. Maximum 25 active memories.</small><button className="btn primary" type="submit" disabled={memoryBusy || !memoryTitle.trim() || !memoryContent.trim()}>{memoryBusy ? "Saving…" : "Save memory"}</button></div>
      </form>
      {memories.length === 0 && !memoryAccessError
        ? <p className="muted">You have not saved any context yet.</p>
        : <div className="agent-memory-list">{memories.map(memory => <article className="agent-memory-card" key={memory.id}>
            <div><b>{memory.title}</b><small>{memory.category === "preference" ? "Preference" : "Project context"} · Expires {new Date(memory.expiresAt).toLocaleDateString()}</small><p>{memory.content}</p></div>
            <button type="button" className="btn" disabled={memoryBusy} onClick={() => void deleteMemory(memory)}>Delete</button>
          </article>)}</div>}
      {memoryNotice && <p className="success-note" role="status">{memoryNotice}</p>}
    </section>
    {notice && <p className="success-note" role="status">{notice}</p>}
    {error && <p className="alert" role="alert">{error}</p>}
  </section>;
}
