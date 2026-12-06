import Reveal from "@/frontend/components/Reveal";
import ScrubText from "@/frontend/components/ScrubText";
import AddToCartButton from "@/frontend/features/checkout/AddToCartButton";
import { products } from "@/shared/catalog";
import { formatPrice } from "@/shared/format";
import { whatsappCustomLink } from "@/shared/site";

export default function Products() {
  return (
    <section className="products-section" id="produtos">
      <Reveal className="products-heading">
        <span className="hero-overline">Escolha o seu</span>
        <ScrubText lines={[[{ text: "Cada agenda," }], [{ text: "feita pra você.", em: true }]]} />
      </Reveal>

      <div className="products-grid">
        {products.map((product) => (
          <Reveal className="product-reveal" key={product.slug}>
            <article className="product-card" data-tilt data-view-track="visualizou_produto" data-product={product.slug}>
              <img src={product.image} alt={product.name} />
              <i className="tilt-glare" aria-hidden="true" />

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
                  <AddToCartButton productSlug={product.slug}>
                    Adicionar ao carrinho
                    <span>+</span>
                  </AddToCartButton>

                  <a
                    className="product-whatsapp"
                    href={whatsappCustomLink()}
                    target="_blank"
                    rel="noreferrer"
                    data-track="clicou_whatsapp"
                    data-product={product.slug}
                  >
                    Quer personalizar de um jeito específico? ↗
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
