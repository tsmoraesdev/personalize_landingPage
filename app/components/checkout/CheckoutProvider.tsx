"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import CheckoutModal from "./CheckoutModal";

type CheckoutContextValue = { open: (productSlug: string) => void };

const CheckoutContext = createContext<CheckoutContextValue | null>(null);

export function useCheckout(): CheckoutContextValue {
  const ctx = useContext(CheckoutContext);
  if (!ctx) throw new Error("useCheckout precisa estar dentro de <CheckoutProvider>");
  return ctx;
}

export default function CheckoutProvider({ children }: { children: React.ReactNode }) {
  const [productSlug, setProductSlug] = useState<string | null>(null);

  const open = useCallback((slug: string) => setProductSlug(slug), []);
  const value = useMemo(() => ({ open }), [open]);

  return (
    <CheckoutContext.Provider value={value}>
      {children}
      {productSlug && <CheckoutModal productSlug={productSlug} onClose={() => setProductSlug(null)} />}
    </CheckoutContext.Provider>
  );
}
