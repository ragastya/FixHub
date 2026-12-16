"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Send, Loader2 } from "lucide-react";
import { formatDateTime } from "@/lib/format";

interface ChatMessage {
  id: string;
  sender: string;
  senderName: string;
  message: string;
  createdAt: string;
}

interface OrderChatBoxProps {
  trackingCode: string;
  role: "PARTNER" | "CUSTOMER";
  counterpartLabel: string;
}

const PARTNER_TEMPLATES = [
  "Halo Kak, unit sudah sampai di bengkel & sedang kami cek ya.",
  "Silakan cek rincian kerusakan & Invoice di halaman Tracker ya Kak.",
  "Perbaikan sudah selesai & lolos QC, segera kami kirim balik.",
];

const CUSTOMER_TEMPLATES = [
  "Halo Teknisi, bagaimana hasil pengecekan perangkat saya?",
  "Siap, Invoice sudah saya cek dan segera saya bayar ke Escrow.",
  "Terima kasih, mohon dikabari jika barang sudah dikirim balik ya.",
];

export function OrderChatBox({
  trackingCode,
  role,
  counterpartLabel,
}: OrderChatBoxProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${trackingCode}/messages`);
      if (!res.ok) return;
      const data = await res.json();
      setMessages(data.messages || []);
    } catch {
      // silent background polling
    }
  }, [trackingCode]);

  useEffect(() => {
    void Promise.resolve().then(() => loadMessages());
    const timer = setInterval(loadMessages, 4000);
    return () => clearInterval(timer);
  }, [loadMessages]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/orders/${trackingCode}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: role,
          message: text.trim(),
        }),
      });
      if (res.ok) {
        setText("");
        await loadMessages();
      }
    } finally {
      setSending(false);
    }
  }

  const templates = role === "PARTNER" ? PARTNER_TEMPLATES : CUSTOMER_TEMPLATES;

  return (
    <div className="rounded-2xl border border-sky-500/30 bg-slate-900/70 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-sky-500/15 p-2 text-sky-400">
            <MessageSquare className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              Chat Langsung ke {counterpartLabel}
            </h3>
            <p className="text-[11px] text-slate-400">
              Komunikasi 2 arah tersimpan resmi di tiket {trackingCode}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-300">
          Live Chat
        </span>
      </div>

      {/* Message History */}
      <div className="max-h-64 min-h-[140px] overflow-y-auto space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
        {messages.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Belum ada percakapan. Kirim pesan pertama ke {counterpartLabel.toLowerCase()} di bawah.
          </div>
        ) : (
          messages.map((m) => {
            const isMe = m.sender === role;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs ${
                    isMe
                      ? "bg-sky-500 text-slate-950 font-medium rounded-br-sm"
                      : "border border-slate-700 bg-slate-800/90 text-slate-100 rounded-bl-sm"
                  }`}
                >
                  <div
                    className={`text-[10px] font-bold mb-0.5 ${
                      isMe ? "text-slate-900/80" : "text-emerald-300"
                    }`}
                  >
                    {m.senderName}
                  </div>
                  <div className="leading-relaxed">{m.message}</div>
                </div>
                <span className="mt-0.5 text-[10px] text-slate-500">
                  {formatDateTime(m.createdAt)}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Quick Reply Templates */}
      <div className="flex flex-wrap gap-1.5">
        {templates.map((tpl) => (
          <button
            key={tpl}
            type="button"
            onClick={() => setText(tpl)}
            className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-[10px] text-slate-400 hover:border-sky-500/40 hover:text-sky-200 transition text-left"
          >
            + {tpl}
          </button>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          placeholder={`Ketik pesan untuk ${counterpartLabel}...`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-300 disabled:opacity-50 transition"
        >
          {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Kirim
        </button>
      </form>
    </div>
  );
}
