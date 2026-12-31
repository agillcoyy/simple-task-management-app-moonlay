"use client";

import { Fragment, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Bot, Loader2, Send, Sparkles, Wrench, X } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api, ApiError } from "@/lib/api";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolsUsed?: string[];
  isError?: boolean;
}

const QUICK_PROMPTS: { label: string; prefillOnly?: boolean; value: string }[] = [
  {
    label: "Task belum selesai",
    value: "Tampilkan semua task yang statusnya belum selesai.",
  },
  {
    label: "Jumlah task Done",
    value: "Berapa jumlah task yang sudah selesai?",
  },
  {
    label: "Deadline hari ini",
    value: "Tugas apa saja yang deadlinenya hari ini?",
  },
  {
    label: "Task overdue",
    value: "Task mana saja yang sudah overdue?",
  },
  {
    label: "Beban kerja terbanyak",
    value: "Siapa yang punya task aktif paling banyak?",
  },
  {
    label: "Siapa assignee dari task...",
    prefillOnly: true,
    value: "Siapa assignee dari task ",
  },
];

const STATUS_CHIP_CLASS: Record<string, string> = {
  Todo: "bg-slate-100 text-slate-700 border-slate-200",
  "In Progress": "bg-teal-50 text-teal-700 border-teal-200",
  Done: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

/**
 * Highlights status keywords (`Todo`, `In Progress`, `Done`) as colored chips inside Markdown text nodes.
 */
function renderTextWithStatusChips(node: ReactNode): ReactNode {
  if (typeof node === "string") {
    const parts = node.split(/\b(In Progress|Todo|Done)\b/g);
    if (parts.length === 1) return node;
    return parts.map((part, idx) => {
      const chipStyle = STATUS_CHIP_CLASS[part];
      if (!chipStyle) return <Fragment key={idx}>{part}</Fragment>;
      return (
        <span
          key={idx}
          className={`mx-0.5 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${chipStyle}`}
        >
          {part}
        </span>
      );
    });
  }
  if (Array.isArray(node)) {
    return node.map((child, idx) => (
      <Fragment key={idx}>{renderTextWithStatusChips(child)}</Fragment>
    ));
  }
  return node;
}

export function AiChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Halo! Saya **Asisten AI Moonlay**. Tanyakan apa saja soal task tim, status, deadline hari ini (WIB), overdue, atau riwayat perubahan.",
    },
  ]);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollRef.current?.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }, 50);
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    scrollToBottom();

    try {
      const res = await api.sendChatMessage(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `bot-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          toolsUsed: res.tools_used,
        },
      ]);
    } catch (err) {
      const errMsg =
        err instanceof ApiError
          ? err.message
          : "Gagal terhubung ke AI Assistant.";
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: errMsg,
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
      scrollToBottom();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleQuickPrompt = (prompt: (typeof QUICK_PROMPTS)[number]) => {
    if (prompt.prefillOnly) {
      setInput(prompt.value);
      inputRef.current?.focus();
      return;
    }
    void sendMessage(prompt.value);
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open ? (
        <div className="flex h-[540px] w-[calc(100vw-2.5rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          {/* Chat Header */}
          <div className="flex items-center justify-between bg-gradient-to-r from-teal-700 to-teal-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight">
                  Asisten AI Moonlay
                </h3>
                <p className="text-[11px] text-teal-100">
                  Gemini Function Calling • Real-Time DB
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-teal-100 transition hover:bg-white/15 hover:text-white"
              aria-label="Tutup chatbot"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-3.5"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                    msg.role === "user"
                      ? "bg-teal-600 text-white"
                      : msg.isError
                        ? "border border-amber-200 bg-amber-50 text-amber-900"
                        : "border border-slate-200/80 bg-white text-slate-700"
                  }`}
                >
                  {msg.role === "user" ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <div className="space-y-1.5 text-xs leading-relaxed text-slate-700">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          p: ({ children }) => (
                            <p className="my-1 last:mb-0">{renderTextWithStatusChips(children)}</p>
                          ),
                          ul: ({ children }) => (
                            <ul className="my-1 list-disc space-y-1 pl-4">{children}</ul>
                          ),
                          ol: ({ children }) => (
                            <ol className="my-1 list-decimal space-y-1 pl-4">{children}</ol>
                          ),
                          li: ({ children }) => (
                            <li className="leading-snug">{renderTextWithStatusChips(children)}</li>
                          ),
                          strong: ({ children }) => (
                            <strong className="font-semibold text-slate-900">{children}</strong>
                          ),
                          table: ({ children }) => (
                            <div className="my-2 overflow-x-auto rounded-lg border border-slate-200">
                              <table className="min-w-full border-collapse text-left text-[11px]">
                                {children}
                              </table>
                            </div>
                          ),
                          thead: ({ children }) => (
                            <thead className="bg-slate-100 text-slate-700">{children}</thead>
                          ),
                          th: ({ children }) => (
                            <th className="border-b border-slate-200 px-2 py-1.5 font-semibold">
                              {children}
                            </th>
                          ),
                          td: ({ children }) => (
                            <td className="border-b border-slate-100 px-2 py-1.5">
                              {renderTextWithStatusChips(children)}
                            </td>
                          ),
                          code: ({ children }) => {
                            const text = String(children).trim();
                            if (STATUS_CHIP_CLASS[text]) {
                              return (
                                <span
                                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_CHIP_CLASS[text]}`}
                                >
                                  {text}
                                </span>
                              );
                            }
                            return (
                              <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] text-slate-800">
                                {children}
                              </code>
                            );
                          },
                        }}
                      >
                        {msg.content}
                      </ReactMarkdown>
                    </div>
                  )}
                </div>

                {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                  <div className="mt-1 flex flex-wrap items-center gap-1 px-1">
                    <Wrench className="h-3 w-3 text-slate-400" />
                    {msg.toolsUsed.map((tool) => (
                      <span
                        key={tool}
                        className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-600"
                      >
                        {tool}()
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs text-slate-500 shadow-sm w-fit">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
                <span>Mengambil data dari database...</span>
              </div>
            )}
          </div>

          {/* Quick Prompts */}
          <div className="border-t border-slate-100 bg-white px-3 py-2">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Pertanyaan Cepat
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp.label}
                  type="button"
                  disabled={loading}
                  onClick={() => handleQuickPrompt(qp)}
                  className="rounded-full border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-[11px] font-medium text-teal-800 transition hover:bg-teal-100 disabled:opacity-50"
                >
                  {qp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tanya soal task, deadline, atau assignee..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none transition focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500/15"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm transition hover:bg-teal-700 disabled:opacity-50"
              aria-label="Kirim pesan"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2.5 rounded-full bg-teal-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-600/25 transition hover:-translate-y-0.5 hover:bg-teal-700"
        >
          <Sparkles className="h-4 w-4 transition group-hover:rotate-12" />
          <span>AI Assistant</span>
        </button>
      )}
    </div>
  );
}
