import Reveal from "./Reveal";
import BuyButton from "./checkout/BuyButton";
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
            <article className="product-card" data-view-track="visualizou_produto" data-product={product.slug}>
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
                  <BuyButton productSlug={product.slug}>
                    Comprar agora
                    <span>→</span>
                  </BuyButton>

                  <a
                    className="product-whatsapp"
                    href={whatsappProductLink(product.name)}
                    target="_blank"
                    rel="noreferrer"
                    data-track="clicou_whatsapp"
                    data-product={product.slug}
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
