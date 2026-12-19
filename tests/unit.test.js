import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { esc, fmt, normalizePhone, waNumber, absUrl } from "../src/utils/format.js";
import { rateLimit } from "../src/middleware/rateLimit.js";
import { checkUnsub, welcomeEmail, ownerOrderEmail } from "../src/services/mail.js";
import { startTestServer } from "./helpers.js";

describe("Unit tests: format, mail, rateLimit & canonical redirects", () => {
  it("formats currency, escapes HTML, normalizes Algerian phones and builds URLs", () => {
    assert.equal(esc(`<script>"x"&'y'</script>`), "&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;");
    assert.match(fmt(3900), /3\u202F900.*DA$/);

    assert.equal(normalizePhone("0551 23 45 67"), "0551234567");
    assert.equal(normalizePhone("+213 661-23-45-67"), "0661234567");
    assert.equal(normalizePhone("00213771234567"), "0771234567");
    assert.equal(normalizePhone("213551234567"), "0551234567");
    assert.equal(normalizePhone("0123456789"), null);
    assert.equal(normalizePhone("invalid"), null);

    assert.equal(waNumber("0551234567"), "213551234567");
    assert.equal(absUrl("https://ramla-matcha.com", "/img/tin.jpg"), "https://ramla-matcha.com/img/tin.jpg");
    assert.equal(absUrl("https://ramla-matcha.com", "https://cdn.example.com/a.jpg"), "https://cdn.example.com/a.jpg");
  });

  it("generates signed unsubscribe links verified by checkUnsub and escapes XSS in owner order emails", () => {
    const mail = welcomeEmail("ar", "sara@example.com", "ramla.matchadz");
    assert.ok(mail.html.includes('dir="rtl"'));
    const match = mail.headers["List-Unsubscribe"].match(/e=([^&>]+)&t=([^&>]+)/);
    assert.ok(match, "List-Unsubscribe should include e and t params");
    assert.equal(checkUnsub(match[1], match[2]), "sara@example.com");
    assert.equal(checkUnsub(match[1], "wrong-token"), null);

    const orderMail = ownerOrderEmail({
      id: "RML-0042",
      customer: { firstName: "<script>alert(1)</script>", lastName: "Test", phone: "0550000000", email: "", address: "Rue 1", commune: "Alger", notes: "<b>note</b>" },
      wilaya: { code: 16, name: "Alger" },
      deliveryType: "home",
      items: [{ name: "Matcha <30g>", qty: 1, lineTotal: 3900 }],
      subtotal: 3900, discount: 0, deliveryFee: 700, total: 4600,
      whatsappLink: "https://wa.me/213550000000",
    }, "RedEx");
    assert.ok(!orderMail.html.includes("<script>"), "order email must escape customer HTML");
    assert.ok(orderMail.html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  });

  it("rateLimit allows up to max requests then returns 429", () => {
    const mw = rateLimit(2, 60_000);
    let nextCalls = 0, lastStatus = 0, lastJson = null;
    const res = {
      status(code) { lastStatus = code; return this; },
      json(payload) { lastJson = payload; },
    };
    mw({ ip: "1.2.3.4" }, res, () => nextCalls++);
    mw({ ip: "1.2.3.4" }, res, () => nextCalls++);
    mw({ ip: "1.2.3.4" }, res, () => nextCalls++);
    assert.equal(nextCalls, 2);
    assert.equal(lastStatus, 429);
    assert.deepEqual(lastJson, { error: "too_many_requests" });
  });

  it("handles canonical .html redirects, /shop redirects and security headers", async () => {
    const srv = await startTestServer();
    try {
      const rIdx = await srv.req("/index.html");
      assert.equal(rIdx.status, 301);
      assert.equal(rIdx.headers.get("location"), "/");

      const rStory = await srv.req("/story.html?utm=1");
      assert.equal(rStory.status, 301);
      assert.equal(rStory.headers.get("location"), "/story?utm=1");

      const rShopId = await srv.req("/shop?id=whisk");
      assert.equal(rShopId.status, 301);
      assert.equal(rShopId.headers.get("location"), "/product/whisk");

      const rShop = await srv.req("/shop");
      assert.equal(rShop.status, 302);
      assert.equal(rShop.headers.get("location"), "/product/matcha-30g");

      const rHome = await srv.req("/");
      assert.equal(rHome.headers.get("x-content-type-options"), "nosniff");
      assert.equal(rHome.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
    } finally {
      srv.close();
    }
  });
});
