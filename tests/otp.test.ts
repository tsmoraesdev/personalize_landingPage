import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { query } from "@/backend/infra/db";
import { getLeadById } from "@/backend/services/leads";
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  generateOtp,
  hashOtp,
  sendOtp,
  verifyOtp,
} from "@/backend/services/otp";
import { closeDb, createLead, installFakeMailer, lastOtpCode, resetDb, sentMails } from "@/tests/helpers";

const T0 = new Date("2026-01-01T12:00:00.000Z");
const after = (ms: number) => new Date(T0.getTime() + ms);

let failMail = false;

beforeEach(async () => {
  failMail = false;
  await resetDb();
  installFakeMailer({ failNext: () => failMail });
});
afterAll(closeDb);

async function code(leadId: number, now = T0) {
  await sendOtp(leadId, now);
  return lastOtpCode();
}

const wrong = (c: string) => (c === "000000" ? "111111" : "000000");

describe("geração e armazenamento do OTP (RF05, RNF03)", () => {
  it("gera sempre 6 dígitos numéricos", () => {
    for (let i = 0; i < 500; i++) expect(generateOtp()).toMatch(/^\d{6}$/);
  });

  it("envia o código por e-mail para o endereço do lead (RF06)", async () => {
    const lead = await createLead();
    await sendOtp(lead.id, T0);
    expect(sentMails).toHaveLength(1);
    expect(sentMails[0].to).toBe("maria@example.com");
    expect(sentMails[0].text).toContain("5 minutos");
  });

  it("não grava o código em texto puro, apenas o HMAC", async () => {
    const lead = await createLead();
    const c = await code(lead.id);
    const [row] = await query<{ code_hash: string }>("SELECT code_hash FROM email_verifications");
    expect(row.code_hash).not.toContain(c);
    expect(row.code_hash).toBe(hashOtp(lead.id, c));
    expect(row.code_hash).toHaveLength(64);
  });
});

describe("verificação (RF11, RN01)", () => {
  it("OTP válido marca email_verificado = true", async () => {
    const lead = await createLead();
    expect((await getLeadById(lead.id))?.email_verified).toBe(false);
    const c = await code(lead.id);
    await verifyOtp(lead.id, c, after(30_000));
    expect((await getLeadById(lead.id))?.email_verified).toBe(true);
  });

  it("OTP incorreto é rejeitado e informa tentativas restantes", async () => {
    const lead = await createLead();
    const c = await code(lead.id);
    await expect(verifyOtp(lead.id, wrong(c), after(1000))).rejects.toMatchObject({
      code: "CODE_INVALID",
      details: { remainingAttempts: OTP_MAX_ATTEMPTS - 1 },
    });
    expect((await getLeadById(lead.id))?.email_verified).toBe(false);
  });

  it("OTP expirado é rejeitado (RF07/RN02) mesmo estando correto", async () => {
    const lead = await createLead();
    const c = await code(lead.id);
    await expect(verifyOtp(lead.id, c, after(OTP_TTL_MS + 1))).rejects.toMatchObject({ code: "CODE_EXPIRED" });
    expect((await getLeadById(lead.id))?.email_verified).toBe(false);
  });

  it("OTP é válido até o último instante antes de expirar", async () => {
    const lead = await createLead();
    const c = await code(lead.id);
    await verifyOtp(lead.id, c, after(OTP_TTL_MS - 1));
    expect((await getLeadById(lead.id))?.email_verified).toBe(true);
  });

  it("OTP já utilizado não pode ser reutilizado (RF09/RN03)", async () => {
    const lead = await createLead();
    const c = await code(lead.id);
    await verifyOtp(lead.id, c, after(1000));

    // quem reaproveita o código (ex.: um novo cadastro com o mesmo e-mail) volta a não verificado
    await createLead();
    await expect(verifyOtp(lead.id, c, after(2000))).rejects.toMatchObject({ code: "CODE_NOT_FOUND" });
    expect((await getLeadById(lead.id))?.email_verified).toBe(false);
  });

  it("limite de tentativas invalida o código, mesmo que depois acerte (RF08/RN04)", async () => {
    const lead = await createLead();
    const c = await code(lead.id);

    for (let i = 1; i < OTP_MAX_ATTEMPTS; i++) {
      await expect(verifyOtp(lead.id, wrong(c), after(i * 1000))).rejects.toMatchObject({ code: "CODE_INVALID" });
    }
    await expect(verifyOtp(lead.id, wrong(c), after(9000))).rejects.toMatchObject({ code: "ATTEMPTS_EXCEEDED" });

    // o código correto já não funciona
    await expect(verifyOtp(lead.id, c, after(10_000))).rejects.toMatchObject({ code: "CODE_NOT_FOUND" });
    expect((await getLeadById(lead.id))?.email_verified).toBe(false);
  });

  it("sem código solicitado, a verificação falha", async () => {
    const lead = await createLead();
    await expect(verifyOtp(lead.id, "123456", T0)).rejects.toMatchObject({ code: "CODE_NOT_FOUND" });
  });
});

describe("reenvio (RF10, RN05)", () => {
  it("novo código invalida o anterior e inicia nova validade", async () => {
    const lead = await createLead();
    const first = await code(lead.id);
    const resendAt = after(OTP_RESEND_COOLDOWN_MS + 1000);
    const second = await code(lead.id, resendAt);

    if (first !== second) {
      await expect(verifyOtp(lead.id, first, after(OTP_RESEND_COOLDOWN_MS + 2000))).rejects.toMatchObject({ code: "CODE_INVALID" });
    }
    // a validade do novo código conta a partir do reenvio
    await verifyOtp(lead.id, second, new Date(resendAt.getTime() + OTP_TTL_MS - 1000));
    expect((await getLeadById(lead.id))?.email_verified).toBe(true);

    const rows = await query<{ invalidated_at: Date | null; used_at: Date | null }>(
      "SELECT invalidated_at, used_at FROM email_verifications ORDER BY id",
    );
    expect(rows[0].invalidated_at).not.toBeNull();
    expect(rows[1].used_at).not.toBeNull();
  });

  it("bloqueia reenvio durante o cooldown", async () => {
    const lead = await createLead();
    await sendOtp(lead.id, T0);
    await expect(sendOtp(lead.id, after(10_000))).rejects.toMatchObject({ code: "RESEND_TOO_SOON", status: 429 });
    expect(sentMails).toHaveLength(1);
  });

  it("limita a quantidade de códigos por hora", async () => {
    const lead = await createLead();
    for (let i = 0; i < 5; i++) await sendOtp(lead.id, after(i * (OTP_RESEND_COOLDOWN_MS + 1000)));
    await expect(sendOtp(lead.id, after(5 * (OTP_RESEND_COOLDOWN_MS + 1000)))).rejects.toMatchObject({ code: "TOO_MANY_CODES" });
  });

  it("se o e-mail falhar, o erro é informado e nenhum código fica pendente", async () => {
    const lead = await createLead();
    failMail = true;
    await expect(sendOtp(lead.id, T0)).rejects.toThrow();
    const rows = await query("SELECT id FROM email_verifications");
    expect(rows).toHaveLength(0);
  });
});

describe("novo cadastro com o mesmo e-mail (RN01)", () => {
  it("volta a exigir verificação", async () => {
    const lead = await createLead();
    await verifyOtp(lead.id, await code(lead.id), after(1000));
    expect((await getLeadById(lead.id))?.email_verified).toBe(true);

    const again = await createLead({ name: "Outra Pessoa" });
    expect(again.id).toBe(lead.id);
    expect(again.name).toBe("Outra Pessoa");
    expect(again.email_verified).toBe(false);
  });
});
