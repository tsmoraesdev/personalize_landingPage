"use client";

import { useRef } from "react";

/** Seis caixas para o código OTP, com avanço automático, backspace e suporte a colar. */
export default function OtpInput({
  value,
  onChange,
  disabled,
  invalid,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  const focus = (i: number) => refs.current[Math.max(0, Math.min(5, i))]?.focus();

  function setDigit(i: number, raw: string) {
    const clean = raw.replace(/\D/g, "");
    if (!clean) {
      onChange(value.slice(0, i) + value.slice(i + 1));
      return;
    }
    // Várias digitações de uma vez (ex.: preenchimento automático do SMS/e-mail)
    const next = (value.slice(0, i) + clean).slice(0, 6);
    onChange(next);
    focus(Math.min(5, i + clean.length));
  }

  return (
    <div
      className="otp-boxes"
      role="group"
      aria-label="Código de verificação de 6 dígitos"
      onPaste={(e) => {
        const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
        if (pasted) {
          e.preventDefault();
          onChange(pasted);
          focus(pasted.length >= 6 ? 5 : pasted.length);
        }
      }}
    >
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          className="otp-box"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          maxLength={6}
          value={d}
          disabled={disabled}
          aria-label={`Dígito ${i + 1}`}
          aria-invalid={invalid}
          onChange={(e) => setDigit(i, e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !digits[i]) {
              e.preventDefault();
              onChange(value.slice(0, Math.max(0, i - 1)));
              focus(i - 1);
            } else if (e.key === "ArrowLeft") focus(i - 1);
            else if (e.key === "ArrowRight") focus(i + 1);
          }}
          onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  );
}
