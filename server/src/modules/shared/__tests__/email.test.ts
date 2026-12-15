import { describe, it, expect } from "vitest";
import { buildFrom } from "../email.js";
import { composePropertyInquiryEmail } from "../../forms/property-inquiry.js";

const FROM = "ProVizija Nekretnine <noreply@pro-vizija.rs>";

describe("buildFrom", () => {
  it("shows the visitor's name with our sending address", () => {
    expect(buildFrom("Petar Petrović", FROM)).toBe('"Petar Petrović (sa sajta)" <noreply@pro-vizija.rs>');
  });

  it("falls back to EMAIL_FROM without a name", () => {
    expect(buildFrom(undefined, FROM)).toBe(FROM);
    expect(buildFrom("   ", FROM)).toBe(FROM);
  });

  it("works with a bare address in EMAIL_FROM", () => {
    expect(buildFrom("Ana", "noreply@pro-vizija.rs")).toBe('"Ana (sa sajta)" <noreply@pro-vizija.rs>');
  });

  it("removes characters that could break the header", () => {
    const from = buildFrom('Zli "Haker" <x@evil.com>\r\nBcc: a@b.c', FROM);
    expect(from).toBe('"Zli Haker x@evil.com Bcc: a@b.c (sa sajta)" <noreply@pro-vizija.rs>');
    expect(from).not.toMatch(/[\r\n]/);
  });

  it("keeps long names short", () => {
    const from = buildFrom("A".repeat(200), FROM);
    expect(from.length).toBeLessThan(110);
  });
});

describe("property inquiry e-mail", () => {
  it("links to the listing page with a clickable full URL", () => {
    const url = "https://pro-vizija.rs/nekretnina-detalj.html?id=novi-sad-stan-643";
    const { html } = composePropertyInquiryEmail(
      { propertyId: "643", fullName: "Ana", phone: "060", email: "ana@example.com", message: "Zdravo", lang: "sr" },
      { code: "100643", title: "STAN", location: "Novi Sad", price: 100000, url },
    );
    expect(html).toContain(`<a href="${url}">${url}</a>`);
  });
});
