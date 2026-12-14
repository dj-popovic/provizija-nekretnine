// ---------------------------------------------------------------------------
// Link previews (Open Graph) for shared property links
//
// WhatsApp / Viber / Facebook / Telegram don't run JavaScript: they read the
// <meta property="og:…"> tags of the raw HTML. The property page is filled in
// by JS, so without this every shared link previews as the generic page.
// These helpers build the tags for one property and put them into the HTML.
// ---------------------------------------------------------------------------

import type { PropertyDetail } from "../properties/service.js";

export type PreviewLang = "sr" | "en" | "ru";

export interface PreviewMeta {
  title: string;
  description: string;
  url: string;
  image: string | null;
}

const SITE_NAME = "ProVizija Nekretnine";

// Same texts and number formats as the site itself (client/i18n/*.js)
const LOCALE: Record<PreviewLang, string> = { sr: "sr-Latn-RS", en: "en-GB", ru: "ru-RU" };
const TEXT: Record<PreviewLang, { rent: string; onRequest: string; m2: string; ares: (n: number, f: string) => string }> = {
  sr: { rent: "€/mes.", onRequest: "Cena na upit", m2: "m²", ares: (_n, f) => `${f} ar` },
  en: { rent: "€/month", onRequest: "Price on request", m2: "m²", ares: (n, f) => `${f} ${n === 1 ? "are" : "ares"}` },
  ru: { rent: "€/мес.", onRequest: "Цена по запросу", m2: "м²", ares: (_n, f) => `${f} сот.` },
};

export function parseLang(value: unknown): PreviewLang {
  return value === "en" || value === "ru" ? value : "sr";
}

function formatNumber(n: number, lang: PreviewLang): string {
  return new Intl.NumberFormat(LOCALE[lang], { maximumFractionDigits: 2 }).format(n);
}

/** "156.800 € · 64 m² · Novi Sad, Grbavica" */
function buildDescription(p: PropertyDetail, lang: PreviewLang): string {
  const text = TEXT[lang];
  const parts: string[] = [];

  parts.push(
    p.price == null
      ? text.onRequest
      : `${formatNumber(p.price, lang)} ${p.transactionType === "rent" ? text.rent : "€"}`,
  );
  if (p.specs.area != null) parts.push(`${formatNumber(p.specs.area, lang)} ${text.m2}`);
  else if (p.specs.landArea != null) parts.push(text.ares(p.specs.landArea, formatNumber(p.specs.landArea, lang)));
  if (p.location) parts.push(p.location);

  return parts.join(" · ");
}

export function buildPropertyMeta(p: PropertyDetail, lang: PreviewLang, siteOrigin: string): PreviewMeta {
  const translated = lang !== "sr" ? p.translations?.[lang] : undefined;
  const langParam = lang === "sr" ? "" : `&lang=${lang}`;

  return {
    title: translated?.title || p.title,
    description: buildDescription(p, lang),
    url: `${siteOrigin}/nekretnina-detalj.html?id=${encodeURIComponent(`${p.slug}-${p.id}`)}${langParam}`,
    image: p.images[0]?.url ?? null,
  };
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Puts the property's tags into the page: <title>, the meta description and
 * the og: / twitter: tags (added before </head>). Everything else stays as is.
 */
export function injectMeta(html: string, meta: PreviewMeta): string {
  const title = escapeAttr(meta.title);
  const description = escapeAttr(meta.description);

  const tags = [
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${escapeAttr(meta.url)}">`,
    ...(meta.image
      ? [
          `<meta property="og:image" content="${escapeAttr(meta.image)}">`,
          `<meta property="og:image:alt" content="${title}">`,
          `<meta name="twitter:card" content="summary_large_image">`,
        ]
      : [`<meta name="twitter:card" content="summary">`]),
  ];

  // Function replacers: a "$" in a title must not be read as a replace pattern
  return html
    .replace(/(<title\b[^>]*>)[\s\S]*?(<\/title>)/, (_m, open: string, close: string) => `${open}${title} | ${SITE_NAME}${close}`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (_m, open: string, close: string) => `${open}${description}${close}`)
    .replace("</head>", () => `    ${tags.join("\n    ")}\n</head>`);
}
