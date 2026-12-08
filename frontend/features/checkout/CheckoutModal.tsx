"use client";

import { useEffect, useRef, useState } from "react";
import OtpInput from "@/frontend/features/checkout/OtpInput";
import { products } from "@/shared/catalog";
import { useCart } from "@/frontend/features/checkout/CheckoutProvider";
import { formatPrice } from "@/shared/format";
import { track } from "@/frontend/lib/analytics";
import { ApiError, api } from "@/frontend/lib/api-client";
import { validateLead, type FieldErrors } from "@/shared/validation";

type Step = "lead" | "otp" | "verified" | "pix" | "paid";

type PixData = { qrCode: string; qrCodeBase64: string; expiresAt: string };
type PixResponse = { order: { id: string; number: string }; pix: PixData };

/** Máscara de CPF enquanto digita: 000.000.000-00 */
function maskCpf(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Máscara enquanto digita: (92) 99999-9999 */
function maskPhone(value: string): string {
  const d = value.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Relógio que atualiza duas vezes por segundo enquanto o modal está aberto. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** Segundos restantes até `deadline` (timestamp em ms). */
const secondsLeft = (deadline: number | null, now: number) => (deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : 0);

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export default function CheckoutModal({ onClose }: { onClose: () => void }) {
  const { lines, count, totalCents, openCart } = useCart();
  const items = lines.flatMap((l) => {
    const product = products.find((p) => p.slug === l.slug);
    return product ? [{ product, quantity: l.quantity }] : [];
  });
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [step, setStep] = useState<Step>("lead");
  const [form, setForm] = useState({ name: "", email: "", whatsapp: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [resendAt, setResendAt] = useState<number | null>(null);
  const now = useNow();
  const expiresIn = secondsLeft(expiresAt, now);
  const resendIn = secondsLeft(resendAt, now);

  const [cpf, setCpf] = useState("");
  const [cpfError, setCpfError] = useState<string | null>(null);
  const [pixOrder, setPixOrder] = useState<{ id: string; number: string } | null>(null);
  const [pix, setPix] = useState<PixData | null>(null);
  const [copied, setCopied] = useState(false);
  const pixExpiresAt = pix ? new Date(pix.expiresAt).getTime() : null;
  const pixLeft = secondsLeft(pixExpiresAt, now);

  // Enquanto o QR Code está na tela, pergunta ao servidor a cada 3 s se o pedido já foi pago.
  // Quem marca PAGO é só o webhook do Mercado Pago (RF17); aqui apenas lemos o status.
  useEffect(() => {
    if (step !== "pix" || !pixOrder) return;
    let stop = false;
    const id = setInterval(async () => {
      try {
        const res = await api<{ order: { status: string } }>(`/api/orders/${pixOrder.id}`);
        if (!stop && res.order.status === "PAGO") {
          stop = true;
          try {
            localStorage.removeItem("pz_cart_v1");
          } catch {}
          track("compra_concluida", { value: totalCents / 100, currency: "BRL", transaction_id: pixOrder.number });
          setStep("paid");
        }
      } catch {
        /* falha momentânea de rede: tenta de novo no próximo ciclo */
      }
    }, 3000);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, [step, pixOrder, totalCents]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  if (items.length === 0) return null;

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsed = validateLead(form);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api("/api/leads", { body: parsed.value });
      track("enviou_formulario", { itens: count, value: totalCents / 100 });
      await requestCode();
      setStep("otp");
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      else setFormError(err instanceof ApiError ? err.message : "Algo deu errado. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  /** Pede o envio do OTP. Se acabou de ser enviado (cooldown), apenas segue para a digitação. */
  async function requestCode() {
    try {
      const res = await api<{ email: string; expiresInSeconds: number; resendInSeconds: number }>("/api/email/send-code", {
        method: "POST",
        body: {},
      });
      setMaskedEmail(res.email);
      setExpiresAt(Date.now() + res.expiresInSeconds * 1000);
      setResendAt(Date.now() + res.resendInSeconds * 1000);
      setCode("");
      setCodeError(null);
    } catch (err) {
      if (err instanceof ApiError && err.code === "RESEND_TOO_SOON") return;
      throw err;
    }
  }

  async function resend() {
    setCodeError(null);
    setBusy(true);
    try {
      await requestCode();
    } catch (err) {
      setCodeError(err instanceof ApiError ? err.message : "Não foi possível reenviar o código.");
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(value: string) {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setCodeError(null);
    try {
      await api("/api/email/verify", { body: { code: value } });
      track("email_verificado", { itens: count });
      setStep("verified");
    } catch (err) {
      setCodeError(err instanceof ApiError ? err.message : "Não foi possível verificar o código.");
      if (err instanceof ApiError && err.code !== "CODE_INVALID") setCode("");
      else setCode("");
    } finally {
      setBusy(false);
    }
  }

  async function payWithPix() {
    setFormError(null);
    setCpfError(null);
    if (cpf.replace(/\D/g, "").length !== 11) {
      setCpfError("Informe os 11 números do CPF.");
      return;
    }
    setBusy(true);
    try {
      const res = await api<PixResponse>("/api/payments/pix", {
        body: { items: lines.map((l) => ({ productSlug: l.slug, quantity: l.quantity })), cpf },
      });
      track("iniciou_checkout", { itens: count, value: totalCents / 100, currency: "BRL", metodo: "pix" });
      setPixOrder(res.order);
      setPix(res.pix);
      setStep("pix");
    } catch (err) {
      if (err instanceof ApiError && err.fields?.cpf) setCpfError(err.fields.cpf);
      else setFormError(err instanceof ApiError ? err.message : "Não foi possível gerar o Pix.");
    } finally {
      setBusy(false);
    }
  }

  async function copyPix() {
    if (!pix) return;
    try {
      await navigator.clipboard.writeText(pix.qrCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFormError("Não foi possível copiar. Selecione o código e copie manualmente.");
    }
  }

  async function goToPayment() {
    setBusy(true);
    setFormError(null);
    try {
      const res = await api<{ initPoint: string }>("/api/payments", {
        body: { items: lines.map((l) => ({ productSlug: l.slug, quantity: l.quantity })) },
      });
      track("iniciou_checkout", { itens: count, value: totalCents / 100, currency: "BRL" });
      window.location.assign(res.initPoint);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Não foi possível abrir o pagamento.");
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialogRef} className="checkout-dialog" onClose={onClose} onCancel={onClose} aria-labelledby="checkout-title">
      <div className="checkout-card">
        <button type="button" className="checkout-close" onClick={() => dialogRef.current?.close()} aria-label="Fechar">
          ✕
        </button>

        <header className="checkout-head">
          <span className="hero-overline">Seu pedido</span>
          <h2 id="checkout-title">{count === 1 ? items[0].product.name : `${count} agendas`}</h2>
          <p className="checkout-price">{formatPrice(totalCents)}</p>
        </header>

        {step === "lead" && (
          <form onSubmit={submitLead} noValidate className="checkout-form">
            <p className="checkout-lead">Conte quem é você para continuar.</p>

            <label className="field">
              <span>Nome</span>
              <input
                name="name"
                autoComplete="name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                aria-invalid={!!errors.name}
                maxLength={120}
                autoFocus
              />
              {errors.name && <small role="alert">{errors.name}</small>}
            </label>

            <label className="field">
              <span>E-mail</span>
              <input
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                aria-invalid={!!errors.email}
                maxLength={190}
              />
              {errors.email && <small role="alert">{errors.email}</small>}
            </label>

            <label className="field">
              <span>WhatsApp</span>
              <input
                name="whatsapp"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(92) 99999-9999"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: maskPhone(e.target.value) })}
                aria-invalid={!!errors.whatsapp}
              />
              {errors.whatsapp && <small role="alert">{errors.whatsapp}</small>}
            </label>

            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}

            <p className="checkout-consent">
              Ao continuar, você concorda com a{" "}
              <a href="/privacidade" target="_blank" rel="noreferrer">
                Política de Privacidade
              </a>
              .
            </p>

            <button className="button button-accent checkout-submit" disabled={busy}>
              {busy ? "Enviando..." : "Continuar"}
              <span>→</span>
            </button>
          </form>
        )}

        {step === "otp" && (
          <div className="checkout-step">
            <p className="checkout-lead">
              Enviamos um código de 6 números para <strong>{maskedEmail}</strong>.
            </p>

            <OtpInput
              value={code}
              onChange={(v) => {
                setCode(v);
                setCodeError(null);
                if (v.length === 6) void submitCode(v);
              }}
              disabled={busy}
              invalid={!!codeError}
            />

            {codeError && (
              <p className="form-error" role="alert">
                {codeError}
              </p>
            )}

            <p className="checkout-timer" aria-live="polite">
              {expiresIn > 0 ? `O código expira em ${mmss(expiresIn)}` : "O código expirou. Peça um novo código."}
            </p>

            <button className="button button-accent checkout-submit" disabled={busy || code.length !== 6} onClick={() => submitCode(code)}>
              {busy ? "Verificando..." : "Verificar e-mail"}
              <span>→</span>
            </button>

            <div className="checkout-links">
              <button type="button" className="link-button" onClick={resend} disabled={busy || resendIn > 0}>
                {resendIn > 0 ? `Reenviar código em ${resendIn}s` : "Reenviar código"}
              </button>
              <button type="button" className="link-button" onClick={() => setStep("lead")} disabled={busy}>
                Alterar e-mail
              </button>
            </div>
          </div>
        )}

        {step === "verified" && (
          <div className="checkout-step">
            <p className="checkout-ok">✔ E-mail verificado!</p>

            <div className="checkout-summary">
              <ul className="checkout-items">
                {items.map(({ product, quantity }) => (
                  <li key={product.slug}>
                    <span>
                      {quantity}x {product.name}
                    </span>
                    <strong>{formatPrice(product.priceCents * quantity)}</strong>
                  </li>
                ))}
              </ul>
              <div>
                <dt>Total</dt>
                <dd>{formatPrice(totalCents)}</dd>
              </div>
            </div>
            <button
              type="button"
              className="link-button"
              onClick={() => {
                onClose();
                openCart();
              }}
              disabled={busy}
            >
              Alterar itens do carrinho
            </button>

            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}

            {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
              <p className="checkout-demo" role="note">
                <strong>Ambiente de demonstração.</strong> O pagamento está em modo de teste do Mercado Pago: só funciona
                com uma conta e um cartão de teste, e nenhum valor real é cobrado.
              </p>
            )}

            <label className="field">
              <span>CPF (exigido para pagar com Pix)</span>
              <input
                inputMode="numeric"
                autoComplete="off"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(e) => setCpf(maskCpf(e.target.value))}
                aria-invalid={!!cpfError}
              />
              {cpfError && <small className="field-error">{cpfError}</small>}
            </label>
            <button className="button button-accent checkout-submit" disabled={busy} onClick={payWithPix}>
              {busy ? "Gerando Pix..." : "Pagar com Pix"}
              <span>→</span>
            </button>
            <button type="button" className="link-button" disabled={busy} onClick={goToPayment}>
              Prefiro pagar com cartão
            </button>
            <p className="checkout-secure">🔒 Pagamento seguro processado pelo Mercado Pago. Seu CPF não fica guardado.</p>
          </div>
        )}

        {step === "pix" && pix && pixOrder && (
          <div className="checkout-step pix-step">
            <p className="pix-title">Escaneie o QR Code no app do seu banco</p>
            <img className="pix-qr" src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code Pix para pagar o pedido" width={220} height={220} />
            <p className="pix-or">ou copie o código Pix</p>
            <div className="pix-copy">
              <input readOnly value={pix.qrCode} aria-label="Código Pix copia e cola" onFocus={(e) => e.currentTarget.select()} />
              <button type="button" className="button" onClick={copyPix}>
                {copied ? "Copiado!" : "Copiar"}
              </button>
            </div>
            {formError && (
              <p className="form-error" role="alert">
                {formError}
              </p>
            )}
            {pixLeft > 0 ? (
              <p className="pix-wait" role="status">
                <span className="pix-dot" aria-hidden="true" /> Aguardando o pagamento… expira em {mmss(pixLeft)}
              </p>
            ) : (
              <p className="form-error" role="alert">
                Este Pix expirou. Feche e gere um novo.
              </p>
            )}
            <p className="checkout-secure">Assim que o banco confirmar, esta tela atualiza sozinha.</p>
          </div>
        )}

        {step === "paid" && (
          <div className="checkout-step pix-step">
            <p className="checkout-ok">✔ Pagamento confirmado!</p>
            <p>
              Pedido {pixOrder?.number}. Enviamos o PDF da sua agenda para <strong>{maskedEmail || "o seu e-mail"}</strong>.
            </p>
            <button type="button" className="button button-accent checkout-submit" onClick={() => dialogRef.current?.close()}>
              Fechar
            </button>
          </div>
        )}
      </div>
    </dialog>
  );
}
