export const DEFAULT_PRODUCTS = [
  {
    id: "matcha-30g",
    category: "matcha",
    price: 3900,
    featured: true,
    badge: "bestseller",
    weightGrams: 30,
    image: "/img/tin.jpg",
    gallery: [
      "/img/tin.jpg", "/img/hands-tins.webp", "/img/tins-stone.jpg",
      "/img/matcha-iced.webp", "/img/matcha-hot.webp", "/img/powder.webp",
    ],
    name: { en: "Ceremonial Matcha — 30g", ar: "ماتشا سيريمونيال — 30 غ" },
    shortDescription: {
      en: "Ceremonial grade matcha in our signature stainless steel tin. Vibrant, smooth, lab-tested in Europe.",
      ar: "ماتشا سيريمونيال في علبتنا المميّزة من الفولاذ المقاوم للصدأ. زاهية، ناعمة، ومُختبَرة في أوروبا.",
    },
    description: {
      en: "A bright green, naturally smooth matcha with a gentle sweetness and no bitterness. Whisk it with hot water, or make it an iced latte. One tin makes about 10 servings.",
      ar: "ماتشا بلون أخضر زاهٍ، ناعمة بطبيعتها مع حلاوة خفيفة ودون مرارة. اخفقيها مع الماء الساخن أو حضّريها لاتيه مثلّج. تكفي العلبة لحوالي 10 أكواب.",
    },
  },
  {
    id: "matcha-duo",
    category: "matcha",
    price: 7400,
    compareAtPrice: 8800,
    featured: true,
    badge: "new",
    weightGrams: 60,
    image: "/img/matcha-duo.jpg",
    gallery: [
      "/img/matcha-duo.jpg", "/img/tins-stone.jpg",
      "/img/matcha-iced.webp", "/img/matcha-hot.webp", "/img/powder.webp",
    ],
    name: { en: "Matcha Duo · 2 × 30g", ar: "ماتشا ديو · 2 × 30 غ" },
    shortDescription: {
      en: "Twice the matcha, for those who can't go a day without it 💚",
      ar: "ضعف الماتشا، لمن لا يستطيع أن يمرّ يومه بدونها 💚",
    },
    description: {
      en: "Two tins of Ramla ceremonial grade matcha, lab-tested in Europe, in our stainless steel tins that protect it from light and air. Perfect if you drink matcha every day, or to share one with someone you love.",
      ar: "علبتان من ماتشا رملة لعشاق الماتشا، مختبرة في مخابر أوروبية، في علبنا من الفولاذ المقاوم للصدأ التي تحميها من الضوء والهواء. مثالية إذا كنتِ تشربين الماتشا كل يوم، أو لتهدي واحدة لشخص تحبّينه.",
    },
  },
  {
    id: "whisk",
    category: "accessory",
    price: 1800,
    featured: true,
    badge: "essential",
    weightGrams: null,
    image: "/img/whisk.jpg",
    name: { en: "Bamboo Whisk (Chasen)", ar: "مخفقة الخيزران (تشاسن)" },
    shortDescription: {
      en: "Handcrafted bamboo chasen with 100 fine prongs, for a silky, frothy matcha every time.",
      ar: "مخفقة تشاسن مصنوعة يدويًا من الخيزران بمئة سنّ رفيع، لماتشا حريرية برغوة مثالية في كل مرة.",
    },
    description: {
      en: "Handcrafted bamboo chasen with 100 fine prongs, for a silky, frothy matcha every time.",
      ar: "مخفقة تشاسن مصنوعة يدويًا من الخيزران بمئة سنّ رفيع، لماتشا حريرية برغوة مثالية في كل مرة.",
    },
  },
  {
    id: "glow-up-planner",
    category: "accessory",
    price: 3500,
    active: false,
    featured: true,
    badge: "new",
    weightGrams: null,
    image: "/img/glow-up-planner-box.jpg",
    gallery: [
      "/img/glow-up-planner-box.jpg", "/img/glow-up-planner-hand.jpg",
      "/img/glow-up-planner-vision.jpg", "/img/glow-up-planner-daily.jpg",
      "/img/glow-up-planner-tracker.jpg", "/img/glow-up-planner-ramadan.jpg",
    ],
    name: { en: "Ramla Glow Up – The 90-Day Planner", ar: "مخطط رملة Glow Up – 90 يوم" },
    shortDescription: {
      en: "Your 90 days start now. A guided 90-day planner for your vision, goals, prayers, habits, mood and water.",
      ar: "أيامك الـ90 تبدأ الآن. مخطط 90 يوم لرؤيتك، أهدافك، صلواتك، عاداتك، مزاجك وشرب الماء.",
    },
    description: {
      en: "Your 90 days start now. A guided planner for that girl: set your vision, your 3 goals and 5 habits, then plan every day with your prayers, to-do list, habit tracker, mood and water. Each day brings a small tip to learn something new.",
      ar: "أيامك الـ90 تبدأ الآن. مخطط يرافقك خطوة بخطوة: حددي رؤيتك، 3 أهداف و5 عادات، ثم نظمي كل يوم صلواتك، مهامك، عاداتك، مزاجك وشرب الماء. وكل يوم معلومة صغيرة جديدة.",
    },
  },
  {
    id: "glow-up-box",
    category: "bundle",
    price: 7000,
    compareAtPrice: 7900,
    active: false,
    featured: true,
    badge: "new",
    weightGrams: null,
    image: "/img/glow-up-box.jpg",
    gallery: [
      "/img/glow-up-box.jpg", "/img/glow-up-box-video.mp4",
      "/img/glow-up-box-contents.jpg", "/img/glow-up-box-ritual.jpg",
      "/img/glow-up-planner-vision.jpg",
    ],
    name: { en: "The Glow Up Box – Matcha + Planner", ar: "علبة Glow Up – ماتشا + مخطط" },
    shortDescription: {
      en: "The Glow Up Planner and a tin of Ramla ceremonial matcha, together in one gift box.",
      ar: "مخطط Glow Up وعلبة ماتشا رملة سيرومونيال، معًا في علبة هدية واحدة.",
    },
    description: {
      en: "Start every morning with your matcha and plan your day. The Glow Up Planner and a tin of Ramla ceremonial matcha, together in one gift box.",
      ar: "ابدئي صباحك بالماتشا وخططي ليومك. مخطط Glow Up وعلبة ماتشا رملة سيرومونيال، معًا في علبة هدية واحدة.",
    },
  },
];

export const DEFAULT_PRODUCTS_BY_ID = new Map(DEFAULT_PRODUCTS.map((p) => [p.id, p]));

export const DEFAULT_SETTINGS = {
  currency: "DZD",
  discountPercent: 10,
  instagram: "ramla.matchadz",
  tiktok: "ramla.matchadz",
  announcements: [
    {
      id: "default-cod",
      active: false,
      level: "normal",
      en: "Cash on delivery · 58 wilayas",
      ar: "الدفع عند الاستلام · 58 ولاية",
    },
  ],
  legal: {
    brand: "Ramla رملة Matcha",
    ownerName: "Isra MARREF",
    status: "Auto-entrepreneur (Algérie)",
    registrationNumber: "110408300742526398",
    nif: "110040117074250003",
    address: "Batna (05), Algérie",
    phone: "+33 6 50 35 84 72",
    whatsapp: "+33 6 50 35 84 72",
    email: "contact@ramla-matcha.com",
    domain: "ramla-matcha.com",
    hostName: "Hetzner Online GmbH",
    hostAddress: "Industriestr. 25, 91710 Gunzenhausen, Germany",
    carrier: "RedEx",
    deliveryDays: "1 - 4",
    lastUpdated: "2026-11-01",
  },
};
