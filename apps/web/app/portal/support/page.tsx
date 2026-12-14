"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { SupportTicket } from "@/lib/types";
import { Card, EmptyState, ErrorBox, Loading, Pill, PrimaryButton, SecondaryButton, inputCls, labelCls } from "@/components/ui";

export default function PortalSupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const list = await api.myTickets();
      setTickets(list);
      if (selected) setSelected(list.find((t) => t.id === selected.id) ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createTicket() {
    if (!subject.trim() || !message.trim()) return;
    setBusy(true);
    setNotice("");
    try {
      const created = await api.createTicket({ subject: subject.trim(), message: message.trim() });
      setSubject("");
      setMessage("");
      setNotice("Ticket opened. Support will reply here.");
      await load();
      setSelected(created);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to open ticket");
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    if (!selected || !reply.trim()) return;
    setBusy(true);
    try {
      await api.replyTicket(selected.id, reply.trim());
      setReply("");
      const list = await api.myTickets();
      setTickets(list);
      setSelected(list.find((t) => t.id === selected.id) ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reply failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Support</h1>
        <p className="text-sm text-muted">Open a ticket and read replies from support here.</p>
      </div>
      {error ? <ErrorBox message={error} /> : null}
      {notice ? <p className="rounded-xl border border-line bg-card px-4 py-2 text-sm">{notice}</p> : null}
      <Card className="space-y-3 p-5">
        <h2 className="text-lg font-semibold">Open a ticket</h2>
        <div>
          <label className={labelCls}>Subject</label>
          <input className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="What do you need help with?" />
        </div>
        <div>
          <label className={labelCls}>Message</label>
          <textarea className={inputCls} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Describe the issue..." />
        </div>
        <PrimaryButton onClick={createTicket} disabled={!subject.trim() || !message.trim() || busy}>Open ticket</PrimaryButton>
      </Card>
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <Card className="overflow-hidden">
          {loading ? (
            <Loading label="Loading tickets..." />
          ) : tickets.length === 0 ? (
            <EmptyState title="No tickets yet" text="Your tickets will appear here." />
          ) : (
            <div className="divide-y divide-line">
              {tickets.map((t) => (
                <button key={t.id} className={`block w-full px-4 py-3 text-left hover:bg-secondary-btn ${selected?.id === t.id ? "bg-secondary-btn" : ""}`} onClick={() => setSelected(t)}>
                  <div className="flex items-center gap-2">
                    <Pill tone={t.status === "resolved" ? "success" : t.status === "pending" ? "warning" : "warning"}>{t.status}</Pill>
                    <span className="ml-auto text-xs text-muted">{new Date(t.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="mt-1 font-medium">{t.subject}</div>
                </button>
              ))}
            </div>
          )}
        </Card>
        <Card className="p-5">
          {!selected ? (
            <EmptyState title="Select a ticket" text="Pick one of your tickets to read replies." />
          ) : (
            <div className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">{selected.subject}</h2>
                  <Pill tone={selected.status === "resolved" ? "success" : selected.status === "pending" ? "warning" : "warning"}>{selected.status}</Pill>
                </div>
                <p className="mt-1 text-sm text-muted">Opened {new Date(selected.createdAt).toLocaleString()}</p>
              </div>
              <div className="space-y-3 border-t border-line pt-4">
                {(selected.messages ?? []).map((m) => (
                  <div key={m.id} className={`max-w-[85%] rounded-xl px-4 py-2 text-sm ${m.sender === "admin" ? "bg-primary/10" : "ml-auto bg-secondary-btn"}`}>
                    <div className="mb-1 text-xs font-semibold">{m.sender === "admin" ? "Support" : "You"}</div>
                    <div className="whitespace-pre-wrap">{m.body}</div>
                    <div className="mt-1 text-[11px] text-muted">{new Date(m.createdAt).toLocaleString()}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-2 border-t border-line pt-4">
                <textarea className={inputCls} rows={3} placeholder="Write a reply..." value={reply} onChange={(e) => setReply(e.target.value)} />
                <SecondaryButton onClick={sendReply} disabled={!reply.trim() || busy}>Send reply</SecondaryButton>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
