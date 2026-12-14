"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { SupportTicket } from "@/lib/types";
import { toast } from "@/lib/toast";
import { Card, EmptyState, ErrorBox, Loading, Pill, PrimaryButton, SecondaryButton, inputCls } from "@/components/ui";

const FILTERS = ["all", "open", "pending", "resolved"] as const;

function statusTone(status: string) {
  return status === "resolved" ? "success" : status === "pending" ? "warning" : "warning";
}

export default function AdminTicketsPage() {
  const [filter, setFilter] = useState<string>("all");
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  async function load(status: string) {
    setLoading(true);
    setError("");
    try {
      const list = await api.adminTickets(status === "all" ? undefined : status);
      setTickets(list);
      if (selected) {
        const stillThere = list.find((t) => t.id === selected.id);
        setSelected(stillThere ?? null);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(filter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function openTicket(id: string) {
    try {
      const t = await api.adminTicket(id);
      setSelected(t);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Failed to load ticket", "error");
    }
  }

  async function sendReply() {
    if (!selected || !reply.trim()) return;
    setSending(true);
    try {
      await api.replyTicket(selected.id, reply.trim());
      setReply("");
      toast("Reply sent");
      const t = await api.adminTicket(selected.id);
      setSelected(t);
      load(filter);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Reply failed", "error");
    } finally {
      setSending(false);
    }
  }

  async function markResolved() {
    if (!selected) return;
    try {
      await api.setTicketStatus(selected.id, "resolved");
      toast("Ticket resolved");
      const t = await api.adminTicket(selected.id);
      setSelected(t);
      load(filter);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Update failed", "error");
    }
  }

  async function reopen() {
    if (!selected) return;
    try {
      await api.setTicketStatus(selected.id, "open");
      toast("Ticket reopened");
      const t = await api.adminTicket(selected.id);
      setSelected(t);
      load(filter);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Update failed", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Support Tickets</h1>
        <p className="text-sm text-muted">Answer customer tickets and track their status.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            className={`rounded-full border px-4 py-1.5 text-sm capitalize ${filter === f ? "border-primary bg-primary text-white" : "border-line bg-card"}`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>
      {error ? <ErrorBox message={error} /> : null}
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <Card className="overflow-hidden">
          {loading ? (
            <Loading label="Loading tickets..." />
          ) : tickets.length === 0 ? (
            <EmptyState title="No tickets" text="No tickets match this filter." />
          ) : (
            <div className="divide-y divide-line">
              {tickets.map((t) => (
                <button key={t.id} className={`block w-full px-4 py-3 text-left hover:bg-secondary-btn ${selected?.id === t.id ? "bg-secondary-btn" : ""}`} onClick={() => openTicket(t.id)}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-muted">#{t.id.slice(-6)}</span>
                    <Pill tone={statusTone(t.status)}>{t.status}</Pill>
                    <span className="ml-auto text-xs text-muted">{new Date(t.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="mt-1 font-medium">{t.subject}</div>
                  <div className="text-xs text-muted">{t.email} · {t.messageCount ?? t.messages?.length ?? 0} messages</div>
                </button>
              ))}
            </div>
          )}
        </Card>
        <Card className="p-5">
          {!selected ? (
            <EmptyState title="Select a ticket" text="Pick a ticket on the left to read it and reply." />
          ) : (
            <div className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">{selected.subject}</h2>
                  <Pill tone={statusTone(selected.status)}>{selected.status}</Pill>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {selected.email} · Priority: {selected.priority} · Created {new Date(selected.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="space-y-3 border-t border-line pt-4">
                {(selected.messages ?? []).map((m) => (
                  <div key={m.id} className={`max-w-[85%] rounded-xl px-4 py-2 text-sm ${m.sender === "admin" ? "ml-auto bg-primary/10" : "bg-secondary-btn"}`}>
                    <div className="mb-1 text-xs font-semibold">{m.sender === "admin" ? "Support" : "Customer"}</div>
                    <div className="whitespace-pre-wrap">{m.body}</div>
                    <div className="mt-1 text-[11px] text-muted">{new Date(m.createdAt).toLocaleString()}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-2 border-t border-line pt-4">
                <textarea className={inputCls} rows={3} placeholder="Write a reply..." value={reply} onChange={(e) => setReply(e.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <PrimaryButton onClick={sendReply} disabled={!reply.trim() || sending}>Send</PrimaryButton>
                  {selected.status === "resolved" ? (
                    <SecondaryButton onClick={reopen}>Reopen</SecondaryButton>
                  ) : (
                    <SecondaryButton onClick={markResolved}>Mark Resolved</SecondaryButton>
                  )}
                </div>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
