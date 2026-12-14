import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { replaceDataset } from "../../shared/cache.js";
import { setTranslationsForTests, sourceHash } from "../../translations/store.js";
import { makeProperty, makeDataset } from "../../properties/__tests__/fixtures.js";
import { getPropertyDetail } from "../../properties/service.js";
import { buildPropertyMeta, injectMeta, parseLang } from "../meta.js";

process.env.XML_FEED_URL ??= "https://example.com/feed.xml";

const ORIGIN = "https://pro-vizija.rs";

function detail(overrides: Parameters<typeof makeProperty>[0] = {}) {
  replaceDataset(makeDataset([makeProperty(overrides)]));
  const d = getPropertyDetail(overrides.id ?? "100");
  if (!d) throw new Error("fixture property not found");
  return d;
}

describe("buildPropertyMeta", () => {
  beforeEach(() => setTranslationsForTests({}));

  it("uses the agency title, price, area, location and the first photo", () => {
    const meta = buildPropertyMeta(detail(), "sr", ORIGIN);
    expect(meta.title).toBe("Trosoban stan na Vračaru");
    expect(meta.description).toBe("150.000 € · 75 m² · Beograd, Vračar");
    expect(meta.image).toBe("https://example.com/img1.jpg");
    expect(meta.url).toBe(`${ORIGIN}/nekretnina-detalj.html?id=trosoban-stan-na-vracaru-100`);
  });

  it("formats numbers and units per language and keeps ?lang in the url", () => {
    const en = buildPropertyMeta(detail({ transactionType: "rent", price: 1200 }), "en", ORIGIN);
    expect(en.description).toBe("1,200 €/month · 75 m² · Beograd, Vračar");
    expect(en.url).toMatch(/&lang=en$/);

    const ru = buildPropertyMeta(detail({ price: 150000 }), "ru", ORIGIN);
    expect(ru.description.replace(/\s/g, " ")).toBe("150 000 € · 75 м² · Beograd, Vračar");
  });

  it("shows 'price on request' and land area in ares for plots", () => {
    const plot = detail({
      propertyTypeKey: "plot",
      priceOnRequest: true,
      surface: null,
      landSurface: 6.5,
    });
    expect(buildPropertyMeta(plot, "sr", ORIGIN).description).toBe("Cena na upit · 6,5 ar · Beograd, Vračar");
    expect(buildPropertyMeta(plot, "en", ORIGIN).description).toBe("Price on request · 6.5 ares · Beograd, Vračar");
  });

  it("uses the translated title when there is one, else the Serbian title", () => {
    expect(buildPropertyMeta(detail(), "en", ORIGIN).title).toBe("Trosoban stan na Vračaru");

    const p = makeProperty();
    setTranslationsForTests({
      "100": {
        sourceHash: sourceHash(p.title, p.description),
        model: "test",
        translatedAt: "2026-12-14",
        en: { title: "VRAČAR, THREE-ROOM APARTMENT", description: null },
        ru: { title: "VRAČAR, ТРЁХКОМНАТНАЯ КВАРТИРА", description: null },
      },
    });
    expect(buildPropertyMeta(detail(), "en", ORIGIN).title).toBe("VRAČAR, THREE-ROOM APARTMENT");
    expect(buildPropertyMeta(detail(), "ru", ORIGIN).title).toBe("VRAČAR, ТРЁХКОМНАТНАЯ КВАРТИРА");
    expect(buildPropertyMeta(detail(), "sr", ORIGIN).title).toBe("Trosoban stan na Vračaru");
  });

  it("has no image when the property has no photos", () => {
    expect(buildPropertyMeta(detail({ images: [], primaryImage: null }), "sr", ORIGIN).image).toBeNull();
  });
});

describe("injectMeta", () => {
  const html =
    '<html><head>\n<title data-i18n="meta.title.property">Nekretnina | ProVizija Nekretnine</title>\n' +
    '<meta name="description" content="Opšti opis.">\n</head><body></body></html>';

  it("sets title + description and adds the og tags before </head>", () => {
    const out = injectMeta(html, { title: "STAN", description: "1 € · 2 m²", url: "https://x/y?id=1&lang=en", image: "https://img/a?x=1&y=2" });
    expect(out).toContain('<title data-i18n="meta.title.property">STAN | ProVizija Nekretnine</title>');
    expect(out).toContain('<meta name="description" content="1 € · 2 m²">');
    expect(out).toContain('<meta property="og:title" content="STAN">');
    expect(out).toContain('<meta property="og:url" content="https://x/y?id=1&amp;lang=en">');
    expect(out).toContain('<meta property="og:image" content="https://img/a?x=1&amp;y=2">');
    expect(out).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(out.indexOf("og:title")).toBeLessThan(out.indexOf("</head>"));
  });

  it("escapes quotes and angle brackets from the agency's text", () => {
    const out = injectMeta(html, { title: 'STAN "LUX" <B> $1', description: "d", url: "u", image: null });
    expect(out).toContain('content="STAN &quot;LUX&quot; &lt;B&gt; $1"');
    expect(out).toContain("STAN &quot;LUX&quot; &lt;B&gt; $1 | ProVizija Nekretnine</title>");
    expect(out).not.toContain("og:image");
    expect(out).toContain('<meta name="twitter:card" content="summary">');
  });
});

describe("parseLang", () => {
  it("accepts en / ru, anything else is Serbian", () => {
    expect(parseLang("en")).toBe("en");
    expect(parseLang("ru")).toBe("ru");
    expect(parseLang("de")).toBe("sr");
    expect(parseLang(undefined)).toBe("sr");
  });
});

describe("GET /nekretnina-detalj.html", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    const { buildApp } = await import("../../../app/app.js");
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    setTranslationsForTests({});
    replaceDataset(makeDataset([makeProperty()]));
  });

  it("serves the page with the property's og tags", async () => {
    const res = await app.inject({ method: "GET", url: "/nekretnina-detalj.html?id=bilo-sta-100", headers: { host: "pro-vizija.rs" } });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toContain("text/html");
    expect(res.body).toContain('<meta property="og:title" content="Trosoban stan na Vračaru">');
    expect(res.body).toContain('content="http://pro-vizija.rs/nekretnina-detalj.html?id=trosoban-stan-na-vracaru-100"');
    expect(res.headers["content-security-policy"]).toBeDefined();
  });

  it("serves the page unchanged without a known property", async () => {
    for (const url of ["/nekretnina-detalj.html", "/nekretnina-detalj.html?id=nema-999", "/nekretnina-detalj.html?id=abc"]) {
      const res = await app.inject({ method: "GET", url });
      expect(res.statusCode).toBe(200);
      expect(res.body).toContain("<title");
      expect(res.body).not.toContain("og:title");
    }
  });
});
