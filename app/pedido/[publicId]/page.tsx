import type { Metadata } from "next";
import OrderStatus from "@/frontend/features/order/OrderStatus";

export const metadata: Metadata = {
  title: "Seu pedido | Personalize",
  robots: { index: false, follow: false },
};

export default async function OrderPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  return (
    <main className="order-page">
      <OrderStatus publicId={publicId} />
    </main>
  );
}
