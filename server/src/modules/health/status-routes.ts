import type { FastifyInstance } from "fastify";
import { getSyncStatus, findUnmappedValues } from "../xml-sync/index.js";
import { getProperties } from "../shared/cache.js";
import { translationStats } from "../translations/store.js";

export async function statusRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/status", async (_request, reply) => {
    const s = getSyncStatus();
    const properties = getProperties();

    return reply.send({
      data: {
        status: s.status,
        lastSuccessfulSync: s.lastSuccessfulSyncAt,
        numberOfLoadedProperties: s.loadedPropertiesCount,
        lastSyncError: s.lastError,
        // en / ru machine translations: translated, missing, outdated (Serbian text changed since)
        translations: translationStats(properties),
        // RELPER values with no key yet (maintenance check: add key + sr/en/ru + filter)
        unmapped: findUnmappedValues(properties),
        // feed records not shown on the site (latest sync): id, title, reason
        rejected: { count: s.rejectedListings.length, listings: s.rejectedListings },
      },
    });
  });
}
