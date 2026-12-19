# Napomene frontend → backend

Kratka lista stvari koje frontend već koristi ili očekuje od API-ja.
Piše Đorđe (frontend); Relja odlučuje kako i kada.

## Agenti: WhatsApp i Viber

- Kartice agenata (`PV.render.agentCard`) i profil agenta (`page-agent.js`) imaju
  dugmad za WhatsApp i Viber. Detalj nekretnine ih ima za agenta oglasa.
- Broj se trenutno uzima iz `agent.phone`.
- Ako agent ima **poseban** broj za WhatsApp ili Viber, frontend ga već prihvata:
  pošaljite polja `agent.whatsapp` i/ili `agent.viber` (bilo koji format, npr.
  `064 111 2233` ili `+38164…`). Kad postoje, imaju prednost nad `agent.phone`.
  Bez njih se koristi `agent.phone`.
- Logika je u `client/js/renderers.js` → `agentMessengers()` / `intlPhone()`.

## Otvoreno (od ranije)

- Tab **Novogradnja** na stranici Nekretnine šalje `transactionType=sale&newBuild=true`
  — treba filter po `newBuild=true` (npr. ključ `new_build`).
- **Izdvojene nekretnine** na početnoj: prazne dok se ne popuni `FEATURED_PROPERTY_IDS`.

## Ispravke klijenta (decembar 2026)

- **Kontakt agencije** je na sajtu promenjen: +381 69 182 2652 i +381 60 551 1106,
  pro.vizijanekretnine@gmail.com (footer, Kontakt, `AGENCY_PHONE` u `page-property.js`).
  Ako poruke sa formi (Resend) treba da stižu na novi Gmail, to je primalac u
  backend konfiguraciji.
- **Slike, licence i biografije agenata** (Nada Atanasković, Marija Ranisavljević) su na
  frontendu: `client/js/agent-profiles.js` + `client/images/agents/`. Agent se prepoznaje
  po imenu iz feeda. Za njih frontend ima prednost nad `photo` / `shortBio` iz API-ja,
  pa na backendu ne treba ništa za njih.
- **Provizija na oglasu**: blok cene pokazuje „+3% posrednička provizija“ za svaki oglas,
  i za izdavanje. Po cenovniku klijenta zakup je 50% (do 1 god.) – 100% (preko 1 god.)
  prve mesečne zakupnine. To je deo rasporeda cene, nije menjano.
- **Nova strana** `uslovi-poslovanja.html` (Opšti uslovi poslovanja + cenovnik), link u
  footeru svih strana. Statična je; ako postoji sitemap ili mapiranje lepih URL-ova
  (canonical je `https://pro-vizija.rs/uslovi-poslovanja`), treba je dodati.

## Tekstovi (decembar 2026)

- **Bez dugih crta** (— i –) bilo gde na sajtu, i u EN/RU prevodima: klijent traži samo
  običnu crticu (-), a gde ne treba crtica, zarez ili dvotačku. Iz novih EN/RU ključeva
  su uklonjene (15.12); `tools/i18n-check.js` i dalje prolazi.
- **Ime agencije je svuda „ProVizija“** (klijentkinje traže jedno ime, 19.12): na sajtu
  više ne piše „Pro-vizija“ (strana O nama i EN/RU prevodi su usklađeni). Logo ostaje
  „PRO-VIZIJA“, a domen `pro-vizija.rs`. Ako se ime agencije pojavljuje i u mejlovima
  sa servera ili u drugim tekstovima koje šalje backend, treba ga uskladiti.
