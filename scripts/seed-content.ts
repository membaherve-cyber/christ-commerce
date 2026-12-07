import { eq, sql } from "drizzle-orm";
import { db } from "../src/db";
import { contentPages, deliveryZones, faqs, homepageSections } from "../src/db/schema";

const PAGES = [
  {
    slug: "a-propos",
    titleFr: "À propos",
    titleEn: "About us",
    seoDescriptionFr: "CHRIST COMMERCE, vente en gros et au détail de mode et d'accessoires à Douala.",
    seoDescriptionEn: "CHRIST COMMERCE, wholesale and retail fashion and accessories in Douala.",
    bodyFr: `CHRIST COMMERCE est une entreprise de vente au détail et de commerce général basée à Douala, au Cameroun. Nous proposons, en gros et au détail, des vêtements, des chaussures, des bijoux, des montres, des perruques et des accessoires de mode.

## Notre engagement
La qualité, pas la quantité. Chaque pièce est sélectionnée avec soin, et chaque cliente, chaque client, bénéficie d'un service personnalisé et de confiance.

## Ce que nous proposons
- Vêtements pour femme, homme et enfant
- Chaussures pour femme, homme et enfant
- Bijoux et montres
- Perruques, tissages et extensions
- Sacs à main et accessoires de mode`,
    bodyEn: `CHRIST COMMERCE is a retail and general trading business based in Douala, Cameroon. We sell clothing, shoes, jewellery, watches, wigs and fashion accessories, wholesale and retail.

## Our commitment
Quality, not quantity. Every piece is carefully selected, and every customer receives personal, trustworthy service.

## What we offer
- Clothing for women, men and children
- Shoes for women, men and children
- Jewellery and watches
- Wigs, bundles and extensions
- Handbags and fashion accessories`,
  },
  {
    slug: "livraison",
    titleFr: "Livraison",
    titleEn: "Delivery",
    seoDescriptionFr: "Livraison CHRIST COMMERCE à Douala et partout au Cameroun.",
    seoDescriptionEn: "CHRIST COMMERCE delivery in Douala and across Cameroon.",
    bodyFr: `CHRIST COMMERCE livre ses commandes à Douala et dans tout le Cameroun.

## Frais et délais
Les frais et délais dépendent de votre ville. Notre équipe vous les communique et les confirme avant l'expédition de votre commande.

## Suivi de commande
Pour toute question sur votre commande, écrivez-nous sur WhatsApp en indiquant votre nom et votre numéro de téléphone.

## Réception
Merci de vérifier votre colis à la réception et de nous signaler rapidement tout problème.`,
    bodyEn: `CHRIST COMMERCE delivers orders in Douala and across Cameroon.

## Fees and timing
Fees and timing depend on your city. Our team shares and confirms them before your order is dispatched.

## Order tracking
For any question about your order, message us on WhatsApp with your name and phone number.

## Receiving your order
Please check your parcel on delivery and let us know promptly about any issue.`,
  },
  {
    slug: "retours",
    titleFr: "Retours & échanges",
    titleEn: "Returns & exchanges",
    seoDescriptionFr: "Retours et échanges sous 3 jours pour les vêtements dont la taille ne convient pas.",
    seoDescriptionEn: "Returns and exchanges within 3 days for clothing in an unsuitable size.",
    bodyFr: `Une taille qui ne convient pas ? Vous pouvez demander un retour ou un échange pour les vêtements dont la taille ne convient pas, dans un délai de **3 jours** après la réception de votre commande.

## Conditions
- L'article doit être non porté, non lavé, dans son état d'origine, avec ses étiquettes.
- La demande doit être faite dans les 3 jours suivant la réception.
- Chaque demande est examinée par notre équipe : un retour n'est pas accepté automatiquement.

## Échange ou remboursement
Après examen de l'article, notre équipe vous propose un échange (autre taille selon disponibilité) ou un remboursement.

## Faire une demande
Contactez-nous sur WhatsApp avec votre nom, la date de votre commande, l'article concerné et la raison du retour.`,
    bodyEn: `Wrong size? You can request a return or exchange for clothing in an unsuitable size within **3 days** of receiving your order.

## Conditions
- The item must be unworn, unwashed, in its original condition, with its tags.
- The request must be made within 3 days of delivery.
- Every request is reviewed by our team: returns are not approved automatically.

## Exchange or refund
After inspecting the item, our team offers an exchange (another size, subject to availability) or a refund.

## How to request a return
Message us on WhatsApp with your name, your order date, the item and the reason for the return.`,
  },
  {
    slug: "conditions-generales",
    titleFr: "Conditions générales",
    titleEn: "Terms & conditions",
    bodyFr: `Les présentes conditions encadrent les commandes passées auprès de CHRIST COMMERCE, Douala (Cameroun).

## Produits et prix
Les prix sont affichés en francs CFA (XAF). Les photos et descriptions sont aussi fidèles que possible. Les produits sont proposés dans la limite des stocks disponibles.

## Commandes
Une commande est confirmée après validation par notre équipe : disponibilité, frais de livraison et mode de paiement.

## Paiement et livraison
Les modalités de paiement et de livraison vous sont communiquées lors de la confirmation de votre commande.

## Retours
Les conditions de retour sont décrites sur notre page Retours & échanges.`,
    bodyEn: `These terms govern orders placed with CHRIST COMMERCE, Douala (Cameroon).

## Products and prices
Prices are shown in CFA francs (XAF). Photos and descriptions are as accurate as possible. Products are offered while stocks last.

## Orders
An order is confirmed once validated by our team: availability, delivery fees and payment method.

## Payment and delivery
Payment and delivery terms are shared with you when your order is confirmed.

## Returns
Return terms are described on our Returns & exchanges page.`,
  },
  {
    slug: "confidentialite",
    titleFr: "Politique de confidentialité",
    titleEn: "Privacy policy",
    bodyFr: `CHRIST COMMERCE respecte la confidentialité de vos données.

## Données collectées
Lorsque vous passez commande ou vous inscrivez à notre lettre d'information, nous pouvons recueillir votre nom, votre numéro de téléphone ou WhatsApp, votre adresse e-mail et votre adresse de livraison.

## Utilisation et partage
Ces informations servent uniquement à traiter vos commandes, à vous livrer et, si vous l'avez demandé, à vous envoyer nos nouveautés. Elles ne sont ni vendues ni louées.

## Données sur votre appareil
Votre panier et vos favoris sont enregistrés localement dans votre navigateur.

## Vos droits
Vous pouvez demander l'accès, la correction ou la suppression de vos données, ou vous désinscrire de la lettre d'information, en nous contactant par e-mail ou sur WhatsApp.`,
    bodyEn: `CHRIST COMMERCE respects the privacy of your data.

## Data we collect
When you place an order or subscribe to our newsletter, we may collect your name, phone or WhatsApp number, email address and delivery address.

## Use and sharing
This information is used only to process and deliver your orders and, if you asked for it, to send you our news. It is never sold or rented.

## Data on your device
Your cart and wishlist are stored locally in your browser.

## Your rights
You can request access to, correction or deletion of your data, or unsubscribe from the newsletter, by contacting us by email or on WhatsApp.`,
  },
];

const FAQS = [
  {
    questionFr: "Livrez-vous en dehors de Douala ?",
    questionEn: "Do you deliver outside Douala?",
    answerFr: "Oui, nous livrons partout au Cameroun. Les frais et délais dépendent de votre ville et vous sont confirmés avec votre commande.",
    answerEn: "Yes, we deliver across Cameroon. Fees and timing depend on your city and are confirmed with your order.",
  },
  {
    questionFr: "Vendez-vous en gros ?",
    questionEn: "Do you sell wholesale?",
    answerFr: "Oui. Le prix de gros est indiqué sur la fiche produit lorsqu'il est disponible. Les quantités minimales dépendent des produits : contactez-nous sur WhatsApp.",
    answerEn: "Yes. The wholesale price is shown on the product page when available. Minimum quantities depend on the product: contact us on WhatsApp.",
  },
  {
    questionFr: "Comment passer commande ?",
    questionEn: "How do I place an order?",
    answerFr: "Ajoutez vos articles au panier puis touchez « Commander sur WhatsApp ». Notre équipe confirme la disponibilité, les frais de livraison et le mode de paiement.",
    answerEn: "Add your items to the cart, then tap “Order on WhatsApp”. Our team confirms availability, delivery fees and the payment method.",
  },
  {
    questionFr: "Comment se passe le paiement ?",
    questionEn: "How does payment work?",
    answerFr: "Le mode de paiement est convenu avec notre équipe lors de la confirmation de votre commande.",
    answerEn: "The payment method is agreed with our team when your order is confirmed.",
  },
  {
    questionFr: "Puis-je retourner un article ?",
    questionEn: "Can I return an item?",
    answerFr: "Pour les vêtements dont la taille ne convient pas, vous pouvez demander un retour ou un échange dans les 3 jours suivant la réception. Chaque demande est examinée par notre équipe.",
    answerEn: "For clothing in an unsuitable size, you can request a return or exchange within 3 days of delivery. Every request is reviewed by our team.",
  },
  {
    questionFr: "Comment choisir la longueur d'une perruque ?",
    questionEn: "How do I choose a wig length?",
    answerFr: "La longueur est indiquée en pouces (1 pouce ≈ 2,5 cm), mesurée cheveux tendus. Une texture bouclée paraît plus courte qu'une texture lisse de même longueur.",
    answerEn: "Length is given in inches (1 inch ≈ 2.5 cm), measured with the hair stretched. Curly textures look shorter than straight hair of the same length.",
  },
];

/** Idempotent: pages are keyed by slug, FAQs are added only when the table is empty. */
export async function seedContent() {
  await seedZones();
  for (const page of PAGES) {
    await db.insert(contentPages).values(page).onConflictDoNothing({ target: contentPages.slug });
  }
  const [count] = await db.select({ count: sql<number>`count(*)::int` }).from(faqs);
  if (!count?.count) {
    await db.insert(faqs).values(FAQS.map((item, index) => ({ ...item, sortOrder: (index + 1) * 10 })));
  }
  await db
    .insert(homepageSections)
    .values({
      key: "newsletter",
      type: "newsletter",
      sortOrder: 60,
      content: {
        title: { fr: "Restez informé(e)", en: "Stay in the loop" },
        text: { fr: "Recevez nos nouveautés et nos offres en avant-première.", en: "Be the first to hear about new arrivals and offers." },
      },
    })
    .onConflictDoNothing({ target: homepageSections.key });
  console.log(`✔ content ready (${PAGES.length} pages, ${FAQS.length} FAQs)`);
}

/** Delivery zones. Fees are left empty (null) until management confirms them: nothing is invented. */
const ZONES = [
  { slug: "douala", fr: "Douala", en: "Douala", estFr: "Confirmé avec votre commande", estEn: "Confirmed with your order" },
  { slug: "yaounde", fr: "Yaoundé", en: "Yaoundé", estFr: "Confirmé avec votre commande", estEn: "Confirmed with your order" },
  { slug: "autres-villes", fr: "Autres villes du Cameroun", en: "Other cities in Cameroon", estFr: "Confirmé avec votre commande", estEn: "Confirmed with your order" },
  { slug: "regions", fr: "Régions", en: "Regions", estFr: "Confirmé avec votre commande", estEn: "Confirmed with your order" },
];

export async function seedZones() {
  for (const [index, zone] of ZONES.entries()) {
    await db
      .insert(deliveryZones)
      .values({ slug: zone.slug, nameFr: zone.fr, nameEn: zone.en, estimatedFr: zone.estFr, estimatedEn: zone.estEn, sortOrder: (index + 1) * 10 })
      .onConflictDoNothing({ target: deliveryZones.slug });
  }
  console.log(`✔ delivery zones ready (${ZONES.length})`);
}
