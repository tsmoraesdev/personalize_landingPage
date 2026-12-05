"use client";

import { useCart } from "@/frontend/features/checkout/CheckoutProvider";

export default function AddToCartButton({
  productSlug,
  className = "button button-accent",
  children,
}: {
  productSlug: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { add } = useCart();
  return (
    <button type="button" className={className} onClick={() => add(productSlug)} data-product={productSlug}>
      {children}
    </button>
  );
}
