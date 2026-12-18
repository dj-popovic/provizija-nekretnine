import { logger } from "../shared/logger.js";
import { normalizeString, parsePositiveNumber } from "../shared/utils.js";
import type { RawXmlListing } from "./raw-listing.js";
import {
  normalizeProperty,
  isKnownOtherValue,
  isKnownHeatingValue,
  isKnownEquipmentValue,
  mapPropertyType,
} from "./normalizer.js";
import { LAND_TYPE_KEYS } from "../shared/models.js";
import type { Property, RejectedListing } from "../shared/models.js";

// ---------------------------------------------------------------------------
// Result type
// ---------------------------------------------------------------------------

export interface NormalizationResult {
  properties: Property[];
  rejectedCount: number;
  rejected: RejectedListing[]; // which records were skipped and why
}

// ---------------------------------------------------------------------------
// Batch validator
//
// Processes all raw listings from one sync run.
//
// For each record:
// - Deleted records are excluded immediately (expected, logged at debug level).
// - Records that fail normalization are rejected with a logged reason.
// - Valid records are collected into the output array.
//
// A few bad records must not fail the whole batch.
// ---------------------------------------------------------------------------

export function validateAndNormalize(
  raws: RawXmlListing[],
): NormalizationResult {
  const properties: Property[] = [];
  const rejected: RejectedListing[] = [];
  let rejectedCount = 0;

  for (const raw of raws) {
    const propertyId = String(raw.property_id ?? "unknown");
    const title = normalizeString(raw.property_name) ?? null;

    // Deleted records are excluded. This is an expected condition —
    // the feed includes deleted listings with deleted=1.
    if (String(raw.deleted) === "1") {
      logger.debug(
        { property_id: propertyId },
        "xml-sync: property skipped — marked as deleted",
      );
      rejected.push({ propertyId, title, reason: "deleted" });
      rejectedCount++;
      continue;
    }

    const property = normalizeProperty(raw);

    if (!property) {
      const reason = findRejectionReason(raw);
      logger.warn(
        { property_id: propertyId, reason },
        "xml-sync: property rejected — failed normalization",
      );
      rejected.push({ propertyId, title, reason });
      rejectedCount++;
      continue;
    }

    properties.push(property);
  }

  logger.info(
    { accepted: properties.length, rejected: rejectedCount, total: raws.length },
    "xml-sync: property validation complete",
  );

  const unmapped = findUnmappedValues(properties);
  if (Object.values(unmapped).some((list) => list.length > 0)) {
    logger.info({ unmapped }, "xml-sync: RELPER values the site has no key for yet");
  }

  return { properties, rejectedCount, rejected };
}

// ---------------------------------------------------------------------------
// Values the site doesn't know yet
//
// New RELPER options (or unexpected spellings) would otherwise go unnoticed:
// - property types → shown as "Druga nekretnina"
// - <other> values → never shown as feature chips
// - heating → shown in Serbian in every language
// - equipment → dropped
// Logged once per sync and listed in GET /api/status, so a key + translations
// can be added at the next maintenance check.
// ---------------------------------------------------------------------------

export interface UnmappedValue {
  value: string;
  count: number; // listings that have it
}

export interface UnmappedValues {
  propertyTypes: UnmappedValue[];
  features: UnmappedValue[];
  heating: UnmappedValue[];
  equipment: UnmappedValue[];
}

function tally(properties: Property[], valuesOf: (p: Property) => string[]): UnmappedValue[] {
  const counts = new Map<string, number>();
  for (const p of properties) {
    new Set(valuesOf(p)).forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

export function findUnmappedValues(properties: Property[]): UnmappedValues {
  return {
    propertyTypes: tally(properties, (p) => (p.propertyTypeKey === "other" ? [p.propertyTypeLabel] : [])),
    features: tally(properties, (p) => p.otherFeatures.filter((v) => !isKnownOtherValue(v))),
    heating: tally(properties, (p) => p.heating.filter((v) => !isKnownHeatingValue(v))),
    equipment: tally(properties, (p) => p.equipment.filter((v) => !isKnownEquipmentValue(v))),
  };
}

// ---------------------------------------------------------------------------
// Rejection reason helper
//
// Called only when normalizeProperty has already returned null.
// Walks the same required-field conditions in the same order the normalizer
// does, so the log message identifies the specific failure point.
// ---------------------------------------------------------------------------

function findRejectionReason(raw: RawXmlListing): string {
  if (!normalizeString(raw.property_id)) {
    return "missing property_id";
  }

  const purposeId = normalizeString(raw.purpose_id);
  if (!purposeId || !["1", "2"].includes(purposeId)) {
    return `unknown purpose_id: ${purposeId ?? "undefined"}`;
  }

  if (!normalizeString(raw.property_name)) {
    return "missing property_name";
  }

  if (!normalizeString(raw.property_city)) {
    return "missing city";
  }

  if (parsePositiveNumber(raw.property_price) === undefined) {
    return `invalid or missing price: ${String(raw.property_price)}`;
  }

  // Surface check mirrors the normalizer: land types may have only a land surface
  if (parsePositiveNumber(raw.property_surface) === undefined) {
    const landSurface = parsePositiveNumber(raw.property_land_surface);
    const isLandType = LAND_TYPE_KEYS.has(mapPropertyType(raw.property_type).key);

    if (!isLandType || landSurface === undefined) {
      return `invalid or missing surface: ${String(raw.property_surface)}`;
    }
  }

  if (!normalizeString(raw.id_agent)) {
    return "missing id_agent";
  }

  return "normalization failed (unknown reason)";
}
