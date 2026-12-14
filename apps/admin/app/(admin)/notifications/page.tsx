"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Announcement } from "@/lib/types";
import { toast } from "@/lib/toast";
import { Card, EmptyState, ErrorBox, Loading, Pill, PrimaryButton, SecondaryButton, inputCls, labelCls } from "@/components/ui";

export default function AdminNotificationsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCompose, setShowCompose] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");
  const [sending, setSending] = useState(false);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setItems(await api.adminAnnouncements());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load announcements");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function sendBroadcast() {
    if (!title.trim() || !body.trim()) return;
    setSending(true);
    try {
      await api.createAnnouncement({ title: title.trim(), body: body.trim(), audience });
      toast("Broadcast sent");
      setShowCompose(false);
      setTitle("");
      setBody("");
      setAudience("all");
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Broadcast failed", "error");
    } finally {
      setSending(false);
    }
  }

  async function remove(id: string) {
    try {
      await api.deleteAnnouncement(id);
      toast("Announcement deleted");
      load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Delete failed", "error");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Notifications</h1>
          <p className="text-sm text-muted">Broadcasts sent to customers. The customer web dashboard shows them as announcements.</p>
        </div>
        <div className="ml-auto">
          <PrimaryButton onClick={() => setShowCompose(true)}>+ Send Broadcast</PrimaryButton>
        </div>
      </div>
      {error ? <ErrorBox message={error} /> : null}
      {loading ? (
        <Loading label="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState title="No broadcasts yet" text="Send your first broadcast to reach all customers." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((a) => (
            <Card key={a.id} className="flex gap-4 p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg">📢</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold">{a.title}</h2>
                  <Pill tone="success">{a.status === "sent" ? "Delivered" : "Scheduled"}</Pill>
                </div>
                <p className="mt-1 text-sm text-muted">{a.body}</p>
                <p className="mt-2 text-xs text-muted">
                  Audience: {a.audience} · {a.sentAt ? `Sent ${new Date(a.sentAt).toLocaleString()}` : `Created ${new Date(a.createdAt).toLocaleString()}`}
                </p>
              </div>
              <button className="text-xs text-red-500 underline" onClick={() => remove(a.id)}>Delete</button>
            </Card>
          ))}
        </div>
      )}
      {showCompose ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <Card className="w-full max-w-md space-y-4 p-6">
            <h2 className="text-lg font-semibold">Send Broadcast</h2>
            <div>
              <label className={labelCls}>Title</label>
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Maintenance this weekend" />
            </div>
            <div>
              <label className={labelCls}>Message</label>
              <textarea className={inputCls} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What should customers know?" />
            </div>
            <div>
              <label className={labelCls}>Audience</label>
              <select className={inputCls} value={audience} onChange={(e) => setAudience(e.target.value)}>
                <option value="all">All users</option>
                <option value="premium">Premium users</option>
                <option value="free">Free users</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <SecondaryButton onClick={() => setShowCompose(false)}>Cancel</SecondaryButton>
              <PrimaryButton onClick={sendBroadcast} disabled={!title.trim() || !body.trim() || sending}>Send broadcast</PrimaryButton>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
