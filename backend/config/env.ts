import "server-only";
// Acesso centralizado às variáveis de ambiente (RNF04).
// Tudo é lido de forma preguiçosa (getters) para não quebrar o build quando faltam variáveis.

const isProd = () => process.env.NODE_ENV === "production";

function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

function required(name: string, devFallback: string): string {
  const v = read(name);
  if (v) return v;
  if (isProd()) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return devFallback;
}

export const env = {
  get isProd() {
    return isProd();
  },
  get appUrl() {
    return (read("APP_URL") ?? "http://localhost:3000").replace(/\/+$/, "");
  },
  get databaseUrl() {
    return required("DATABASE_URL", "mysql://personalize:personalize@127.0.0.1:3306/personalize");
  },
  get databaseSsl() {
    return read("DATABASE_SSL") === "true";
  },
  get sessionSecret() {
    return required("SESSION_SECRET", "dev-only-session-secret-change-me");
  },
  get otpPepper() {
    return required("OTP_PEPPER", "dev-only-otp-pepper-change-me");
  },
  get adminPassword() {
    return read("ADMIN_PASSWORD");
  },

  // atendente de IA (opcional)
  get anthropicApiKey() {
    return read("ANTHROPIC_API_KEY");
  },
  get assistantModel() {
    return read("ASSISTANT_MODEL") ?? "claude-haiku-5-5";
  },
  /** Teto de respostas por dia (controle de custo). */
  get assistantDailyLimit() {
    const n = Number(read("ASSISTANT_DAILY_LIMIT") ?? "300");
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 300;
  },

  // e-mail
  get mailDriver(): "smtp" | "console" {
    const explicit = read("MAIL_DRIVER");
    if (explicit === "smtp" || explicit === "console") return explicit;
    return read("SMTP_HOST") ? "smtp" : "console";
  },
  get smtpHost() {
    return read("SMTP_HOST");
  },
  get smtpPort() {
    return Number(read("SMTP_PORT") ?? 465);
  },
  get smtpSecure() {
    return (read("SMTP_SECURE") ?? "true") === "true";
  },
  get smtpUser() {
    return read("SMTP_USER");
  },
  get smtpPass() {
    return read("SMTP_PASS");
  },
  get mailFrom() {
    return read("MAIL_FROM") ?? read("SMTP_USER") ?? "Personalize <no-reply@localhost>";
  },

  // Mercado Pago
  get mpAccessToken() {
    return read("MP_ACCESS_TOKEN");
  },
  get mpWebhookSecret() {
    return read("MP_WEBHOOK_SECRET");
  },

  // observabilidade
  get discordWebhookUrl() {
    return read("DISCORD_WEBHOOK_URL");
  },
  get googleServiceAccountJson() {
    return read("GOOGLE_SERVICE_ACCOUNT_JSON");
  },
  get googleClientId() {
    return read("GOOGLE_CLIENT_ID");
  },
  get googleClientSecret() {
    return read("GOOGLE_CLIENT_SECRET");
  },
  get googleRefreshToken() {
    return read("GOOGLE_REFRESH_TOKEN");
  },
  get googleDriveFolderId() {
    return read("GOOGLE_DRIVE_FOLDER_ID");
  },
  get cronSecret() {
    return read("CRON_SECRET");
  },
  get logToDb() {
    return read("LOG_TO_DB") !== "false";
  },
};
