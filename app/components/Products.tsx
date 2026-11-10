import Reveal from "./Reveal";
import { products } from "../data/products";
import { formatPrice, whatsappProductLink } from "../lib/config";

export default function Products() {
  return (
    <section className="products-section" id="produtos">
      <Reveal className="products-heading">
        <span className="hero-overline">ESCOLHA O SEU</span>
        <h2>
          Cada agenda,
          <br />
          <em>feita pra você.</em>
        </h2>
      </Reveal>

      <div className="products-grid">
        {products.map((product) => (
          <Reveal className="product-reveal" key={product.slug}>
            <article className="product-card">
              <img src={product.image} alt={product.name} />

              <div className="product-body">
                <h3>{product.name}</h3>
                <p>{product.description}</p>

                <ul>
                  {product.benefits.map((benefit) => (
                    <li key={benefit}>{benefit}</li>
                  ))}
                </ul>

                <div className="product-price">
                  <strong>{formatPrice(product.priceCents)}</strong>
                </div>

                <div className="product-actions">
                  {/* Passo seguinte: este botão abre o cadastro → OTP → pagamento */}
                  <a
                    className="button button-accent"
                    href={`#pedido`}
                    data-product={product.slug}
                  >
                    Comprar agora
                    <span>→</span>
                  </a>

                  <a
                    className="product-whatsapp"
                    href={whatsappProductLink(product.name)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Tirar dúvidas no WhatsApp ↗
                  </a>
                </div>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
