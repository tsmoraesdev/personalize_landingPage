import { describe, expect, it } from "vitest";
import { maskEmail, normalizeWhatsapp, validateLead, validateOtpCode } from "@/app/lib/validation";

describe("validação de lead (RF04)", () => {
  const valid = { name: "  Maria   Souza ", email: " Maria@Example.COM ", whatsapp: "(92) 99999-9999" };

  it("aceita e normaliza dados válidos", () => {
    const r = validateLead(valid);
    expect(r).toEqual({ ok: true, value: { name: "Maria Souza", email: "maria@example.com", whatsapp: "5592999999999" } });
  });

  it("rejeita campos vazios", () => {
    const r = validateLead({});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["email", "name", "whatsapp"]);
  });

  it.each(["abc", "a@b", "a@@b.com", "a b@c.com", "a..b@c.com", "@c.com"])("rejeita e-mail inválido %s", (email) => {
    expect(validateLead({ ...valid, email }).ok).toBe(false);
  });

  it.each(["123", "(00) 99999-9999", "9999-9999", "(92) 89999-9999", "abc"])("rejeita telefone inválido %s", (whatsapp) => {
    expect(validateLead({ ...valid, whatsapp }).ok).toBe(false);
  });

  it("rejeita nome com HTML ou curto demais", () => {
    expect(validateLead({ ...valid, name: "<script>" }).ok).toBe(false);
    expect(validateLead({ ...valid, name: "A" }).ok).toBe(false);
  });

  it("ignora tipos inesperados em vez de quebrar", () => {
    expect(validateLead(null).ok).toBe(false);
    expect(validateLead({ name: 1, email: {}, whatsapp: [] }).ok).toBe(false);
  });
});

describe("telefone", () => {
  it("aceita com e sem DDI e fixo", () => {
    expect(normalizeWhatsapp("92 99999-9999")).toBe("5592999999999");
    expect(normalizeWhatsapp("+55 92 99999-9999")).toBe("5592999999999");
    expect(normalizeWhatsapp("(92) 3533-1234")).toBe("559235331234");
  });
});

describe("código OTP", () => {
  it("exige 6 dígitos", () => {
    expect(validateOtpCode({ code: "583 921" })).toEqual({ ok: true, value: { code: "583921" } });
    expect(validateOtpCode({ code: "12345" }).ok).toBe(false);
    expect(validateOtpCode({ code: "abcdef" }).ok).toBe(false);
  });
});

describe("máscara de e-mail", () => {
  it("esconde o usuário", () => expect(maskEmail("joao@gmail.com")).toBe("j***@gmail.com"));
});
