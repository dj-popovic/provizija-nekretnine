# Završne stvari pre produkcije (dogovoreno 2026-12-14)

Radimo redom, jedan po jedan zadatak, provera posle svakog. Posle #6 staje se i ide detaljno testiranje.

| Red | Zadatak | Status | Napomena |
|-----|---------|--------|----------|
| 1 | Ukloniti unsplash/randomuser iz CSP-a (`server/src/app/app.ts`) | **done** 2026-12-14 | `img-src` je sada samo self, data: i *.relper.com |
| 2 | Novi statični tekstovi klijenta: `data-i18n` ključevi + EN/RU | **done** 2026-12-14, čeka Reljinu proveru u browseru | ~150 novih ključeva (grupe `home.*`, `about.*`, `agents.*`, `contact.*`, `advertise.*`, `stats.*`, `common.ctaAria`); srpski prikaz nepromenjen (dump diff 0); i18n-check "All good." | Tekstovi su u commitima 059a6af / e72dd5b. Faza "S" iz `i18n-plan.md`; posle `node tools/i18n-check.js --update`. Relja posle javlja šta je još ostalo neprevedeno |
| 3 | Prevod novih oglasa (EN/RU) | **done** 2026-12-14 | 121 oglas preveden (Opus agenti, 10 paketa po 12 + 1 ručno). `/api/status`: 157 prevedeno, 0 fali, 0 zastarelih. 410 i 162 upisani ručno (lažni alarmi provere: "0STAVA" sa nulom, "centar grada" ≠ kvart Centar) |
| 4 | Mejl agencije: forme da stižu na pro.vizijanekretnine@gmail.com (`AGENCY_EMAIL`) | todo, prvo dogovor | Zajedno sa #5 |
| 5 | Resend: pravi domen za slanje mejlova | **domen Verified** 2026-12-14; probna kontakt poruka poslata (čeka potvrdu inbox/spam). Lokalni `.env`: novi EMAIL_FROM, AGENCY_EMAIL ostaje Reljin (dev testovi); Render + render.yaml: AGENCY_EMAIL agencije | Domen `pro-vizija.rs`, Reljin Resend nalog ostaje i za produkciju, region EU. Pošiljalac `ProVizija Nekretnine <noreply@pro-vizija.rs>` (sandučić ne treba). Posle Verified: `EMAIL_FROM` + `AGENCY_EMAIL=pro.vizijanekretnine@gmail.com` u `.env` i `render.yaml`, test 4 forme. Danas upiti agentima ne stižu (sandbox šalje samo vlasniku naloga) |
| 6 | Link preview (WhatsApp/Viber/Facebook): naslov, slika i cena oglasa | **done lokalno** 2026-12-14, test na Renderu posle push-a | `server/src/modules/link-preview/` + 10 testova; docs/architecture.md 10.3 | Server ubacuje Open Graph meta za `nekretnina-detalj.html?id=...` (i agent-detalj). Test samo na javnom URL-u (Render), localhost se nikad ne prikazuje |
| — | **Detaljno testiranje (Relja)** | | |
| 7 | Hosting za produkciju (+ `TRUST_PROXY`, disk za snapshot) | poslednje | Bitno, uraditi pažljivo; prvo dogovor kako. Uz to: canonical/og:url su u obliku `/agenti` (bez .html), server to ne služi — lepi URL-ovi ili canonical sa .html. Root + www domena sada vode na Netlify (coming soon) |

## Spisak pre produkcije (dogovoreno 2026-12-17)

Stanje 17.12: Relja je završio svoje testiranje, link za Render ide klijentkinjama da prođu kroz sajt 1-2 dana. Posle njihovog "ok" (ili ispravki) kreće ovo.
Procena: **~2-3 radna dana posla**, realno **~nedelju dana** od njihovog "ok" (čekanje DNS-a, provere, eventualne ispravke).

| # | Šta | Procena | Status |
|---|-----|---------|--------|
| 1 | Ispravke koje klijentkinje pošalju | zavisi | čeka njih |
| 2 | Izbor hostinga + podešavanje (nalog, build, env vars, `TRUST_PROXY`) | pola dana | todo |
| 3 | **Faza 7b: modul za automatski prevod** (posle svakog sync-a prevodi nove/izmenjene oglase preko Claude API-ja, Opus 5.5, Reljin ključ `ANTHROPIC_API_KEY`; slobodan tekst iz formi → srpski u mejlu agencije; smoke test na 1-2 oglasa). Detalji: `i18n-plan.md` sekcija 7. **Nije samo povezivanje ključa: modul još ne postoji.** | ~1 dan | todo |
| 4 | Domen: Cloudflare `pro-vizija.rs` + `www` sa Netlify-a na novi hosting, HTTPS | 1-2 sata | todo |
| 5 | Lepi URL-ovi: `canonical`/`og:url` su `/agenti` (bez .html), server to ne služi → lepi URL-ovi na serveru ili `.html` u linkovima | ~1 sat | todo |
| 6 | Mejl: na novom hostingu env vars (`RESEND_API_KEY`, `EMAIL_FROM`, `AGENCY_EMAIL`) + test sve 4 forme. Resend domen je već Verified, ništa se ne prespaja. Relja proverava da inbox prikazuje "Ime (sa sajta)" kao pošiljaoca | 30 min | todo |
| 7 | Završni test na pravom domenu: sve strane SR/EN/RU, telefon, forme, link preview (WhatsApp) | 2-3 sata | todo |
| 8 | Izdvojene nekretnine na početnoj | 15 min | čeka ID-jeve od klijentkinja |

### Šta hosting mora da ima
- **Radi stalno, ne zaspi** (kao Render free): sync svakog sata i prevodilac rade unutar servera.
- **Disk koji se ne briše pri deploy-u**: snapshot oglasa (fallback) i prevodi koje API napravi posle puštanja. Bez toga se novi prevodi gube sa svakim deploy-om i plaćaju ponovo.
- Proveriti da li je iza proxy-ja (`TRUST_PROXY=true`, inače rate limit vidi sve kao jednu IP adresu).

### Opciono (nije obavezno za puštanje, ~pola sata svako; Relja odlučuje)
- `robots.txt` + `sitemap.xml` (sada ne postoje), za Google.
- Google Search Console.
- Uptime monitor (obaveštenje ako sajt padne).

## Održavanje (na ~2 nedelje)
U Claude Code-u otkucaj **`/odrzavanje`** — ceo postupak je u `.claude/skills/odrzavanje/SKILL.md`. Ukratko, gleda se `<adresa sajta>/api/status` (npr. https://provizija-nekretnine-n12j.onrender.com/api/status):
- `status` = "ok" i `lastSyncError` = null → XML sync radi.
- `translations.missing` / `outdated` > 0 → novi ili izmenjeni oglasi za prevod (`tools/translations/README.md`).
- `unmapped` → vrednosti iz RELPER-a koje sajt još ne zna (tipovi, osobine, grejanje, oprema) sa brojem oglasa. Svaka dobija ključ + sr/en/ru + filter (Reljino pravilo, 15.12). Prazno = sve poznato.

## Render test (14.12)
- Novi servis na Reljinom nalogu: **https://provizija-nekretnine-n12j.onrender.com** (stari na Đorđevom nalogu se ne koristi). Deploy posle push-a: Deploy Hook (`RENDER_DEPLOY_HOOK` u `server/.env`) ili Manual Deploy.

## Domen (14.12)
- Pravi domen je **`pro-vizija.rs`** (sa crticom). Registrar Loopia, DNS na **Cloudflare-u** (pristup ima samo Relja). HTML je imao `provizija.rs` — zamenjeno svuda (canonical, og:url, JSON-LD na 7 strana + docs).
- Resend zapisi su na Cloudflare-u; CNAME `rsend` / `send` moraju biti "DNS only" (ne Proxied) — prebačeno. Cloudflare-ova poruka "Proxying is required…" se ignoriše za ove zapise.
- Pošiljalac: `ProVizija Nekretnine <noreply@pro-vizija.rs>`.

## Nije na listi (odlučeno)
- Novogradnja filter: radi (40 oglasa).
- Izdvojene nekretnine: čeka ID-jeve od klijenta.
- Uslovi poslovanja: ostaju samo u footeru.

## XML feed greška (14.12)
`getaddrinfo ENOTFOUND globator.relper.com`: DNS nije radio na Reljinom računaru
(posle buđenja iz sleep-a). Nije do koda ni do RELPER-a. Posle restarta sync prolazi
(167 oglasa u feedu, 157 prikazano, 10 odbačeno).
