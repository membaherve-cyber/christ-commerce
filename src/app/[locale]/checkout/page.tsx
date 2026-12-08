import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout-form";
import { asLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getSessionCustomer } from "@/lib/customer-auth";
import { listDeliveryZones, PAYMENT_METHODS } from "@/lib/orders";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return { title: getDictionary(asLocale((await params).locale)).checkout.title, robots: { index: false, follow: false } };
}

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = asLocale((await params).locale);
  const dict = getDictionary(locale);
  const [zones, customer] = await Promise.all([listDeliveryZones(locale), getSessionCustomer().catch(() => null)]);
  const methods = (Object.keys(PAYMENT_METHODS) as Array<keyof typeof PAYMENT_METHODS>).map((id) => ({ id, enabled: PAYMENT_METHODS[id].enabled }));
  return (
    <div className="container-site pb-20 pt-6 md:pt-8">
      <h1 className="font-display text-4xl font-medium md:text-5xl">{dict.checkout.title}</h1>
      <div className="mt-10">
        <CheckoutForm
          locale={locale}
          dict={dict}
          zones={zones}
          methods={methods}
          initial={
            customer
              ? { name: customer.name, phone: customer.phone, email: customer.email, city: customer.city, address: customer.address }
              : null
          }
        />
      </div>
    </div>
  );
}
