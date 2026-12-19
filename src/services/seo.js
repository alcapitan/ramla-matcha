import { esc, absUrl } from "../utils/format.js";

const prefix = (lang) => (lang === "ar" ? "/ar" : "");

const breadcrumb = (items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
});

const itemList = (baseUrl, lang, name, products, fallbackImg) => ({
  "@type": "ItemList",
  name,
  itemListElement: products.map((p, i) => ({
    "@type": "ListItem",
    position: i + 1,
    url: `${baseUrl}${prefix(lang)}/product/${encodeURIComponent(p.id)}`,
    name: p.name?.[lang] || p.name?.en || Object.values(p.name || {})[0] || p.id,
    image: absUrl(baseUrl, p.image || fallbackImg),
  })),
});

const minDeliveryFee = (deliveryRepo) => {
  const fees = deliveryRepo.list().flatMap((r) => [r.deskFee, r.homeFee]).filter((f) => typeof f === "number" && f >= 0);
  return fees.length ? Math.min(...fees) : 450;
};

export function homeGraph(baseUrl, settings, products, lang = "en") {
  const sameAs = [
    settings.instagram && `https://instagram.com/${settings.instagram}`,
    settings.tiktok && `https://tiktok.com/@${settings.tiktok}`,
  ].filter(Boolean);
  const homeUrl = lang === "ar" ? `${baseUrl}/ar` : `${baseUrl}/`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${baseUrl}/#website`, url: homeUrl, name: "Ramla Matcha", alternateName: "Ramla رملة Matcha", inLanguage: ["en", "ar"] },
      { "@type": "Organization", "@id": `${baseUrl}/#organization`, name: "Ramla Matcha", alternateName: "Ramla رملة Matcha", url: `${baseUrl}/`, logo: absUrl(baseUrl, "/img/logo.png"), ...(sameAs.length ? { sameAs } : {}) },
      itemList(baseUrl, lang, lang === "ar" ? "تشكيلة رملة ماتشا" : "Ramla Matcha Collection", products, "/img/tin.jpg"),
    ],
  };
}

export function accessoriesGraph(baseUrl, accessories, lang = "en") {
  const p = prefix(lang);
  const homeUrl = lang === "ar" ? `${baseUrl}/ar` : `${baseUrl}/`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumb([["Ramla Matcha", homeUrl], [lang === "ar" ? "الإكسسوارات" : "Accessories", `${baseUrl}${p}/accessories`]]),
      ...(accessories.length ? [itemList(baseUrl, lang, lang === "ar" ? "إكسسوارات رملة ماتشا" : "Ramla Matcha Accessories", accessories, "/img/whisk.jpg")] : []),
    ],
  };
}

export function productGraph(baseUrl, product, { name, desc, canonical, images, primaryImage }, deliveryRepo, lang = "en") {
  const p = prefix(lang);
  const homeUrl = lang === "ar" ? `${baseUrl}/ar` : `${baseUrl}/`;
  const crumbs = [["Ramla Matcha", homeUrl]];
  if (product.category === "accessory") crumbs.push([lang === "ar" ? "الإكسسوارات" : "Accessories", `${baseUrl}${p}/accessories`]);
  crumbs.push([name, canonical]);
  return {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumb(crumbs),
      {
        "@type": "Product",
        name,
        sku: product.id,
        description: desc,
        image: images.length > 1 ? images : primaryImage,
        brand: { "@type": "Brand", name: "Ramla Matcha" },
        offers: {
          "@type": "Offer",
          url: canonical,
          priceCurrency: "DZD",
          price: product.price,
          itemCondition: "https://schema.org/NewCondition",
          availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          shippingDetails: {
            "@type": "OfferShippingDetails",
            shippingRate: { "@type": "MonetaryAmount", value: minDeliveryFee(deliveryRepo), currency: "DZD" },
            shippingDestination: { "@type": "DefinedRegion", addressCountry: "DZ" },
            deliveryTime: {
              "@type": "ShippingDeliveryTime",
              handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
              transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 4, unitCode: "DAY" },
            },
          },
        },
      },
    ],
  };
}

export function buildSitemapXml(baseUrl, settings, products) {
  const fallbackDate =
    settings.legal?.lastUpdated && /^\d{4}-\d{2}-\d{2}$/.test(settings.legal.lastUpdated)
      ? settings.legal.lastUpdated
      : new Date().toISOString().slice(0, 10);

  const pairs = [
    ["/", fallbackDate],
    ...products.map((p) => [`/product/${encodeURIComponent(p.id)}`, (p.updatedAt || p.createdAt || "").slice(0, 10) || fallbackDate]),
    ["/accessories", fallbackDate],
    ["/story", fallbackDate],
  ];

  const entries = pairs.flatMap(([enPath, lastmod]) => {
    const enUrl = `${baseUrl}${enPath}`;
    const arUrl = enPath === "/" ? `${baseUrl}/ar` : `${baseUrl}/ar${enPath}`;
    const links =
      `    <xhtml:link rel="alternate" hreflang="en" href="${esc(enUrl)}" />\n` +
      `    <xhtml:link rel="alternate" hreflang="ar-DZ" href="${esc(arUrl)}" />\n` +
      `    <xhtml:link rel="alternate" hreflang="ar" href="${esc(arUrl)}" />\n` +
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(enUrl)}" />`;
    return [enUrl, arUrl].map(
      (loc) => `  <url>\n    <loc>${esc(loc)}</loc>\n    <lastmod>${esc(lastmod)}</lastmod>\n${links}\n  </url>`,
    );
  });

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join("\n")}\n</urlset>\n`;
}
