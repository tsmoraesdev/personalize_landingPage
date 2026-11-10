-- Personalize — esquema inicial (MySQL 8 / MariaDB 10.5+)
-- Todas as datas são gravadas em UTC.

CREATE TABLE IF NOT EXISTS leads (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name               VARCHAR(120)  NOT NULL,
  email              VARCHAR(190)  NOT NULL,
  whatsapp           VARCHAR(20)   NOT NULL COMMENT 'somente dígitos, com DDI 55',
  email_verified     TINYINT(1)    NOT NULL DEFAULT 0,
  email_verified_at  DATETIME(3)   NULL,
  created_at         DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at         DATETIME(3)   NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_leads_email (email),
  KEY idx_leads_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Códigos OTP. O código em si NUNCA é gravado: apenas o HMAC (RNF03).
CREATE TABLE IF NOT EXISTS email_verifications (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lead_id         INT UNSIGNED NOT NULL,
  code_hash       CHAR(64)     NOT NULL,
  expires_at      DATETIME(3)  NOT NULL,
  attempts        TINYINT UNSIGNED NOT NULL DEFAULT 0,
  max_attempts    TINYINT UNSIGNED NOT NULL DEFAULT 5,
  used_at         DATETIME(3)  NULL,
  invalidated_at  DATETIME(3)  NULL,
  created_at      DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_ev_lead (lead_id, created_at),
  CONSTRAINT fk_ev_lead FOREIGN KEY (lead_id) REFERENCES leads (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS orders (
  id                         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_id                  CHAR(36)     NOT NULL COMMENT 'UUID usado em URLs e como external_reference do Mercado Pago',
  lead_id                    INT UNSIGNED NOT NULL,
  product_slug               VARCHAR(80)  NOT NULL,
  product_name               VARCHAR(160) NOT NULL,
  amount_cents               INT UNSIGNED NOT NULL,
  status                     ENUM('PENDENTE','PAGO','CANCELADO') NOT NULL DEFAULT 'PENDENTE',
  mp_preference_id           VARCHAR(80)  NULL,
  mp_init_point              VARCHAR(500) NULL,
  paid_at                    DATETIME(3)  NULL,
  confirmation_email_sent_at DATETIME(3)  NULL,
  created_at                 DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at                 DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_public_id (public_id),
  KEY idx_orders_lead (lead_id),
  KEY idx_orders_status (status, created_at),
  CONSTRAINT fk_orders_lead FOREIGN KEY (lead_id) REFERENCES leads (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Pagamentos conhecidos do Mercado Pago (um pedido pode ter várias tentativas).
CREATE TABLE IF NOT EXISTS payments (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id       INT UNSIGNED NOT NULL,
  mp_payment_id  VARCHAR(40)  NOT NULL,
  status         VARCHAR(40)  NOT NULL,
  status_detail  VARCHAR(80)  NULL,
  amount_cents   INT UNSIGNED NOT NULL,
  payment_method VARCHAR(40)  NULL,
  created_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at     DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_payments_mp (mp_payment_id),
  KEY idx_payments_order (order_id),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Idempotência do webhook (RN07): cada notificação (pagamento + status) é registrada uma vez.
CREATE TABLE IF NOT EXISTS webhook_events (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_key     VARCHAR(120) NOT NULL,
  provider      VARCHAR(30)  NOT NULL DEFAULT 'mercadopago',
  payload       JSON         NULL,
  received_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  processed_at  DATETIME(3)  NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_webhook_event_key (event_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Logs estruturados (observabilidade). exported_at marca o que já foi enviado ao Google Drive.
CREATE TABLE IF NOT EXISTS event_logs (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  level        ENUM('debug','info','warn','error') NOT NULL,
  event        VARCHAR(80)  NOT NULL,
  message      VARCHAR(500) NOT NULL,
  context      JSON         NULL,
  created_at   DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  exported_at  DATETIME(3)  NULL,
  PRIMARY KEY (id),
  KEY idx_logs_created (created_at),
  KEY idx_logs_export (exported_at, id),
  KEY idx_logs_level (level, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
