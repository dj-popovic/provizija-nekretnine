import { describe, it, expect, vi } from "vitest";
import { validateAndNormalize, findUnmappedValues } from "../validator.js";
import type { UnmappedValues } from "../validator.js";
import { makeRawListing } from "./fixtures.js";
import { logger } from "../../shared/logger.js";

describe("validateAndNormalize", () => {
  // -----------------------------------------------------------------------
  // Happy path
  // -----------------------------------------------------------------------

  it("accepts valid listings", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_id: "1" }),
      makeRawListing({ property_id: "2" }),
    ]);

    expect(result.properties).toHaveLength(2);
    expect(result.rejectedCount).toBe(0);
    expect(result.properties[0].id).toBe("1");
    expect(result.properties[1].id).toBe("2");
  });

  it("returns empty result for empty input", () => {
    const result = validateAndNormalize([]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(0);
  });

  // -----------------------------------------------------------------------
  // Deleted record exclusion
  // -----------------------------------------------------------------------

  it("excludes records with deleted=1", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_id: "1", deleted: "1" }),
      makeRawListing({ property_id: "2", deleted: "0" }),
    ]);

    expect(result.properties).toHaveLength(1);
    expect(result.properties[0].id).toBe("2");
    expect(result.rejectedCount).toBe(1);
  });

  it("excludes all deleted records", () => {
    const result = validateAndNormalize([
      makeRawListing({ deleted: "1" }),
      makeRawListing({ deleted: "1" }),
    ]);

    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(2);
  });

  it("lists every skipped record with id, title and reason", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_id: "1" }),
      makeRawListing({ property_id: "2", property_name: "Stan, Grbavica", id_agent: undefined }),
      makeRawListing({ property_id: "3", property_name: "Kuća, Čenej", deleted: "1" }),
    ]);

    expect(result.properties).toHaveLength(1);
    expect(result.rejected).toEqual([
      { propertyId: "2", title: "Stan, Grbavica", reason: "missing id_agent" },
      { propertyId: "3", title: "Kuća, Čenej", reason: "deleted" },
    ]);
  });

  it("lists a skipped record without a title as title null", () => {
    const result = validateAndNormalize([makeRawListing({ property_id: "5", property_name: undefined })]);
    expect(result.rejected).toEqual([{ propertyId: "5", title: null, reason: "missing property_name" }]);
  });

  // -----------------------------------------------------------------------
  // Required field rejection
  // -----------------------------------------------------------------------

  it("rejects records missing property_id", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_id: undefined }),
    ]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  it("rejects records with invalid purpose_id", () => {
    const result = validateAndNormalize([
      makeRawListing({ purpose_id: "99" }),
    ]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  it("rejects records missing property_name", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_name: undefined }),
    ]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  it("rejects records missing city", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_city: undefined }),
    ]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  it("rejects records missing price", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_price: undefined }),
    ]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  it("rejects records with zero price", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_price: "0" }),
    ]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  it("rejects records missing surface (non-land type)", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_surface: undefined }),
    ]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  it("rejects records missing id_agent", () => {
    const result = validateAndNormalize([
      makeRawListing({ id_agent: undefined }),
    ]);
    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  // -----------------------------------------------------------------------
  // Mixed valid/invalid batch
  // -----------------------------------------------------------------------

  it("processes a mixed batch: accepts valid, rejects invalid, counts correctly", () => {
    const result = validateAndNormalize([
      makeRawListing({ property_id: "1" }),                    // valid
      makeRawListing({ property_id: "2", deleted: "1" }),      // deleted
      makeRawListing({ property_id: "3", purpose_id: "99" }),  // bad purpose
      makeRawListing({ property_id: "4" }),                    // valid
      makeRawListing({ property_id: "5", id_agent: "" }),      // no agent
    ]);

    expect(result.properties).toHaveLength(2);
    expect(result.rejectedCount).toBe(3);
    expect(result.properties.map((p) => p.id)).toEqual(["1", "4"]);
  });

  // -----------------------------------------------------------------------
  // Land type surface fallback is handled correctly through the normalizer
  // -----------------------------------------------------------------------

  it("accepts land type with surface=0 but valid land_surface", () => {
    const result = validateAndNormalize([
      makeRawListing({
        property_type: "Plac",
        property_surface: "0",
        property_land_surface: "800",
      }),
    ]);

    expect(result.properties).toHaveLength(1);
    expect(result.properties[0].surface).toBeNull();
    expect(result.properties[0].landSurface).toBe(800);
  });

  it("rejects land type with surface=0 and no land_surface", () => {
    const result = validateAndNormalize([
      makeRawListing({
        property_type: "Plac",
        property_surface: "0",
        property_land_surface: undefined,
      }),
    ]);

    expect(result.properties).toHaveLength(0);
    expect(result.rejectedCount).toBe(1);
  });

  it("accepts the other land types with only a land surface", () => {
    const result = validateAndNormalize(
      ["Poljoprivredno zemljište", "Industrijsko zemljište", "Građevinsko zemljište"].map((type, i) =>
        makeRawListing({
          property_id: String(i + 1),
          property_type: type,
          property_surface: "0",
          property_land_surface: "300",
        }),
      ),
    );
    expect(result.properties.map((p) => p.propertyTypeKey)).toEqual(["farmland", "industrial_land", "plot"]);
  });

  it("logs RELPER values without a key once per sync", () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    validateAndNormalize([
      makeRawListing({ property_id: "1", property_type: "Šupa" }),
      makeRawListing({ property_id: "2", property_type: "Šupa" }),
      makeRawListing({ property_id: "3", property_type: "Lokal" }),
    ]);
    const call = info.mock.calls.find((c) => String(c[1]).includes("no key for yet"));
    expect((call?.[0] as { unmapped: UnmappedValues }).unmapped.propertyTypes).toEqual([{ value: "Šupa", count: 2 }]);
    info.mockRestore();
  });

  it("does not log when every value has a key", () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);
    validateAndNormalize([makeRawListing({ property_id: "1", equipment: ["Klima"] })]);
    expect(info.mock.calls.some((c) => String(c[1]).includes("no key for yet"))).toBe(false);
    info.mockRestore();
  });

  it("findUnmappedValues lists unknown types, features, heating and equipment with counts", () => {
    const { properties } = validateAndNormalize([
      makeRawListing({
        property_id: "1",
        property_type: "Šupa",
        otherFeatures: ["Lift", "Pogled na reku"],
        heating: ["Centralno", "Kamin"],
        equipment: ["Klima", "Veš mašina"],
      }),
      makeRawListing({
        property_id: "2",
        otherFeatures: ["Pogled na reku", "Lođa", "Makadam"],
        heating: ["Kamin", "Električno"],
        equipment: ["Veš mašina", "Telefon"],
      }),
    ]);
    expect(findUnmappedValues(properties)).toEqual({
      propertyTypes: [{ value: "Šupa", count: 1 }],
      features: [{ value: "Pogled na reku", count: 2 }],
      heating: [{ value: "Kamin", count: 2 }],
      equipment: [{ value: "Veš mašina", count: 2 }],
    });
  });

  // -----------------------------------------------------------------------
  // Bad records don't break valid ones
  // -----------------------------------------------------------------------

  it("a single corrupt record does not fail the whole batch", () => {
    const raws = [
      makeRawListing({ property_id: "good-1" }),
      // This one has multiple problems
      makeRawListing({
        property_id: undefined,
        purpose_id: undefined,
        property_name: undefined,
      }),
      makeRawListing({ property_id: "good-2" }),
    ];

    const result = validateAndNormalize(raws);
    expect(result.properties).toHaveLength(2);
    expect(result.rejectedCount).toBe(1);
  });
});
