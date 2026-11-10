// Variáveis do ambiente de teste (executam antes de qualquer import da aplicação).
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "mysql://personalize:personalize@127.0.0.1:3306/personalize_test";
process.env.SESSION_SECRET = "test-session-secret";
process.env.OTP_PEPPER = "test-otp-pepper";
process.env.MAIL_DRIVER = "console";
process.env.DISCORD_WEBHOOK_URL = "";
process.env.MP_ACCESS_TOKEN = "TEST-token";
process.env.MP_WEBHOOK_SECRET = "";
process.env.APP_URL = "http://localhost:3000";
(process.env as Record<string, string>).NODE_ENV = "test";
