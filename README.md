# Rudnická rokle | Motokrosová trať

**Maturitní práce z odborné oblasti – Vlastní zakázka WWW**

| | |
| --- | --- |
| Autor | Vojtěch Taclík, I4.C |
| Vedoucí práce | Bc. Ondřej Pacner |
| Obor | 18-20-M/01 Informační technologie – Multimediální komunikace |
| Školní rok | 2026/27 |

Web pro motokrosový areál Rudnická rokle v Rudníku: start, závody, tréninky, informace o trati, aktuality a kontakt. Web běží na redakčním systému **Grav** s vlastní šablonou a upravenou administrací, takže obsah zvládne spravovat i provozovatel areálu bez znalosti programování.

## Odkazy

| Co | Odkaz | Poznámka |
| --- | --- | --- |
| Web (testovací hosting) | [rrtest.ct.ws](https://rrtest.ct.ws) | Grav verze webu na hostingu InfinityFree. Ostrá doména zatím není. |
| Administrace | [rrtest.ct.ws/admin](https://rrtest.ct.ws/admin) | Přihlašovací údaje pošlu zvlášť. |
| Wireframy ve Figmě | [Rudnická rokle — wireframy](https://www.figma.com/design/Zmh0Tp3umbHc7YfHjl7IKT) | Stránky „Wireframy – desktop“ a „Wireframy – mobil“. |
| Design manuál | [otevřít online](https://tacekvojta.github.io/rudnicka-rokle-maturitni-prace/design-manual/) | Barvy, písmo, mřížka, komponenty. Zdroj ve složce [`design-manual`](design-manual). |
| Teaser 16:9 | [rudnicka-rokle-teaser.mp4](teaser/rudnicka-rokle-teaser.mp4) | Propagační video na šířku. |
| Teaser 9:16 | [rudnicka-rokle-teaser-9x16.mp4](teaser/rudnicka-rokle-teaser-9x16.mp4) | Verze na výšku pro sociální sítě. |

## Obsah repozitáře

| Složka | Obsah |
| --- | --- |
| [`grav`](grav) | Kompletní Grav verze webu: systém, šablona, pluginy, stránky s obsahem a obrázky. Bez uživatelských účtů a hesel. |
| [`grav/user/themes/rudnicka`](grav/user/themes/rudnicka) | Vlastní šablona webu (Twig, CSS, JavaScript). |
| [`grav/user/plugins/obsah`](grav/user/plugins/obsah) | Vlastní plugin: úpravy administrace, živý náhled, stav tratě, údržba, návod. |
| [`grav/user/pages`](grav/user/pages) | Obsah webu (stránky, závody, aktuality) v Markdownu. |
| [`wireframy`](wireframy) | Černobílé wireframy: 10 obrazovek pro počítač (1440 px) a 11 pro mobil (390 px). |
| [`design-manual`](design-manual) | Design manuál webu v HTML. |
| [`teaser`](teaser) | Propagační video ve dvou formátech. |

## Wireframy

### Počítač (1440 px)

| | | | | |
| :---: | :---: | :---: | :---: | :---: |
| <img src="wireframy/pc/01-start.png" width="150"><br>Start | <img src="wireframy/pc/02-zavody.png" width="150"><br>Závody | <img src="wireframy/pc/03-treninky.png" width="150"><br>Tréninky | <img src="wireframy/pc/04-o-trati.png" width="150"><br>O trati | <img src="wireframy/pc/05-aktuality.png" width="150"><br>Aktuality |
| <img src="wireframy/pc/06-aktualita-detail.png" width="150"><br>Detail aktuality | <img src="wireframy/pc/07-kontakt.png" width="150"><br>Kontakt | <img src="wireframy/pc/08-okno-akce.png" width="150"><br>Okno akce | <img src="wireframy/pc/09-udrzba.png" width="150"><br>Údržba | <img src="wireframy/pc/10-404.png" width="150"><br>Stránka 404 |

### Mobil (390 px)

| | | | | | |
| :---: | :---: | :---: | :---: | :---: | :---: |
| <img src="wireframy/mobil/01-start.png" width="110"><br>Start | <img src="wireframy/mobil/02-zavody.png" width="110"><br>Závody | <img src="wireframy/mobil/03-treninky.png" width="110"><br>Tréninky | <img src="wireframy/mobil/04-o-trati.png" width="110"><br>O trati | <img src="wireframy/mobil/05-aktuality.png" width="110"><br>Aktuality | <img src="wireframy/mobil/06-aktualita-detail.png" width="110"><br>Detail aktuality |
| <img src="wireframy/mobil/07-kontakt.png" width="110"><br>Kontakt | <img src="wireframy/mobil/08-okno-akce.png" width="110"><br>Okno akce | <img src="wireframy/mobil/09-udrzba.png" width="110"><br>Údržba | <img src="wireframy/mobil/10-menu.png" width="110"><br>Menu | <img src="wireframy/mobil/11-404.png" width="110"><br>Stránka 404 | |

Popis všech obrazovek je v [`wireframy/README.md`](wireframy/README.md).

## Co web umí

### Pro návštěvníky

- **Start** s videem na pozadí, nejbližším závodem a posledními aktualitami.
- **Závody**: nadcházející závod, archiv s plakáty a okno s detailem akce (program, vstupné, informace pro jezdce, výsledky).
- **Tréninky**: tréninkové dny, ceník, SMX soustředění a pruh „Trať je dočasně uzavřena“, když je trať zavřená.
- **O trati**, **Aktuality** s detailem článku, **Kontakt** s mapou, stránka údržby a vlastní stránka 404.
- Responzivní pro počítač, tablet i mobil, optimalizované obrázky (WebP) a videa, SEO metadata, ikony a manifest webu.

### Pro správce obsahu (administrace)

- Zjednodušená administrace v češtině: v menu jen **Aktuality**, **Závody**, **Tréninky a SMX** a **Návod**.
- Formuláře šité na míru každému typu obsahu (aktualita, závod, tréninky) včetně nahrávání fotek přímo z počítače nebo telefonu.
- **Živý náhled**: vedle formuláře se zobrazuje stránka přesně tak, jak bude na webu, včetně neuložených změn. Přepíná mezi článkem, seznamem a úvodní stránkou a mezi počítačem a telefonem. Upozorní, co chybí (popis obrázku, plakát, výsledky…).
- Přepínač **Stav tratě** (otevřeno / zavřeno), tlačítko **Vypnout / zapnout web** (stránka údržby) a **Vymazat mezipaměť**.
- Přehled s grafem **návštěvnosti webu** a vestavěný **návod** krok za krokem.
- Role **admin** a **editor**: editor upravuje jen obsah, nastavení nevidí.

## Použité technologie

| Oblast | Řešení |
| --- | --- |
| Redakční systém | Grav 2.2 (flat-file CMS, bez databáze) s administrací Admin 2 |
| Šablona | Vlastní šablona `rudnicka` – Twig, CSS, JavaScript |
| Vlastní plugin | `obsah` – PHP + JavaScript |
| Návrh | Figma (wireframy), design manuál v HTML |
| Hosting | InfinityFree, PHP 8.3 |

## Jak spustit web na počítači

1. Stáhněte repozitář (**Code → Download ZIP**) a rozbalte ho.
2. Je potřeba PHP 8.3 nebo novější. Ve složce `grav` spusťte vestavěný server:

   ```
   php -S localhost:8000 system/router.php
   ```

3. Otevřete [localhost:8000](http://localhost:8000).
4. V repozitáři nejsou žádné uživatelské účty, proto vás web nejdřív přesměruje do administrace a nabídne vytvoření účtu správce. Po jeho vytvoření se web zobrazí normálně.

Alternativně stačí nahrát obsah složky `grav` na libovolný PHP hosting (Apache s `.htaccess`).
