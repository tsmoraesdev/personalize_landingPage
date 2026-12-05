import { execute, queryOne, query } from "@/backend/infra/db";
import { AppError } from "@/backend/infra/errors";
import { logger } from "@/backend/infra/logger";
import { maskEmail, type LeadInput } from "@/shared/validation";
import type { Lead } from "@/shared/types";

type LeadRow = Omit<Lead, "email_verified"> & { email_verified: number };

const toLead = (row: LeadRow): Lead => ({ ...row, email_verified: row.email_verified === 1 });

const COLUMNS = "id, name, email, whatsapp, email_verified, email_verified_at, created_at";

export async function getLeadById(id: number): Promise<Lead | null> {
  const row = await queryOne<LeadRow>(`SELECT ${COLUMNS} FROM leads WHERE id = ?`, [id]);
  return row ? toLead(row) : null;
}

export async function requireLead(id: number): Promise<Lead> {
  const lead = await getLeadById(id);
  if (!lead) throw new AppError(401, "NO_SESSION", "Sua sessão expirou. Preencha seus dados novamente.");
  return lead;
}

/**
 * Cadastra (ou atualiza) um lead pelo e-mail (RF03).
 * Sempre que alguém preenche o formulário o e-mail volta a "não verificado": quem digita o e-mail
 * de outra pessoa não consegue herdar uma verificação antiga (RN01).
 */
export async function upsertLead(input: LeadInput): Promise<{ lead: Lead; created: boolean }> {
  const result = await execute(
    `INSERT INTO leads (name, email, whatsapp) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE name = ?, whatsapp = ?, email_verified = 0, email_verified_at = NULL, id = LAST_INSERT_ID(id)`,
    [input.name, input.email, input.whatsapp, input.name, input.whatsapp],
  );
  const lead = await getLeadById(result.insertId);
  if (!lead) throw new AppError(500, "LEAD_NOT_FOUND", "Não foi possível registrar seus dados.");
  const created = result.affectedRows === 1;
  await logger.info("lead.upsert", created ? "Novo lead cadastrado" : "Lead existente atualizado", {
    leadId: lead.id,
    email: maskEmail(lead.email),
  });
  return { lead, created };
}

export async function listLeads(limit = 200): Promise<Lead[]> {
  const rows = await query<LeadRow>(`SELECT ${COLUMNS} FROM leads ORDER BY created_at DESC, id DESC LIMIT ?`, [limit]);
  return rows.map(toLead);
}
