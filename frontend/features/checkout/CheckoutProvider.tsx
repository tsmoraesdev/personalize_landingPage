"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { products } from "@/shared/catalog";
import { track } from "@/frontend/lib/analytics";
import CartDrawer from "@/frontend/features/checkout/CartDrawer";
import CheckoutModal from "@/frontend/features/checkout/CheckoutModal";

export type CartLine = { slug: string; quantity: number };

const STORAGE_KEY = "pz_cart_v1";
export const MAX_QTY = 10;
const MAX_LINES = 10;

type ShopContextValue = {
  lines: CartLine[];
  /** total de unidades no carrinho */
  count: number;
  /** total em centavos (apenas exibição — o servidor recalcula o valor real) */
  totalCents: number;
  add: (slug: string, quantity?: number, opts?: { silent?: boolean }) => void;
  setQuantity: (slug: string, quantity: number) => void;
  remove: (slug: string) => void;
  clear: () => void;
  openCart: () => void;
  closeCart: () => void;
  /** abre o checkout (dados → código por e-mail → pagamento) com o carrinho atual */
  startCheckout: () => void;
};

const ShopContext = createContext<ShopContextValue | null>(null);

export function useCart(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useCart precisa estar dentro de <CheckoutProvider>");
  return ctx;
}

/** Compatibilidade: `open(slug)` = "Comprar agora" (adiciona ao carrinho e já abre o checkout). */
export function useCheckout() {
  const cart = useCart();
  return useMemo(
    () => ({
      open: (slug: string) => {
        cart.add(slug, 1, { silent: true });
        cart.startCheckout();
      },
    }),
    [cart],
  );
}

function sanitize(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const out: CartLine[] = [];
  for (const item of raw) {
    const slug = (item as CartLine)?.slug;
    const qty = Number((item as CartLine)?.quantity);
    if (typeof slug !== "string" || !products.some((p) => p.slug === slug)) continue;
    if (!Number.isInteger(qty) || qty < 1) continue;
    if (out.some((l) => l.slug === slug)) continue;
    out.push({ slug, quantity: Math.min(qty, MAX_QTY) });
  }
  return out.slice(0, MAX_LINES);
}

export default function CheckoutProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // carrega o carrinho salvo no navegador (e acompanha mudanças feitas em outra aba)
  useEffect(() => {
    const load = () => {
      try {
        setLines(sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")));
      } catch {
        setLines([]);
      }
    };
    // lê o localStorage depois da montagem (evita diferença entre servidor e navegador na hidratação)
    const timer = setTimeout(() => {
      load();
      setHydrated(true);
    }, 0);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) load();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // armazenamento indisponível (aba privada etc.): o carrinho continua funcionando em memória
    }
  }, [lines, hydrated]);

  const add = useCallback((slug: string, quantity = 1, opts?: { silent?: boolean }) => {
    const product = products.find((p) => p.slug === slug);
    if (!product) return;
    setLines((prev) => {
      const existing = prev.find((l) => l.slug === slug);
      if (existing) {
        return prev.map((l) => (l.slug === slug ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + quantity) } : l));
      }
      if (prev.length >= MAX_LINES) return prev;
      return [...prev, { slug, quantity: Math.min(MAX_QTY, quantity) }];
    });
    if (!opts?.silent) {
      track("adicionou_ao_carrinho", { product: slug, value: product.priceCents / 100 });
      setCartOpen(true);
    }
  }, []);

  const setQuantity = useCallback((slug: string, quantity: number) => {
    setLines((prev) =>
      quantity < 1
        ? prev.filter((l) => l.slug !== slug)
        : prev.map((l) => (l.slug === slug ? { ...l, quantity: Math.min(MAX_QTY, quantity) } : l)),
    );
  }, []);

  const remove = useCallback((slug: string) => setLines((prev) => prev.filter((l) => l.slug !== slug)), []);
  const clear = useCallback(() => setLines([]), []);
  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const startCheckout = useCallback(() => {
    setCartOpen(false);
    setCheckoutOpen(true);
  }, []);

  const value = useMemo<ShopContextValue>(() => {
    let count = 0;
    let totalCents = 0;
    for (const l of lines) {
      const p = products.find((x) => x.slug === l.slug);
      count += l.quantity;
      totalCents += (p?.priceCents ?? 0) * l.quantity;
    }
    return { lines, count, totalCents, add, setQuantity, remove, clear, openCart, closeCart, startCheckout };
  }, [lines, add, setQuantity, remove, clear, openCart, closeCart, startCheckout]);

  return (
    <ShopContext.Provider value={value}>
      {children}
      {cartOpen && <CartDrawer onClose={closeCart} />}
      {checkoutOpen && lines.length > 0 && <CheckoutModal onClose={() => setCheckoutOpen(false)} />}
    </ShopContext.Provider>
  );
}
