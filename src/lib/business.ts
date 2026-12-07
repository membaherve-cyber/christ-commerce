/** Verified business information supplied by management (authoritative). Never invent address or hours. */
export const BUSINESS = {
  brand: "CHRIST COMMERCE",
  contactName: "Francine Djomou",
  contactRole: { fr: "Gérante", en: "Business Manager" },
  email: "djomounzeutchefrancineida@yahoo.com",
  phone: "+237 691 167 794",
  whatsappDigits: "237691167794",
  city: "Douala",
  country: { fr: "Cameroun", en: "Cameroon" },
  currency: "XAF",
  returnDays: 3,
} as const;

export const WHATSAPP_TEMPLATES = {
  general: {
    fr: "Bonjour CHRIST COMMERCE, j'aimerais avoir des informations.",
    en: "Hello CHRIST COMMERCE, I would like some information.",
  },
  product: {
    fr: "Bonjour CHRIST COMMERCE, je suis intéressé(e) par : {product}{variant} (réf. {sku}, prix affiché {price}). {url}",
    en: "Hello CHRIST COMMERCE, I am interested in: {product}{variant} (ref. {sku}, listed price {price}). {url}",
  },
  order: {
    fr: "Bonjour CHRIST COMMERCE, je souhaite commander :\n\n{items}\n\nSous-total : {subtotal}\n\nMerci de me confirmer la disponibilité, les frais de livraison et le mode de paiement.",
    en: "Hello CHRIST COMMERCE, I would like to order:\n\n{items}\n\nSubtotal: {subtotal}\n\nPlease confirm availability, delivery fees and the payment method.",
  },
  wholesale: {
    fr: "Bonjour CHRIST COMMERCE, je souhaite acheter en gros. Pouvez-vous m'indiquer vos conditions et vos prix de gros ?",
    en: "Hello CHRIST COMMERCE, I would like to buy wholesale. Could you share your wholesale terms and prices?",
  },
} as const;

export function whatsappUrl(message?: string): string {
  return `https://wa.me/${BUSINESS.whatsappDigits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}
