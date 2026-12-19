(function () {
  const R = window.Ramla;
  let loaded = false;

  function marquee() {
    const items = [1, 3, 4, 5]
      .map((i) => `<span>${R.t("marquee." + i)}</span>`)
      .join("");
    document.getElementById("marquee").innerHTML = items.repeat(4);
  }

  async function products() {
    const shop = await R.shop();
    const instaBtn = document.getElementById("insta-btn");
    if (instaBtn && shop.instagram) {
      instaBtn.href = "https://instagram.com/" + shop.instagram;
      instaBtn.textContent = "@" + shop.instagram;
    }
    const flagship = await R.flagship();
    const featPrice = document.getElementById("feat-price");
    const featCta = document.getElementById("feat-cta");
    if (flagship) {
      if (featPrice) {
        featPrice.dataset.price = flagship.id;
        featPrice.innerHTML = R.priceHtml(flagship);
      }
      if (featCta) featCta.href = R.productUrl(flagship);
    }
    if (!loaded) {
      document.getElementById("home-products").innerHTML = shop.products
        .filter((p) => !flagship || p.id !== flagship.id)
        .map(R.productCard)
        .join("");
      loaded = true;
    }
    R.refreshProductNames();
    R.observe();
  }

  marquee();
  products().catch(console.error);
  R.refreshProductNames().catch(() => {});
  document.addEventListener("langchange", () => {
    marquee();
    R.refreshProductNames();
  });
})();
