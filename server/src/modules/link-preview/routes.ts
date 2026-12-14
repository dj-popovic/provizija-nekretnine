// ---------------------------------------------------------------------------
// Link preview route
//
// GET /nekretnina-detalj.html?id=<slug-id>[&lang=en|ru] — the property page
// with that property's Open Graph tags in the HTML (see meta.ts). Without a
// known property the file is served unchanged, exactly like the static files.
// The page is read on every request (it's small) so frontend edits show at once.
// ---------------------------------------------------------------------------

import fs from "node:fs/promises";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import { getPropertyDetail } from "../properties/service.js";
import { buildPropertyMeta, injectMeta, parseLang } from "./meta.js";

export interface LinkPreviewOptions {
  clientRoot: string;
}

export async function linkPreviewRoutes(app: FastifyInstance, opts: LinkPreviewOptions): Promise<void> {
  const pageFile = path.join(opts.clientRoot, "nekretnina-detalj.html");

  app.get("/nekretnina-detalj.html", async (request, reply) => {
    const query = request.query as { id?: unknown; lang?: unknown };
    let html = await fs.readFile(pageFile, "utf8");

    // Same ID rule as the API: the ID is what follows the last hyphen
    const slugId = typeof query.id === "string" ? query.id : "";
    const id = slugId.slice(slugId.lastIndexOf("-") + 1);
    const property = /^\d+$/.test(id) ? getPropertyDetail(id) : null;

    if (property) {
      // Behind the hosting proxy (trustProxy) protocol + host are the public ones
      const origin = `${request.protocol}://${request.host}`;
      html = injectMeta(html, buildPropertyMeta(property, parseLang(query.lang), origin));
    }

    return reply.type("text/html; charset=utf-8").send(html);
  });
}
