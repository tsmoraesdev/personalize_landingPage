"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/frontend/lib/api-client";
import { whatsappCustomLink } from "@/shared/site";

type Msg = { role: "user" | "assistant"; content: string };

const GREETING: Msg = {
  role: "assistant",
  content: "Oi! Sou o atendente virtual da Personalize. Posso tirar dúvidas sobre as agendas, a compra e a personalização.",
};
const SUGGESTIONS = ["Como funciona a compra?", "Posso comprar mais de uma agenda?", "Como peço uma personalização?"];

export default function ChatWidget() {
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([GREETING]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    api<{ enabled: boolean }>("/api/assistant")
      .then((r) => alive && setEnabled(r.enabled))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy, open]);

  async function send(content: string) {
    const value = content.trim();
    if (!value || busy) return;
    const next = [...messages, { role: "user", content: value } as Msg];
    setMessages(next);
    setText("");
    setError(null);
    setBusy(true);
    try {
      // O primeiro balão (saudação) não é enviado ao servidor.
      const { reply } = await api<{ reply: string }>("/api/assistant", { body: { messages: next.slice(1) } });
      setMessages([...next, { role: "assistant", content: reply }]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Não consegui responder agora.");
    } finally {
      setBusy(false);
    }
  }

  if (!enabled) return null;

  return (
    <>
      {!open && (
        <button type="button" className="chat-fab" onClick={() => setOpen(true)} aria-label="Abrir atendimento">
          <span aria-hidden>💬</span> Dúvidas?
        </button>
      )}
      {open && (
        <section className="chat-panel" role="dialog" aria-label="Atendente virtual">
          <header className="chat-head">
            <strong>Atendente Personalize</strong>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fechar">×</button>
          </header>
          <div className="chat-body" aria-live="polite">
            {messages.map((m, i) => (
              <p key={i} className={`chat-msg chat-${m.role}`}>{m.content}</p>
            ))}
            {messages.length === 1 && (
              <div className="chat-suggest">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)}>{s}</button>
                ))}
              </div>
            )}
            {busy && <p className="chat-msg chat-assistant chat-typing">Digitando…</p>}
            {error && <p className="chat-error" role="alert">{error}</p>}
            <div ref={endRef} />
          </div>
          <form className="chat-form" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="Escreva sua dúvida…"
              aria-label="Sua mensagem"
            />
            <button type="submit" disabled={busy || !text.trim()}>Enviar</button>
          </form>
          <a className="chat-human" href={whatsappCustomLink()} target="_blank" rel="noopener noreferrer">
            Falar com uma pessoa no WhatsApp
          </a>
        </section>
      )}
    </>
  );
}
