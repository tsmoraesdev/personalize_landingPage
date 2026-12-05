-- Carrinho: um pedido passa a ter vários itens (order_items).
-- orders.product_name/product_slug continuam existindo como RESUMO do pedido (listagens, e-mail, Mercado Pago).
-- orders.amount_cents continua sendo o TOTAL (soma dos itens), sempre calculado no servidor.

CREATE TABLE IF NOT EXISTS order_items (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id         INT UNSIGNED NOT NULL,
  product_slug     VARCHAR(80)     NOT NULL,
  product_name     VARCHAR(160)    NOT NULL,
  unit_price_cents INT UNSIGNED    NOT NULL,
  quantity         SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_items_order (order_id),
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Assinatura do carrinho (SHA-1 de "slug:qtd|slug:qtd", ordenado) para reaproveitar pedidos pendentes idênticos.
ALTER TABLE orders ADD COLUMN cart_key CHAR(40) NULL AFTER amount_cents;

-- Pedidos já existentes viram pedidos de 1 item.
INSERT INTO order_items (order_id, product_slug, product_name, unit_price_cents, quantity)
  SELECT id, product_slug, product_name, amount_cents, 1 FROM orders;
UPDATE orders SET cart_key = SHA1(CONCAT(product_slug, ':1'));
