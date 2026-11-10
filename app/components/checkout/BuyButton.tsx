"use client";

import { useCheckout } from "./CheckoutProvider";

export default function BuyButton({
  productSlug,
  className = "button button-accent",
  children,
}: {
  productSlug: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { open } = useCheckout();
  return (
    <button type="button" className={className} onClick={() => open(productSlug)} data-product={productSlug}>
      {children}
    </button>
  );
}
