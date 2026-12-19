"use strict";

const { esc, absUrl } = require("../utils/format");

function buildShippingDetails(minFee) {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: minFee, currency: "DZD" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "DZ" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 4, unitCode: "DAY" },
    },
  };
}

function minDeliveryFee(deliveryRepo) {
  const fees = deliveryRepo
    .list()
    .flatMap((r) => [r.deskFee, r.homeFee])
    .filter((f) => typeof f === "number" && f >= 0);
  return fees.length ? Math.min(...fees) : 450;
}

const itemListElements = (baseUrl, products, fallbackImg) =>
  products.map((p, idx) => ({
    "@type": "ListItem",
    position: idx + 1,
    url: `${baseUrl}/product/${encodeURIComponent(p.id)}`,
    name: p.name?.en || Object.values(p.name || {})[0] || p.id,
    image: absUrl(baseUrl, p.image || fallbackImg),
  }));

function homeGraph(baseUrl, settings, products) {
  const sameAs = [];
  if (settings.instagram) sameAs.push(`https://instagram.com/${settings.instagram}`);
  if (settings.tiktok) sameAs.push(`https://tiktok.com/@${settings.tiktok}`);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        url: `${baseUrl}/`,
        name: "Ramla Matcha",
        alternateName: "Ramla رملة Matcha",
        inLanguage: ["en", "ar"],
      },
      {
        "@type": "Organization",
        "@id": `${baseUrl}/#organization`,
        name: "Ramla Matcha",
        alternateName: "Ramla رملة Matcha",
        url: `${baseUrl}/`,
        logo: absUrl(baseUrl, "/img/logo.png"),
        ...(sameAs.length ? { sameAs } : {}),
      },
      {
        "@type": "ItemList",
        name: "Ramla Matcha Collection",
        itemListElement: itemListElements(baseUrl, products, "/img/tin.jpg"),
      },
    ],
  };
}

function accessoriesGraph(baseUrl, accessories) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Ramla Matcha", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: "Accessories", item: `${baseUrl}/accessories` },
        ],
      },
      ...(accessories.length
        ? [
            {
              "@type": "ItemList",
              name: "Ramla Matcha Accessories",
              itemListElement: itemListElements(baseUrl, accessories, "/img/whisk.jpg"),
            },
          ]
        : []),
    ],
  };
}

function productGraph(baseUrl, product, { name, desc, canonical, images, primaryImage }, deliveryRepo) {
  const isAccessory = product.category === "accessory";
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Ramla Matcha", item: `${baseUrl}/` },
          ...(isAccessory
            ? [{ "@type": "ListItem", position: 2, name: "Accessories", item: `${baseUrl}/accessories` }]
            : []),
          { "@type": "ListItem", position: isAccessory ? 3 : 2, name, item: canonical },
        ],
      },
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
          availability: product.inStock
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
          shippingDetails: buildShippingDetails(minDeliveryFee(deliveryRepo)),
        },
      },
    ],
  };
}

function buildSitemapXml(baseUrl, settings, products) {
  const legalUpdated =
    settings.legal?.lastUpdated && /^\d{4}-\d{2}-\d{2}$/.test(settings.legal.lastUpdated)
      ? settings.legal.lastUpdated
      : new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${baseUrl}/`, lastmod: legalUpdated },
    ...products.map((p) => ({
      loc: `${baseUrl}/product/${encodeURIComponent(p.id)}`,
      lastmod: (p.updatedAt || p.createdAt || "").slice(0, 10) || legalUpdated,
    })),
    { loc: `${baseUrl}/accessories`, lastmod: legalUpdated },
    { loc: `${baseUrl}/story`, lastmod: legalUpdated },
  ];
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .map((u) => `  <url>\n    <loc>${esc(u.loc)}</loc>\n    <lastmod>${esc(u.lastmod)}</lastmod>\n  </url>`)
      .join("\n") +
    `\n</urlset>\n`
  );
}

module.exports = { homeGraph, accessoriesGraph, productGraph, buildSitemapXml };
