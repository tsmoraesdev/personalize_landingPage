"use client";

import { useEffect, useRef, useState } from "react";
import { products } from "../../data/products";
import { formatPrice } from "../../lib/config";
import { track } from "../../lib/analytics";
import { ApiError, api } from "../../lib/client/api";
import { formatWhatsapp, validateLead, type FieldErrors } from "../../lib/validation";

type Step = "lead" | "received";

/** Máscara enquanto digita: (92) 99999-9999 */
function maskPhone(value: string): string {
  const d = value.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export default function CheckoutModal({ productSlug, onClose }: { productSlug: string; onClose: () => void }) {
  const product = products.find((p) => p.slug === productSlug);
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [step, setStep] = useState<Step>("lead");
  const [form, setForm] = useState({ name: "", email: "", whatsapp: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedPhone, setSavedPhone] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  if (!product) return null;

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
      track("enviou_formulario", { product: productSlug });
      setSavedPhone(parsed.value.whatsapp);
      setStep("received");
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      else setFormError(err instanceof ApiError ? err.message : "Algo deu errado. Tente novamente.");
    } finally {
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
          <span className="hero-overline">SEU PEDIDO</span>
          <h2 id="checkout-title">{product.name}</h2>
          <p className="checkout-price">{formatPrice(product.priceCents)}</p>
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

            <button className="button button-accent checkout-submit" disabled={busy}>
              {busy ? "Enviando..." : "Continuar"}
              <span>→</span>
            </button>
          </form>
        )}

        {step === "received" && (
          <div className="checkout-done">
            <p>
              Obrigado, <strong>{form.name.split(" ")[0]}</strong>! Registramos seus dados ({formatWhatsapp(savedPhone)}).
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}
