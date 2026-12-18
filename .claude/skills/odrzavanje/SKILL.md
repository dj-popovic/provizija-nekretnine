---
name: odrzavanje
description: Redovno održavanje sajta ProVizija (Relja ga pokreće jednom-dva puta mesečno sa /odrzavanje) — proveri /api/status (sync, prevodi oglasa, nove RELPER vrednosti bez ključa, oglasi koji se ne prikazuju i zašto), odradi sve mehaničke izmene i javi šta čeka Reljinu odluku. Use when Relja types /odrzavanje or asks for "održavanje", "pogledaj status", "ima li nešto novo u feedu".
---

# Održavanje sajta (svakih ~2 nedelje)

Relja pokreće ovo kad uđe u projekat radi održavanja. Odgovaraj na srpskom. Radi redom, posle svakog koraka kratko javi šta si našao. **Ne commituj, ne pushuj i ne deploy-uj bez Reljine komande.**

## 0. Priprema

- `git pull` (Đorđe radi frontend paralelno). Ako ima konflikata, stani i pitaj.
- Pokreni lokalni server: u `server/`, `PORT=3001 npm run dev` (u pozadini). Port 3000 je Reljin drugi projekat. Ako je 3001 zauzet starim serverom ovog projekta, ugasi ga (proveri komandnu liniju procesa) ili koristi 3002.
- Sačekaj u logu "Sync completed successfully". Lokalni server čita isti RELPER XML kao živi sajt, pa daje iste rezultate.
- Živi (test) sajt: https://provizija-nekretnine-n12j.onrender.com (zameni kad pređemo na produkcijski hosting).

## 1. Status: `GET /api/status`

Pogledaj `http://localhost:3001/api/status` (i isti endpoint na živom sajtu).

| Polje | Dobro | Ako nije |
|---|---|---|
| `status`, `lastSyncError` | `"ok"`, `null` | `ENOTFOUND globator.relper.com` lokalno = mreža/DNS na Reljinom računaru (sleep), nije do koda; ponovi sync restartom. Ostale greške = istraži XML / fetch. |
| `numberOfLoadedProperties` | sličan broj kao prošli put (~160 u dec. 2026) | Nagli pad: pogledaj `rejected` (korak 1a). |
| `rejected` | `count: 0` | Korak 1a: **uvek** se ispisuje u izveštaju, i kad je 0. |
| `translations.missing` / `outdated` | `0` / `0` | Korak 2. |
| `unmapped` (sve 4 liste) | prazne | Korak 3. |

## 1a. Oglasi koji se ne prikazuju (`rejected`)

Ovo **uvek** ide u izveštaj (Reljino pravilo, 17.12.2026): broj oglasa iz RELPER feeda koji nisu na sajtu i, za svaki, ID, naslov i razlog. Gledaj `rejected` na **živom** sajtu (to vide posetioci), a lokalno samo ako se razlikuje.

Razlog prevedi Relji na srpski i reci šta treba da se uradi u RELPER-u:

| `reason` | Značenje | Ko rešava |
|---|---|---|
| `missing id_agent` | oglasu nije dodeljen agent | agencija u RELPER-u dodeli agenta; oglas se sam pojavi pri sledećem sync-u |
| `deleted` | oglas je obrisan u RELPER-u | niko, očekivano |
| `missing city` / `missing property_name` | nema grad / naslov | agencija dopuni u RELPER-u |
| `invalid or missing price: …` | nema cenu ili nije broj | agencija upiše cenu (1 € se prikazuje kao "na upit", ne odbija se) |
| `invalid or missing surface: …` | nema kvadraturu (placevi smeju samo površinu placa) | agencija upiše kvadraturu |
| `unknown purpose_id: …` | ni prodaja ni izdavanje | proveri XML; ako je nova vrsta, javi Relji |
| `missing property_id` / `normalization failed (unknown reason)` | pokvaren zapis | istraži XML zapis, javi Relji |

Kod se ne menja zbog odbijenih oglasa, osim ako Relja tako odluči. Pravilo "bez agenta = ne prikazuje se" je namerno.

Primer za izveštaj (tabela): ID · naslov (skraćen) · razlog na srpskom.

## 2. Prevodi oglasa (EN/RU)

Ako `missing` ili `outdated` > 0: postupak iz `tools/translations/README.md` (export u scratch folder → prevod (malo oglasa: sam; mnogo: Opus agenti po paketima) → `merge-batches.js` → spot-check → restart servera → `/api/status` opet 0/0).

- Pravila prevoda su u `tools/translations/instructions.md`. Klijent ne želi **duge crte (– —) nigde na sajtu**, samo `-`.
- Ako merge odbije oglas, proveri da li je lažni alarm (npr. "0STAVA" sa nulom, "centar grada" ≠ kvart "Centar") pre ponovnog prevoda.

## 3. Nove RELPER vrednosti (`unmapped`)

Svaka vrednost iz `unmapped` (sa brojem oglasa koji je imaju) **obavezno** dobija ključ i prevod (Reljino pravilo, 15.12.2026). Prvo Relji predloži tabelu: RELPER vrednost → ključ → SR / EN / RU naziv → ikonica, pa uradi.

**Kvadratić na oglasu se dodaje uvek. Filter u "Više filtera" se dodaje SAMO kad Relja to potvrdi** — za svaku vrednost ga pitaj posebno.

| Lista | Gde se dodaje |
|---|---|
| `features` (`<other>`) | `FEATURES` u `server/src/modules/xml-sync/normalizer.ts` (ključ malim slovima) · `FEATURE_PRIORITY` u `server/src/modules/properties/service.ts` (redosled kvadratića; infrastruktura i u `INFRASTRUCTURE_FEATURES`, dozvole u `PERMIT_FEATURES`) · `enum.feature` u `client/i18n/sr.js`, `en.js`, `ru.js` · ikonica u `PV.maps.feature.icon` (`client/js/renderers.js`, Bootstrap Icons 1.11.1). Filter (tek uz potvrdu): `AMENITY_KEYS` ili `INFRA_KEYS` u `client/js/page-properties.js`. Ako Relja kaže da vrednost nije za prikaz: `IGNORED_OTHER` u normalizer.ts. |
| `equipment` | `EQUIPMENT` u normalizer.ts · `EQUIPMENT_ORDER` u service.ts (kvadratići na oglasu) · `enum.equipment` sr/en/ru · `PV.maps.equipment.icon`. Filter (tek uz potvrdu): `CHIP_GROUPS.equipment.keys` u page-properties.js. |
| `heating` | `HEATING` u normalizer.ts (tačan RELPER tekst, osetljivo na velika slova) · `enum.heating` sr/en/ru · `CHIP_GROUPS.heating.keys` u page-properties.js (grejanje je deo specifikacije oglasa; nepoznata vrednost se u filteru već vidi na srpskom). |
| `propertyTypes` | Novi tip nekretnine je veća izmena (pravila tipa, čipovi, forma "Oglasite"). Samo javi Relji i predloži plan, ne radi sam. |

Uz svaku izmenu:
- test u `server/src/modules/xml-sync/__tests__/normalizer.test.ts` (mapiranje),
- spisak ključeva u `docs/data-model.md` i `docs/api-contract.md`,
- `node tools/i18n-check.js` mora reći "All good." (rečnici imaju CRLF prelome — skripte koje ih menjaju moraju da ih sačuvaju).

## 4. Provere pre izveštaja

- `server/`: `npx vitest run`, `npx tsc --noEmit`, `npx eslint src`
- `node tools/i18n-check.js`
- `tools/i18n-page-test.js` (uputstvo u zaglavlju fajla; jsdom instaliraj u scratch folder) za `nekretnine.html` i nekoliko oglasa sa novim vrednostima
- `/api/status`: `unmapped` prazan, prevodi 0/0

## 5. Izveštaj Relji

Kratko, na srpskom: šta je bilo, **oglasi koji se ne prikazuju (broj + tabela ID / naslov / razlog, iz koraka 1a, uvek)**, šta je urađeno, šta čeka njegovu odluku (filteri, novi tipovi), predlog commit poruke. Commit / push / deploy tek na njegovu komandu:

- commit: `git -c user.name="Relja Opacic" -c user.email="opacicrelja@gmail.com" commit -F <fajl>`, poruka srpski ASCII + `Co-Authored-By` red
- deploy na Render (posle push-a): `curl -X POST "$RENDER_DEPLOY_HOOK"` (vrednost je u `server/.env`, ne ide u git)
