# Bloedvlekken Oefenen

Oefen met bloedvlekken: leg een ellips om een vlek, bereken de inslaghoek en zoek op een muur waar de druppels vandaan kwamen, of herken een heel patroon. Elk antwoord wordt meteen nagekeken.

*English: practise measuring bloodstains: fit an ellipse, calculate the angle of impact and find the point of convergence on a wall, and recognise transfer, swipe, wipe, cast-off, impact and void patterns, with an answer key for every exercise. Use the English button at the top right.*

![Een gemeten vlek, nagekeken](docs/vlek.png)

**Alle vlekken zijn door het programma getekend. Er zit geen foto van echt bloed in.**

## Gebruiken

1. Download `Bloodstain-Practice.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies bovenaan *Eén vlek*, *Hele muur* of *Patronen*.

Installeren is niet nodig.

## Wat het kan

- **Eén vlek:** leg de ellips om de vlek, zet de pijl in de looprichting en bereken de inslaghoek zelf. Je ziet daarna apart of het meten of het rekenen misging, bijvoorbeeld een meegemeten staart of een rekenmachine op radialen.
- **Hele muur:** meet minstens vier vlekken, zet het convergentiepunt en bereken hoe ver de bron van de muur was. Op de hogere niveaus zitten er vlekken tussen die bijna rond zijn of niet bij deze bron horen.
- **Patronen:** herken een contactafdruk, swipe, wipe, cast-off of slagpatroon, zet een pijl in de bewegingsrichting en leg de omtrek van een voorwerp op de afdruk of de leegte (void). Op de hogere niveaus is de richting soms niet te bepalen en lijken twee voorwerpen op elkaar.
- **Drie niveaus:** van een duidelijke vlek op een glad vlak tot een kleine vlek met een ruwe rand, staart en losse spatjes.
- **Jouw afwijking:** het programma houdt bij hoeveel graden je ernaast zit, en of je gemiddeld te hoog of te laag uitkomt.
- **Codes:** een code zoals `V2-4821` geeft altijd dezelfde oefening, zodat je die kunt delen.

![Convergentiepunt op een muur](docs/muur.png)

![Een leegte in een slagpatroon](docs/patroon.jpg)

## Hoe het rekent

Elke vlek begint als een ellips waarvoor geldt: sin(inslaghoek) = breedte / lengte. Daaromheen tekent het programma een staart, uitlopers, losse spatjes en een ruwe rand. Een test controleert dat een zorgvuldig gelegde ellips ook echt het goede antwoord geeft. Dat gaat op in 98% van de oefeningen of meer op niveau 1, minstens 95% op niveau 2 en minstens 88% op niveau 3.

Op de muur vliegen alle druppels in een rechte lijn vanaf één punt. De afstand tot de muur per vlek is de afstand tot het convergentiepunt × tan(inslaghoek).

Bij *Patronen* volgt cast-off uit een voorwerp dat in een cirkel naar de muur zwaait: elke druppel laat los langs de raaklijn en vliegt recht door. Een slagpatroon komt uit één punt voor de muur, en een leegte is de plek waar een voorwerp de spatten tegenhield. Vegen en afdrukken zijn getekend naar beschrijvingen, niet uitgerekend.

| Onderdeel | Goed bij hoogstens |
| --- | --- |
| Inslaghoek | de hoek die hoort bij 5% afwijking in breedte / lengte |
| Richting | 5°, oplopend tot 30° bij bijna ronde vlekken |
| Convergentiepunt | 6 cm |
| Afstand tot de muur | 15% |
| Richting bij Patronen | 20° |

Deze grenzen zijn een eigen keuze en komen niet uit een norm.

## Waar je op moet letten

- Dit is oefenmateriaal. Gebruik het niet voor zaken.
- Bij echt bloed wijkt de vorm af door ondergrond, druppelgrootte en snelheid. Op een deel van de stoffen komt de hoek te laag uit (Drazdik e.a.).
- Echte druppels volgen een kromme baan. Met rechte lijnen komt de geschatte hoogte van de bron te hoog uit (Laan e.a.).
- Echte vegen zijn lastiger dan in deze oefening. In een test met 12 analisten was 32% van de indelingen in swipe of wipe fout (Yuen e.a.).
- Een voorwerp dat past, bewijst niet dat het dat voorwerp was.
- Druppelsporen, slagaderlijk bloed, uitgeademd bloed en mengvormen zitten er niet in.
- Getest in Chromium, op computerformaat en telefoonformaat. Niet getest in Firefox en Safari, en niet beoordeeld door een bloedspoordeskundige.

## Internet en updates

Alles gebeurt op je eigen apparaat; ook je resultaten blijven daar. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Bronnen

- [AAFS Standards Board, Technical Report 033 (2017)](https://www.aafs.org/sites/default/files/media/documents/033_TR_e1_2017.pdf): termen en definities
- [Liscio & Moore, JBPA 35(3)](https://www.crime-scene-investigator.net/accuracy-of-digital-ellipse-marking-for-bloodstain-pattern-analysis.html): nauwkeurigheid van ellipsen op het scherm
- [Connolly e.a. (2012)](https://doi.org/10.1016/j.forsciint.2012.09.009): fouten in de inslaghoek binnen één patroon
- [Camana (2013)](https://doi.org/10.1016/j.forsciint.2013.04.019): het convergentiegebied en de onzekerheid ervan
- [Joris e.a. (2022)](https://doi.org/10.1016/j.forsciint.2022.111211): fouten in het gebied van oorsprong
- [Laan e.a. (2015)](https://doi.org/10.1038/srep11461): rechte lijnen tegenover zwaartekracht en luchtweerstand
- [Drazdik e.a. (2024)](https://doi.org/10.1016/j.forsciint.2024.112096): inslaghoek op stoffen
- [Gardner (2002)](https://ojp.gov/ncjrs/virtual-library/abstracts/directionality-swipe-patterns): de richting van een veeg; alleen de samenvatting gelezen
- [Yuen e.a. (2017)](https://doi.org/10.1111/1556-4029.13298): hoe vaak swipe, wipe en richting verkeerd worden gelezen; alleen de samenvatting gelezen
- [Williams e.a. (2018)](https://doi.org/10.1111/1556-4029.13855): cast-off van een zwaaiend voorwerp
- [McCleary e.a. (2021)](https://doi.org/10.1016/j.forsciint.2020.110628): cast-off als rechte sporen van elliptische vlekken; alleen de samenvatting gelezen
- [LibreTexts, Bloodstain patterns](https://workforce.libretexts.org/Courses/Hartnell_College/The_Introduction_to_the_Forensic_Sciences/10%3A_Bloodstain_Pattern_Analysis/10.02%3A_Bloodstain_patterns): afdrukken, vegen en leegtes

## Voor ontwikkelaars

JavaScript in één HTML-bestand, omdat het dan zonder installatie werkt. Er zijn geen dependencies. `stain.js` maakt de vlekken en de muur, `pattern.js` de patronen, `exercise.js` de oefeningen en de score, `view.js` tekent, `app.js` is de interface, `pattern-view.js` het deel daarvan voor *Patronen*, en `text.js` bevat de teksten. De bestanden die met `kit` beginnen zijn in elke tool uit [tool-starter](https://github.com/svgbml/tool-starter) hetzelfde. Een wijziging in `stain.js`, `pattern.js` of `exercise.js` verandert de oefeningen achter bestaande codes.

```
node --test       # tests
node build.js     # maakt dist/Bloodstain-Practice.html
node look.js      # doet de oefeningen in een browser en maakt schermafbeeldingen (heeft Playwright nodig)
```

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, schrijf in `NIEUWS.md` wat er nieuw is en start bij *Actions* de workflow *Release*. Die maakt de release en zet het programma op de branch `program`, waar de updater kijkt.
