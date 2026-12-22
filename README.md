# Grand Theft Meeuw Nijmegen

Een open-world browsergame van Nijmegen en omstreken, in de geest van GTA maar dan met meeuwen, discodip en Vierdaagsekruisjes. Je loopt, fietst, rijdt, vaart, vliegt en zweeft als meeuw door Nijmegen, Lent, Oosterhout, Elst, Beuningen, Weurt, Wijchen, Malden, Heilig Landstichting en de Ooijpolder. De hele wereld komt uit Nederlandse open data: elk gebouw, elke boom, elke straat en elke dijk staat waar hij in het echt staat.

- Gebied: 17 × 17 km, RD x 176000–193000 en y 422000–439000.
- Techniek: Three.js r170 via een importmap, ES-modules zonder build-stap. De speler en auto gebruiken GLB-modellen uit Blender met een procedurele fallback. Alle geluid wordt met Web Audio gemaakt, er zijn geen geluidsbestanden.
- Taal van het spel: Nederlands, met een vleugje Nimweegs.
- Actuele release: **1.14.0**; zie [CHANGELOG.md](CHANGELOG.md) voor de wijzigingen.

## Inhoud

1. [Spelen](#spelen)
2. [Besturing](#besturing)
3. [Gameplay](#gameplay)
4. [Nijmegen in het spel](#nijmegen-in-het-spel)
5. [Samen spelen](#samen-spelen)
6. [Databronnen](#databronnen)
7. [Data opnieuw maken](#data-opnieuw-maken)
8. [Dataformaten](#dataformaten)
9. [Code](#code)
10. [Ontwikkelen en testen](#ontwikkelen-en-testen)
11. [Uitrollen](#uitrollen)
12. [Roadmap](#roadmap)
13. [Bekende beperkingen en ideeën](#bekende-beperkingen-en-ideeën)

## Spelen

Je kunt op drie manieren spelen:

- **Als artifact in Claude.**
- **Via GitHub Pages**, vanuit de repo `sirolf102253/grand-theft-meeuw-nijmegen` (branch `main`).
- **Lokaal**, met een willekeurige statische webserver:

```sh
cd grand-theft-meeuw-nijmegen
python3 -m http.server 8000
# open http://localhost:8000
```

Op een telefoon zet je het spel op je startscherm met de knop **📲 Op startscherm zetten** op het openingsscherm of in het menu. In Chrome en op Android vraagt de browser het dan zelf; op iPhone en iPad legt het spel uit hoe het via Delen werkt. Het spel start daarna schermvullend, met een eigen icoon. `manifest.webmanifest`, de iconen en de service worker (`sw.js`, die code altijd eerst vers ophaalt) staan naast `index.html`.

Het introscherm laat je bij een safe house beginnen, of op een ontgrendelde plek onder "Of begin bij". Nieuwe spelers krijgen eerst de korte intro over de beet van een radioactieve meeuw. Bestaande spelers kunnen met **Doorgaan** verder spelen. Via **Nieuwe game**, op het title screen of in het menu, wis je na bevestiging je geld, gekochte skins, wapens, upgrades (inclusief RU-skills), accessoires, verzamelitems, klussen, kruisjes, friet, records, bendereputatie, safe houses en gevonden gym-geheimen; je instellingen, multiplayerinstellingen en je zelfgemaakte character blijven bewaard. In de intro maak je met **Maak je character** je eigen shirt, broek, huidskleur, haarkleur en kapsel, met een live voorbeeld. De standaardoutfit is **Nijmeegs blauw**. Met **Startlocatie** kies je waar je lopend begint: standaard bij een safe house, op een ontgrendelde plek of op een verrassingslocatie binnen je ontgrendelde plekken.

### Je spel overzetten naar een ander apparaat

Je voortgang staat in de browser waarin je speelt (`localStorage`). Met **Spel overzetten**, op het startscherm en in het menu, neem je hem mee, bijvoorbeeld van je telefoon naar je pc:

- **Code:** kies op je telefoon **Maak een code** en vul die op je pc in. Beide apparaten moeten open staan. Het spel gaat versleuteld en rechtstreeks van browser naar browser; openbare relays brengen de twee alleen met elkaar in contact. Op sommige netwerken lukt dat niet, gebruik dan de link.
- **Link:** **Deel een link** maakt een link waar je hele spel in zit, achter het `#`, zodat hij niet naar de webserver gaat. Wie de link heeft, kan je spel overnemen, dus stuur hem alleen naar jezelf.

Voordat er iets wordt vervangen, zie je welk spel is gevonden en welk spel er al staat. Het is een kopie op dat moment: daarna lopen de apparaten niet gelijk. Een klus waar je mee bezig bent en je sterren gaan niet mee; beeldkwaliteit en geluid blijven per apparaat. De code staat in `transfer.js`.

## Besturing

| | Toetsenbord | Telefoon |
|---|---|---|
| Lopen | WASD of pijltjes, Shift rennen, Spatie springen | joystick, Rennen, Spring |
| Fiets | W trappen, Shift e-bike, Spatie remmen, T bel | joystick, knoppen |
| Paard | W/S stappen en remmen, A/D sturen, Shift galop, Spatie springen, T hinnek | joystick, Galop, Spring |
| Auto | W/S gas en rem, A/D sturen, Shift turbo, Spatie handrem | joystick, Turbo, Rem |
| Boot | als de auto, alleen op water | joystick, Turbo, Stop |
| Vliegtuig | W stijgen, S dalen, A/D bochten, Shift vol gas, Ctrl langzaam | joystick, Gas, Rem |
| Traumaheli | Spatie/E stijgen, Ctrl/Q dalen, W/S vooruit en achteruit, A/D draaien, Shift snel | joystick, knoppen |
| Meeuw | Spatie flappen, sturen als het vliegtuig, G meeuwpoep, landen op daken kan; vliegen verbruikt energie en rust herstelt die | joystick, Snel, Flap, 💩 Poep |
| Slaan en wapens | G slaan of het wapen gebruiken, X wisselen | Slaan, tik op het wapen |
| Eerste persoon | C tot "Eerste persoon", klik voor muisbesturing (Esc laat los), W/S lopen, A/D zijwaarts | sleep om rond te kijken |
| Overal | F instappen, stelen, kopen, praten met bendeleden, safe houses gebruiken, studeren, gym-geheimen onderzoeken of uitstappen; I of Rugzak: inventory; 4 of de knop Meeuw: meeuw worden en terug; J klussen; M kaart; N naar het volgende dagdeel; L radio; K krant; E pimpen bij een garage, klusjes met gekke voertuigen en meedoen aan een stadsgebeurtenis; B weer; C camera; R terugzetten; T toeter (te voet: mannenstem “Hé, jong!”); V geluid; H hulp; Esc menu | knoppen bovenin en rechts |

Slepen is rondkijken, scrollen of knijpen is zoomen.

**Nijmeegse toeter.** Te voet speelt T of de toeterknop de lokale mannenstem “Hé, jong!” af. Het geluid staat in `assets/audio/nijmeegse-he.wav`, zodat het niet afhangt van de standaard stem van de browser. Als het bestand niet kan afspelen, wordt alleen een expliciet als mannelijk herkende browserstem gebruikt.

**Camera.** C wisselt tussen achtervolgen, dichtbij, hoog overzicht en eerste persoon. In eerste persoon zie je je knuist of wapen rechtsonder. In voertuigen zit je achter het stuur of in de cockpit. Met een wapen verschijnt een **vizier**, dat rood kleurt als je iemand raakt. Met een pistool, het frikandelkanon of de discodel schuift de achtervolgcamera over je rechterschouder, met het vizier voor je uit.

**Kaart.** M, of tik op de minimap. Zoom in met scrollen, knijpen of de knoppen + en −; ⌖ Hier zoomt in op waar je bent, Alles toont het hele gebied. Sleep om te schuiven. Reizen doe je via **Ga naar** naar een ontgrendelde plek. Ingezoomd staan alle ruim 2000 winkels, cafés en restaurants uit OpenStreetMap met een icoon op de kaart, en met hun naam waar die past; de klassieke cafés in geel. Met het zoekveld vind je een winkel op naam of soort ("Kruidvat", "bakker", "fietsenmaker"): de dichtstbijzijnde eerst, met de afstand.

## Gameplay

### Voertuigen

Je begint lopend. Voertuigen vind je, steel je of koop je:

- **Fietsen.** Pak er een uit een fietsenrek met F, of jat er een van een fietser. Fietsen zijn er gewoon en elektrisch, met een bel. Bij een fietsenmaker koop je een krachtigere E-bike-motor voor € 180: Shift accelereert dan sneller en gaat tot 58 km/u.
- **Paarden.** Bij de manege aan de Victor Westhofflaan in Brakkenstein staan vier paarden in verschillende vachtkleuren. Met F stijg je op en stap je af; W/S bepaalt het tempo, Shift laat je galopperen en Spatie springt. Je paard blijft staan waar je afstapt en je zelfgemaakte character zit er als ruiter op.
- **Auto's.** Geparkeerde auto's langs de stoep kun je stelen; dat levert een wantedster op. Bij autodealers kun je er een kopen voor € 300–700. Voor het politiebureau staan politieauto's; die stelen maakt de politie extra boos. Auto's raken beschadigd: onder 30% gaan ze roken en verliezen ze vermogen, en bij 0 zijn ze total loss.
- **Boten.** Aanlegplaatsen zijn de Waalkade, de Spiegelwaal, het Wijchens Meer, het Maas-Waalkanaal, de Ooijpolder en De Oversteek. Huren kost € 25, of je steelt er een.
- **Vliegtuig.** Een zweefvliegtuig staat op het zweefvliegveld bij Malden.
- **Traumaheli.** Hij staat op het dak van het Radboudumc. Loop het ziekenhuis in en neem de lift.
- **Trein en bus.** Wacht bij een van de 8 treinstations of een van de 706 echte bushaltes. Stations en haltes staan als 🚆 en 🚌 op de minimap en de kaart. Met F stap je in als het voertuig stilstaat; uitstappen kan alleen bij een veilig perron of een halte, nooit tijdens het rijden. De trein kost € 4 en de bus € 2; zwartrijden kan ook. Bussen volgen het wegennet en remmen af voor haltes uit de open data. Ze hebben de Nijmegense Breng-huisstijl: een witte basis, roze dak en streep en blauwe en witte `breng`-logo's.
- **Zonnekarretje.** Op de Lange Hezelstraat rijdt een kleine zonnetrein met een voorwagen, twee wagonnetjes en blauwe zonnepanelen langzaam heen en weer. Het is geïnspireerd op de historische zonne-pendel voor de Oude Stad en is te vinden via **Ga naar** en het ☀️-icoon op de minimap.
- **Windmolens.** Op de drie windmolen-POI's uit de kaartdata staan nu herkenbare windturbines met een betonnen voet, een 34 meter hoge mast, gondel en drie draaiende wieken van 12 meter. Je vindt ze bij Beuningen, Persingen/Scherpenhuizen en Valburg/Homoet; de wieken draaien automatisch mee met de game-loop.
- **Meeuw.** Je kunt een meeuw worden met de knop Meeuw of toets 4. Vliegen verbruikt de meeuwenergiemeter; flappen en versnellen kosten extra. Op de grond en tijdens het lopen laadt de meter weer op. Bij 0% forceert de meeuw een landing en moet je tot minimaal 25% rusten voordat je weer kunt vertrekken. Met **G** of de touchknop **💩 Poep** vuur je een gericht, niet-dodelijk poep-projectiel in de vliegrichting af. Het projectiel volgt een zwaartekrachtbaan en laat een witte spatter achter. Bij een andere speler controleert de ontvanger de baan, afstand en modus voordat de treffer wordt geaccepteerd; de afzender krijgt pas daarna een trefferbevestiging.

### Bendes en safe houses

De bendes **Rooie Dorp**, **Wolfskuil Bende** en **Kakkersbende Heilig Landstichting** hebben elk een gekleurd territorium, een eigen motto en drie benoemde NPC's. Jeffrey, Jerry en Rickey zijn onder meer in het Rooie Dorp te vinden. Loop dichtbij een lid en druk op **F** (of **In/Uit**) voor een dialoog. Praten geeft +2 reputatiepunten, hoogstens één keer per minuut per lid (tot 100); een lid raken kost 12 punten. De schaal loopt van -100 tot 100 en wordt in `nijmegen3d.gangs` bewaard. Leden spawnen alleen in de buurt en verdwijnen weer als je ver weg bent, zodat ze de gewone voetgangerspopulatie niet opblazen.

Daar komen negen fictieve wijk- en dorpsbendes bij. Naast de **Dukenburgse Duivers**, **Lindenbergse Lintjes** en **Goffertse Grijpers** zijn dat de **Lentse Brugwachters**, **Oosterhoutse Knooppunters**, **Elsterse Appelaars**, **Beuningse Baksteencowboys**, **Wijchense Kasteelgeesten** en **Persingse Polderpiraten**. Zo zijn er twaalf bendes met 36 benoemde leden in Nijmeegse wijken en omliggende dorpen. Nieuwe territoria krijgen automatisch een eigen marker, dialoog en afzonderlijk bewaarde reputatie; hun fast-travelplek ontgrendel je door het gebied te bezoeken.

**Klussen.** Een lid biedt je bij een gesprek een klus aan; praat binnen 20 seconden nog een keer om hem aan te nemen. De **fixer** laat je spullen halen (€ 70), de **uitkijk** laat je stickers plakken (€ 80) of meelopen op patrouille (€ 90), en de **baas** laat je rivalen verjagen (€ 130) of iets terugpikken bij een andere bende (€ 160). Vanaf 25 reputatie krijg je een vijfde meer. Bij -25 of lager krijg je geen werk meer, tot je bij de baas voor € 75 een krat bier koopt.

**Patrouilles.** De uitkijk loopt met twee helpers rondjes over het echte stratennet binnen het territorium. Loop je naar ze toe, dan blijven ze staan voor een praatje. Zijn ze vijandig, dan zitten ze achter je aan.

**Invasies.** Om de zeven tot twaalf minuten (de eerste keer iets eerder) trekt een bende op naar een ander gebied, bij voorkeur waar jij bent. Vijf tegen vijf; wie je slaat, bepaalt wie je helpt. Minstens twee rake klappen voor de winnaar leveren € 100 en reputatie op. Winnen de aanvallers, dan houden ze het gebied een kwartier speeltijd bezet. Eerder terugpakken kan met een klus van een van de oorspronkelijke leden (€ 200). Gevechten waar je niet bij bent, worden met een kans van 40% door de aanvallers gewonnen.

**Jelmers huis** staat aan **Frankrijkstraat 1 in Lent**. Daarnaast zijn **Lijsterbesstraat 111**, **Berg en Dalseweg 196**, **Platolaan 494** en **Henriëtte Roland Holstlaan 50 in Elst** safe houses. De adrespunten komen uit PDOK; de entrees liggen op de bijbehorende straat in de TOP10NL-data. Met **F** bij de marker rust je, herstel je energie, wis je wantedsterren, sla je je voortgang op en stel je het safe house in als respawnpunt. Een multiplayer-respawn en een volgende browsersessie gebruiken die gegevens. Alle vijf locaties staan als **Safe house** in **Ga naar**, bij de startlocaties en op de minimap en grote kaart; bendes staan er eveneens.

**Fast travel ontgrendelen.** Een nieuwe game start met alleen de vijf safe houses in **Ga naar** en bij de startlocaties. Kom binnen 160 meter van een andere plek te voet of met een voertuig; dan wordt die plek blijvend ontgrendeld als fast-travel- en startlocatie, tot je een nieuwe game start. De voortgang staat in `nijmegen3d.reizen` en gaat mee met **Spel overzetten**. Bestaande spellen zonder deze sleutel krijgen bij de update eenmalig alle plekken. De kaart heeft geen willekeurige teleport meer; **Ga naar** bij een medespeler blijft wel werken.

### Radio, krant, stunts en boetes

- **Radio** (L, of tik op de zendernaam). Vijf zenders met muziek die het spel zelf maakt, zonder opnamen of bestaande nummers. De dj praat tussendoor in tekst, en hardop als het apparaat een Nederlandse stem heeft. Staat **Muziek** in het menu aan, dan zwijgt de radio.
- **De Nimweegse Koerier** (K). De laatste twaalf berichten over je daden worden bewaard; de krant vult aan met verzonnen stadsnieuws.
- **Schansen.** Acht stuks op open terrein. De eerste sprong levert € 100 plus € 2 per meter op, een verder record € 50 plus € 5 per extra meter, en alle acht samen € 1.000.
- **Pimpen** (E bij een garage, zonder sterren). Kleur € 50, neon € 150, toeter € 100. Neon en toeter blijven op de auto achter als je een andere pakt.
- **Boetes.** Elf flitspalen uit OpenStreetMap: vanaf 54 km/u € 30 plus € 5 per km te hard, hoogstens € 400. Fietsen in de Broerstraat € 65 en rijden € 150, na één waarschuwing. Fietsen zonder licht € 60. Parkeren in het centrum tussen 9 en 21 uur € 45. Een boete is nooit hoger dan wat je hebt.

### Gekke voertuigen

Op vaste plekken (iconen op de kaart) staan een bierfiets, bakfiets, scootmobiel, ijscokar en vuilniswagen. Ze lenen het rijgedrag van de fiets of de auto (`setKind`) en hebben een eigen model, snelheid, toeter en bijverdienste. Andere spelers zien ze ook. Een meegenomen voertuig staat er na een paar minuten weer.

### Café, kapper, panden en geheimen

- **Aan de bar** (E bij een café, bar of kroeg). Pilske € 3, koffie € 2, darten tegen Ome Gerrit om € 20. Bij vijf tipsy volgt een black-out: je wordt elders wakker en bent tot € 50 kwijt.
- **Kapper.** Knippen € 15, verven € 20. Een nieuw kapsel of een nieuw gekochte outfit haalt één ster weg.
- **Panden.** Acht verzonnen panden van € 900 tot € 9.000. De kas loopt op echte tijd door, ook als het spel dicht is, tot zes uur opbrengst.
- **Valkenier.** Drie voltreffers op voetgangers binnen een minuut en de valk komt; 40 seconden volhouden levert € 120 op.
- **Geheimen.** Vier stuks: een keizer rond middernacht op het Valkhof, een dobbelaar bij de Stevenstoren, iets boven de Ooijpolder en een luik in de bunker van Lent.
- **Winkelpuien.** Ligt de deur uit de data in een ander gebouw, dan zoekt `World.streetFront` de dichtstbijzijnde vrije gevel binnen 18 meter.

### Stadsgebeurtenissen

Op elke even speldag, in vaste volgorde: **Dag van Gladiolen**, **Arnhem op bezoek**, **hoogwater** en **vorst**. De agenda staat in de krant. De beloning van een gebeurtenis krijg je één keer per speldag. Het hoogwater is een vulling van het hoogtemodel tot 12,4 m +NAP vanaf de Waal; de sneeuw is een gedeelde uniform in de materialen van de wereld; het ijs ligt alleen op de Spiegelwaal. Gebeurtenissen lopen per speler, niet gedeeld in multiplayer.

### Release-informatie

Het openingsscherm toont **Versie 1.14.0**. De knop **Bekijk changelog** opent het releasepaneel, ook terwijl de wereld nog laadt; in het menu staat **Versie & changelog**. Dezelfde release-informatie staat in `js/release.js` en `CHANGELOG.md`.

### RU-studie en gymnasium-geheimen

Bij de **Radboud Universiteit** staat een 🎓 studiepui bij het Erasmusgebouw. Met **F** of **In/Uit** open je **Studie & skills** en koop je drie eenmalige colleges. De RU-pui staat ook in **Ga naar**, op de minimap en op de grote kaart.

| College | Prijs | Permanent effect |
|---|---:|---|
| Studentenconditie | € 120 | 10% sneller lopen en rennen; stapelt met sportschoenen. |
| Focus & planning | € 160 | Nieuwe energie-items uit eten en drinken werken 25% langer. |
| Meeuwkunde | € 220 | Maximaal 25 extra meeuwenergie en 25% sneller opladen tijdens rust. |

De skills worden als upgrades in `nijmegen3d.shop` bewaard en blijven na een reload actief. Een nieuwe game wist ze weer.

Rond het **Stedelijk Gymnasium** — de school aan de Kronenburgersingel, niet een fitnessgym — zijn drie easter eggs verstopt: de oude **steen bij de entree**, de **eerste fiets** in de stalling en het papier bij de **laatste fiets**. Loop dichtbij en gebruik **F** om ze te onderzoeken. Elke vondst geeft een eigen verhaal, een eenmalige geldbeloning en een verzamelitem; opnieuw interacteren geeft geen dubbele beloning. De geheimen staan bewust niet als iconen op de kaart. Het gymnasium zelf is wel als snel reisdoel toegevoegd. Gevonden geheimen worden in `nijmegen3d.campus` bewaard en een nieuwe game wist ook deze voortgang.

### Klussen (J)

| Klus | Wat |
|---|---|
| Koerier | Haal een pakketje op en bezorg het op tijd in een andere wijk. |
| Taxi | Met een auto mensen ophalen die zwaaien. Snel rijden levert fooi op. |
| Traumaheli | Vlieg vanaf het Radboudumc naar een ongeluk en breng de patiënt terug. |
| Kroegentocht | Vijf cafés in de buurt voor sluitingstijd, altijd met minstens één klassieker. |
| Nijmeegse klassiekers | Op de fiets langs Blonde Pater, Samson, Camelot en Café Jos. |
| Bruggenrace | Met de auto over de Waalbrug en De Oversteek en terug naar het Valkhof. |
| Snelbinder-sprint | Op de fiets van Lent over de Snelbinder naar het station. |
| Frietroof | Als meeuw 5 zakken friet jatten binnen 2 minuten. |
| Lootrun | Verzamel 5 gemarkeerde lootkisten binnen 2,5 minuut; € 150 plus een recordbonus. |
| Wapenjacht | Vind 3 wapenkisten binnen 3 minuten; nieuwe wapens en € 225 plus een recordbonus. |
| Nuilertjacht | Sla de gemarkeerde Nuilert 3 keer neer binnen 3 minuten; € 250 plus een recordbonus en zeldzame drops. |

Van de races, de kroegentochten, de heli-klus en de nieuwe lootmissies worden records bijgehouden. Bij de drie lootmissies is de recordbonus € 75.

### Questgevers

Er zijn 23 Nijmegenaren met een geel **!** boven hun hoofd; op de minimap staan ze als ❗. Loop naar ze toe en ze vragen iets. Het spul haal je bij de dichtstbijzijnde echte winkel van de juiste soort, uit de OpenStreetMap-winkels, of op een vaste plek. Daarna breng je het terug. Klussen met haast hebben een tijdslimiet. Voltooide klussen worden bewaard.

Een paar voorbeelden:

- Tante Mien in Bottendaal: een huulbessem (stofzuiger) bij de elektronicazaak.
- Vierdaagseloper Henk op de Wedren: gladiolen bij de bloemist.
- Mevrouw Verhoeven in Hees: poes Moenen terughalen uit het Kronenburgerpark.
- Toneelspeelster Lotte bij het Mariken-beeld: een spiegel, want de duivel Moenen heeft de hare gestolen.
- Legionair Marcus op het Kops Plateau: een amfoor olijfolie.
- Taxichauffeur Ome Kees op het Keizer Karelplein: een discodel.
- Bruid Jolien bij de Stevenskerk: de trouwringen bij de juwelier, met haast.

De andere questgevers zijn een student op de campus, Opa Harrie, een barman, een NEC-supporter, een visser aan de Waalkade, een boer in Elst, de kasteelvrouw van Wijchen, een oma in Beuningen, een zwemmer bij de Spiegelwaal, een gamer in Dukenburg, een dokter in het Radboud, een orgelman, een natuurliefhebber in de Ooijpolder, een kunstenaar bij De Vasim en een Lentenaar met een lekke band.

De definities staan in `js/quests.js` (`QUESTS`).

### Nieuwe Markt

Aan de **Nieuwe Marktstraat**, nabij de Nieuwe Markt en het Kronenburgerpark, staat een niet-expliciete tippelzone met entreborden, parkeervakmarkering en verlichting. Het gemarkeerde segment loopt volgens de officiële aanwijzing van de kruising met de Lange Hezelstraat tot de fysieke afsluiting halverwege de straat. De borden vermelden de officiële tijden **20:00–02:00**. De zone heeft bewust geen markering op de minimap of grote kaart en staat niet bij **Ga naar** of de startlocaties; je ontdekt haar te voet als easter egg. De fysieke borden, markering, verlichting en locatie-detectie in het spel blijven behouden. Bron: [Aanwijzingsbesluit tippelzone, lokale regelgeving overheid.nl](https://lokaleregelgeving.overheid.nl/CVDR722622).

### Winkels en geld

Verdien geld met klussen en kruisjes en loop naar een echte OSM-winkel. In de buurt verschijnt een hint; met **F** of **In/Uit** open je de winkel, mits er geen voertuiginteractie voorrang heeft. Dezelfde winkelgeometrie bepaalt waar de pui wordt getekend en waar je kunt kopen; een muur tussen jou en de pui blokkeert de aankoop. Winkels die je kunt gebruiken staan binnen 350 meter als **🛍️** op de minimap (maximaal 8 tegelijk). De winkel pauzeert het spel. Zoeken en filters werken in zowel de winkel als de grote kaart; **Actief** en **In bezit** maken de status van elk item duidelijk.

| Winkeltype | Voorbeelden van het specifieke assortiment |
|---|---|
| Supermarkt en buurtwinkel | Verse melk, eieren, volkoren brood, groentepakketten, fruit, pasta, soep en chips |
| Bakker en banketbakker | Wit brood, verse bollen, boter croissants, appeltaart, tompoucen, banketstaaf en slagroomtaart |
| Slager, groenteboer, kaas- en viswinkel | Gehakt, kipfilet, speklappen, aardappelen, aardbeien, jonge en oude kaas, kibbeling en mosselen |
| Snackbar en restaurant | Frikandel speciaal, friet, hamburger, loempia, stamppot, pasta van de chef, vis van de dag en dessert |
| Café, kroeg, bar en slijterij | Cappuccino, latte, thee, pils, speciaalbier, huiswijn, cocktails, gin tonic en bitterballen |
| Kleding-, schoenen- en warenhuizen | Nijmeegse outfits, denim streetwear, sportieve training, caps, mutsen, sjaals, sneakers en wandelschoenen |
| **Nijmeegs Jopie** | Een eigen messenwinkel op de bestaande OSM-locatie: keukenmes, broodmes, zakmes en vlindermes, allemaal als uitrustbaar wapen met een eigen model. Op de kaart herkenbaar aan 🔪 en te vinden via “mes” of “Jopie”. |
| Hunkemöller en lingeriezaken | Niet-expliciete roze en blauwe bh-sets, een zwarte kanten set, sport-bh met legging, satijnen slaapset en fluwelen ochtendjas als selectieerbare outfits |
| Dierenwinkel | Honden- en kattenbrok, vogelvoer, knaagdierenhooi, aquariumplanten, hondenspeeltjes en een zichtbare bandana |
| Boekhandel, kiosk en schrijfwaren | Romans, kookboeken, kinderboeken, stripalbums, wandelgidsen, kranten, puzzelboeken, notitieboeken en pennen |
| Elektronica, telefoons en muziek | Smartphones, laptops, tablets, koptelefoons, speakers, powerbanks, vinyl, cd’s, gitaarsnaren en muziekinstrumenten |
| Sport, outdoor, fiets en auto | Voetballen, tennisrackets, yogamatten, tenten, slaapzakken, fietssloten, fietsverlichting, dashcams en motorolie |
| Bloemist, tuincentrum en cadeauwinkel | Gladiool, rozen, tulpen, kamerplanten, tulpenbollen, tuinhandschoenen, Nijmeegse souvenirs en miniatuur Waalbruggen |
| Woonwinkel, keuken en doe-het-zelf | Stoelen, tafels, banken, koekenpannen, messensets, koffiezetapparaten, hamers, schroevendraaiers en verf |
| Speciaalzaken en horeca | Zonnebrillen, rugzakken, gouden kettingen, horloges, parfums, verzorgingsproducten, feestartikelen en de bestaande wapens en upgrades |

De catalogus bevat ruim 350 unieke artikelen en verschilt per winkeltype. De Nijmeegse specials zorgen voor de humor: denk aan een **Waalbrug-tompouce**, **Mariken-meringue**, **Vierdaagse-blarenpleisters**, een **Nijmeegse meeuw-knuffel**, een **Breng-bus simulator** en **frikandel met discodip**. Ook de niet-expliciete lingerie-outfits hebben lokale edities, van Breng-roze tot de Waalkade. Duurzame producten worden als verzamelitem bewaard, terwijl kleding en accessoires echt door je character gedragen kunnen worden. Upgrades, accessoires en verzamelitems worden direct in `nijmegen3d.shop` bewaard. Energie en tipsy zijn tijdelijk en worden niet bewaard. Gekochte wapens en skins kun je zonder opnieuw te betalen opnieuw uitrusten of selecteren.

Gekochte skins verander je ook via **Skin** in het menu. Ze gelden voor de loper, de fiets, de ruiter en de autokleur. **Nijmeegs blauw** en **NEC rood-groen** blijven gratis; een nieuwe game wist gekochte skins. Je eigen character uit de intro wordt als **Eigen character** bewaard in `nijmegen3d.character` en blijft ook na een nieuwe game beschikbaar.

### Wapens en bloed

Je slaat met je **knuisten**. Zeldzame wapens liggen in een rode lichtstraal en staan als ⭐ op de minimap; een deel kun je ook bij de passende winkel kopen. Wapens worden aan een expliciet **rechterhand-punt** bevestigd, met een greep die bij het wapen past; ook bij een skinwissel blijft het voorwerp in die hand. De slag heeft een aanloop, een krachtige klap en een herstelbeweging. De first-person hand gebruikt dezelfde greep en de echte duur van elk wapen.

| Wapen | Waar |
|---|---|
| Boksbeugel | Lootkisten en de Nuilert; snelle melee met extra kracht. |
| Fietsketting | Lootkisten in de stad; veel bereik voor een melee-wapen. |
| Voorhamer | Zeldzame wapenkisten; langzame, zware klap die meerdere doelwitten voor je raakt. |
| Dubbelloop | Zeldzame wapenkisten; één schot raakt maximaal vier nabijgelegen doelwitten. |
| Gladiool | de Wedren, waar de Vierdaagse finisht |
| Rubberen kip | het Goffertpark |
| Frikandelkanon | een snackbar bij de Grote Markt |
| Loden menukaart | The Black Fox aan het Kelfkensbos; een trage zwaai met extreme knockback. |
| Gladius | elke keer een andere Romeinse plek: het Valkhof, het Kops Plateau, het amfitheater op de Hunerberg, de wachtpost in Heumensoord of De Holdeurn bij Berg en Dal. De Romein laat hem ook vallen. |
| Keukenmes, broodmes, zakmes en vlindermes | Te koop bij **Nijmeegs Jopie**; vier verschillende melee-wapens met eigen bereik, snelheid en model. |
| Discodel | Cafetaria Keizer Karelplein. Na het gooien danst iedereen in de buurt, ook de politie. Een nieuwe ligt er na een minuut. |
| Draagbaar bosbrandje | Te koop bij **Bosbrandje & Co** op het Esdoornplein. G zet het vuurkorfje neer of ruimt het weer op; voetgangers in de buurt springen vrolijk weg en de vlammen en rook blijven animeren. |
| Honkbalknuppel | de sportvelden bij De Goffert |
| Pistool | het Kronenburgerpark |
| Schaamhaarjoint | unieke vondst in het Kronenburgerpark nabij de Kruittoren; geraakte vijanden worden vier seconden felgroen en rennen weg, waarna hun oorspronkelijke kleuren terugkeren; niet in lootkisten |
| Tamboerijn | de tamboerijnvrouw; sla haar en ze laat hem vallen |

Wie je mept, valt om, staat weer op en belt de politie. Bij de voorhamer, dubbelloop, gladius, knuppel en pistool spat een beetje bloed, dat vanzelf verdwijnt. De zeldzame **Nuilert** is een uitzondering: die herken je aan zijn naamkaartje, achtervolgt je te voet of op de fiets en kondigt zijn klap aan. Je mag hem met G straffeloos terugmeppen, zonder heat of wantedsterren; het slaan van andere voetgangers blijft gewoon strafbaar.

### Inventory en loot

Met **I** of de knop **Rugzak** open je de inventory. Daar rust je gevonden wapens direct uit en zie je je loot, aantallen en totale verkoopwaarde. De wallet en minimap laten ook zien wanneer er loot in de buurt is.

- **📦 Lootkisten** langs voetpaden bevatten geld of een item; **🎁 Wapenkisten** bevatten een wapen. Kisten verschijnen geleidelijk rond de speler.
- Voetgangers laten na een klap soms loot vallen. De **Nuilert** laat een wapen en een zeldzaam **Nuilert-embleem** achter.
- Lootitems zijn een telefoon (€ 18), portemonnee (€ 24), horloge (€ 45), gouden ketting (€ 40), metaalschroot (€ 12), Vierdaagsmedaille (€ 55) en Nuilert-embleem (€ 90).
- Verkoop alle losse loot tegelijk bij een winkel in de buurt via de inventory. Je wapens, upgrades en verzamelitems blijven daarbij behouden.
- Wapens en loot worden respectievelijk in `nijmegen3d.wapens` en `nijmegen3d.loot` bewaard en overleven een herlaadbeurt. Een nieuwe game wist ook deze voortgang.

### Arme en rijke buurten

Van bijna elke buurt met minstens 50 inwoners is bekend hoe rijk die is, uit CBS-cijfers: gemiddelde WOZ-waarde, inkomen per inwoner en het aandeel huishoudens met een laag inkomen, vergeleken met heel Nederland. Er zijn vijf stappen: 🥫 arme buurt, 🛒 volksbuurt, 🏘️ gewone buurt, 🌷 welgestelde buurt en 💎 rijke buurt. De stap staat onder de straatnaam.

- **Straatbeeld:** in arme straten liggen zwerfafval en vuilniszakken en staan beklade kastjes, winkelwagens en oude bankstellen. In rijke straten staan heggen, bloembakken, sierlantaarns en laadpalen.
- **Prijzen:** winkels zijn tot 20% goedkoper in arme en tot 30% duurder in rijke buurten. De RU vraagt overal hetzelfde.
- **Fooi en politie:** taxiklanten naar een rijke buurt geven meer fooi, en in rijke buurten loopt je wantedniveau sneller op.
- **Kaart:** de knop **💎 Welvaart** kleurt alle buurten en toont de cijfers van de buurt waar je bent.

### Politie

Overtredingen leveren wantedsterren op: stelen, aanrijden, slaan en schieten. De politie zet de achtervolging in en rijdt je klem; vanaf 4 sterren komt er een politieheli met zoeklicht. Als ze je pakken:

- krijg je een boete en raak je je gejatte friet en je klus kwijt;
- word je vrijgelaten bij het politiebureau aan de Stieltjesstraat.

**Te voet** stopt de politieauto in de buurt en stappen er agenten uit, meer naarmate je meer sterren hebt (hooguit zes, op een telefoon vier).

- **Snelheid:** met één tot drie sterren ren jij net iets harder, met vier of vijf zij. Na een tijdje raken ze buiten adem.
- **Zicht:** ze zien je tot 62 meter ver ('s nachts 42), maar niet door gebouwen. Uit het zicht volgen ze je spoor en zoeken ze rond de plek waar ze je het laatst zagen. Blijf je 12 tot 20 seconden verborgen, dan ben je ontsnapt. Onder de sterren zie je hoe je ervoor staat.
- **Gepakt:** houdt een agent je 1,4 seconde vast, dan ben je opgepakt. Van één agent kun je je losrennen, of sla van je af (dan loopt je wantedniveau op).
- **Duiken:** vanaf twee sterren duikt een agent soms naar je. Spring of draai weg, dan ligt hij zelf even op straat.

De sterren kwijtraken kan ook in een spuiterij: rij langzaam naar binnen (🔧 op de minimap zolang je gezocht wordt). Overspuiten kost € 100.

### Verzamelen en kleine dingen

- 50 Vierdaagsekruisjes, verspreid over de stad, sommige hoog. Wie alles vindt, krijgt € 1000.
- Gejatte friet: als meeuw duik je op mensen met een zak friet.
- De tamboerijnvrouw en de Romeinse legionair lopen soms rond; je krijgt pas een melding als je echt dichtbij bent.
- De Nuilert verschijnt zelden en willekeurig, achtervolgt je en slaat terug. Terugmeppen levert geen politieopvolging op.
- Een reuzenbadeend op de Waal en zwermen meeuwen.
- **Weer.** Het weer wisselt vanzelf en geleidelijk, in ongeveer een halve minuut. Meestal is het zonnig of grijs; een bui is zeldzaam en duurt maar een of twee minuten. B kiest zelf het weer, en in het menu zet je de weerwissel uit.
- **Dag en nacht.** De klok loopt: een speldag duurt 24 minuten, de nacht gaat twee keer zo snel. De zon komt op in het oosten en gaat onder in het westen, met een roze ochtend en een oranje avond. 's Avonds gaan lantaarns, etalages en ramen aan, 's nachts zie je sterren. De klok staat linksboven onder de straatnaam, met het weer erbij (☀️ ⛅ 🌧️ 🌙). De klokken op de stationstoren lopen mee. N springt naar het volgende dagdeel, en in het menu zet je de klok stil.

## Nijmegen in het spel

Gebouwen komen uit de 3D BAG en krijgen een gevelshader met ramen, deuren, winkelpuien en baksteen. Voor bekende plekken is er een eigen stijl of een handgemaakt model.

**Handgemaakte landmarks** (`js/landmarks.js`):

- Valkhof:
  - Stevenskerk;
  - Valkhof met de Sint-Nicolaaskapel en de Barbarossa-ruïne;
  - Belvédère;
  - Museum Het Valkhof, met de schuine zuil en de bestrating van het Kelfkensbos;
  - Kruittoren.
- Grote Markt:
  - Waag;
  - Kerkboog;
  - Mariken-beeld.
- Rond de Marikenstraat:
  - Mariënburgkapel;
  - de Marikenstraat met de loopgalerij op de eerste verdieping: trappen, loopbruggen en leuningen, en je kunt erover lopen;
  - De Lindenberg, met de figuren op het dak en de letters.
- Stad:
  - Station Nijmegen, met de klokkentoren (met lopende klokken) en de luifel, en een doorgang door de hal van het Stationsplein naar de perrons, met de echte winkels van de hal (Albert Heijn to go, Etos, Bruna, Starbucks, Smullers en Julia's) en een vertrekbord;
  - de fontein op het Keizer Karelplein;
  - het Stedelijk Gymnasium;
  - het politiebureau aan de Stieltjesstraat;
  - het stadhuis aan de Burchtstraat, met kruisvensters, frontons, keizerbeelden en de koperen uivormige torenspits;
  - het zonnekarretje op de Lange Hezelstraat, met zonnepanelen en twee wagonnetjes.
- Verder weg:
  - het Goffertstadion (NEC), met tribunes en lichtmasten;
  - de Pannenkoekenboot aan de Waalkade;
  - Orient Plaza;
  - de Grote Kerk in Elst;
  - het zweefvliegveld Malden;
  - de faculteitsgebouwen op de Radboud-campus;
  - de manege in Brakkenstein, met een eigen bord en vier berijdbare paarden.

**Bomen:** de locaties, hoogtes en stamdimensies komen uit AHN. Per locatie kiest het spel deterministisch uit een ronde loofboom, een naaldboom, een smalle populier of een brede wilg, elk met een eigen kroonvorm en groenkleur.

**Bruggen:** de Waalbrug, De Oversteek, de Snelbinder (fietsbrug langs het spoor) en de spoorbrug. Je kunt erover rijden, fietsen en lopen.

**Cafés:** alle horeca uit OpenStreetMap heeft een terras. Café Camelot aan de Grote Markt heeft een eigen gevel: een groen naambord met gouden letters, een gestreepte luifel, lantaarns en een zwaard in de steen op het terras. The Black Fox aan het Kelfkensbos, waar de loden menukaart ligt, heeft een zwart bord met een koperen vossenkop (en staat niet in OpenStreetMap, dus `SHOP_ADD` in `process.py` voegt hem toe). Café de Fiets aan de Grotestraat (in OpenStreetMap nu Café de Burgemeester; `SHOP_RENAME` houdt de oude naam) heeft een bordeauxrood bord en een fiets aan de muur. De klassiekers hebben uithangborden, lichtslingers en grotere terrassen: Café Jos, Camelot, De Blonde Pater, Samson, Grand Café Moenen, The Black Fox en Café de Fiets.

**Rode Dorp:** rond het Esdoornplein krijgt ‘t Rooie Dorp eigen rode dakpannen, een buurtbord, een paviljoen met picknicktafel, een speelplek met schommels en glijbaan, banken, lantaarns en herfstbomen. De nieuwe buurtwinkels **De Rooie Pannen**, **Esdoorn & Zo** en **Bosbrandje & Co** hebben eigen assortimenten en staan als snel reisdoel op de kaart.

**Ondergrond:**

- In heel Nijmegen tussen de Waalkade en de Goffert (van de Wolfskuil tot de Hunnerberg), in de kernen van Lent, Elst, Wijchen en Beuningen, rond de Valerianuslaan in Beuningen en in De Brienenshof in Elst komt alle ondergrond uit de BGT: rijbanen (asfalt of klinkers), rode fietspaden, stoepen, pleinen, bermen, groen en erven. Daar sluiten straten en gebouwen precies op elkaar aan.
- Stoepen en pleinen liggen een stoeprand hoger dan de straat. Wegmarkeringen staan daar alleen op de grote wegen.
- Langs de voet van elk gebouw ligt een zachte contactschaduw op de grond.
- Daarbuiten zijn wegen stroken langs hartlijnen; voetgangersgebieden en pleinen komen wel overal uit de BGT.

## Samen spelen

Spelers zien elkaar lopen, fietsen, rijden, varen en vliegen, met een eigen kleur en een naamkaartje. Met een gekochte **Smartphone** staan ze ook als gekleurde stip op de minimap en grote kaart; de spelerslijst in het menu is altijd zichtbaar. Het werkt overal: op GitHub Pages, lokaal en in het artifact. Claude is er niet voor nodig.

- In het menu onder "Samen spelen" zet je online spelen aan of uit, en kies je naam, kleur en eventueel een **kamercode**.
- Met dezelfde kamercode zien vrienden elkaar, waar ze ook spelen. Zonder code zit je in de openbare lobby.
- Een kamer heeft hooguit 12 spelers.
- "Ga naar" zet je naast een medespeler.
- **Voicechat** (staat standaard uit): je hoort spelers in de buurt, harder als ze dichterbij zijn en links of rechts waar ze staan. Tot 4 meter op vol volume, vanaf 45 meter stil. Kies in het menu **Indrukken om te praten** (houd **P** of 🎙️ ingedrukt) of **Open microfoon**. Zonder microfoon luister je mee. In de spelerslijst kun je iemand dempen. Na herladen komt een open microfoon terug als indrukken om te praten.
- **Online bewaren** (staat standaard aan): je spel gaat elke minuut, en als je het spel wegklikt, naar de server, onder een **herstelcode** van twaalf tekens (zoals `ABCD-2345-EFGH`) die in het menu staat. Vul die op een ander apparaat in bij Spel overzetten; het eerste apparaat hoeft dan niet aan te staan. Daarna bewaren beide apparaten onder dezelfde code: wat het laatst bewaard is, telt. Zet je online bewaren uit, dan wist de server je spel en je plek op de ranglijst.
- **Rijkste meeuwen aller tijden:** de 25 hoogste saldo's die ooit online bewaard zijn, met naam en kleur.

Hoe het werkt (`js/multiplayer.js`):

- Elke speler stuurt tien keer per seconde zijn toestand naar de anderen: positie, richting, voertuig, snelheid, naam en kleur. De anderen glijden er vloeiend naartoe. Wie zes seconden niets stuurt, verdwijnt.
- Er zijn vier verbindingen, die naast elkaar lopen. Een speler die via twee wegen binnenkomt, telt één keer.
  0. **De eigen server** (`server/`, `js/online.js`): een Cloudflare Worker op `meeuw-server.florisdc-123.workers.dev`. Elke kamer (de lobby of `kamer-<code>`) is een Durable Object waar alle spelers met een WebSocket op zitten. De server stuurt elk bericht door, en controleert daarbij dat niemand namens een ander praat. Zolang de server bereikbaar is, beslist hij wie een 💶-drop als eerste oppakt, en bewaart hij drops ook als wie ze liet vallen weggaat. Nieuwkomers krijgen de drops die nog liggen. Valt de server weg, dan lopen de andere verbindingen gewoon door en beslissen de spelers weer onderling.
  1. **Internet, peer-to-peer:** [Trystero](https://github.com/dmotz/trystero) 0.27 via jsDelivr, met WebRTC.
     - Openbare Nostr-relays stellen de browsers alleen aan elkaar voor; de spelgegevens gaan rechtstreeks van browser naar browser, versleuteld.
     - De kamercode is ook het wachtwoord van die kennismaking.
     - Achter heel strenge firewalls kan een rechtstreekse verbinding mislukken; er is geen TURN-server.
  2. **De Claude-room:** als het spel als artifact draait, ook via de `room`-capability van het artifact.
  3. **Tabbladen:** in dezelfde browser via een BroadcastChannel.
- **Voicechat** (`js/voice.js`, regels in `js/voiceData.js`): per paar spelers die allebei voicechat aan hebben een eigen WebRTC-audioverbinding, vanaf 60 meter gelegd en vanaf 80 meter verbroken, met hooguit 8 tegelijk. De server en de andere verbindingen geven alleen de kennismaking door (`rtc`-berichten voor één speler). Het geluid gaat rechtstreeks tussen de browsers, versleuteld, en wordt nergens bewaard; de browsers zien daarbij elkaars IP-adres. Er is geen TURN-server, dus op strenge netwerken kan het mislukken.
- Wat anderen sturen, wordt gecontroleerd voordat het in beeld komt.
- Vanaf twee spelers toont het leaderboard het actuele geldsaldo, hoog naar laag. Spelers kunnen elkaar met hun wapens raken. Het slachtoffer verwerkt de schade lokaal; bij 0 gezondheid volgt een respawn na 4 seconden en verdwijnt het volledige saldo in een gedeelde 💶-drop op de doodlocatie. Wie als eerste binnen bereik is, claimt de drop; dubbele claims leveren nooit dubbel geld op. Dit is peer-to-peer spelplezier, geen volledige anti-cheatoplossing.
- Klussen blijven per speler. Geld en gezondheid worden wel in de multiplayer-toestand gedeeld.

## Databronnen

| Wat | Bron |
|---|---|
| Hoogte (maaiveld) | AHN DTM via PDOK WCS, verwerkt tot een 10 m-raster |
| Bomen | AHN DSM min DTM: lokale maxima van de vegetatiehoogte |
| Gebouwen | 3D BAG LoD1.3 met hoogte; zadeldaken waar het dak schuin is |
| Wegen, spoor, bruggen | BRT TOP10NL wegdeel- en spoorbaandeel-hartlijnen; brugdekhoogte uit de AHN DSM |
| Water | BRT TOP10NL waterdeel-vlakken, waterpeil uit de AHN langs de oever |
| Ondergrond (centrum, pleinen) | BGT via de PDOK OGC API: wegdeel, ondersteunend wegdeel, begroeid en onbegroeid terreindeel |
| Wijk- en buurtnamen | CBS Wijken en Buurten, TOP10NL plaatsen |
| Welvaart per buurt | CBS StatLine Kerncijfers wijken en buurten 2024 (`85984NED`, WOZ en woningen) en 2023 (`85618NED`, inkomen), CC BY 4.0 |
| Luchtfoto | PDOK Luchtfoto Actueel: 1 km-tegels, scherper in het centrum |
| Winkels, horeca, straatmeubilair, kunstwerken | OpenStreetMap (© OpenStreetMap-bijdragers, ODbL) |

Bronvermelding in het spel: "AHN, 3D BAG, BRT TOP10NL, CBS, PDOK luchtfoto, © OpenStreetMap-bijdragers". Logo's van merken, zoals NS en NEC, zitten er bewust niet in.

## Data opnieuw maken

```sh
pip install numpy scipy shapely pillow tifffile imagecodecs pyproj
cd grand-theft-meeuw-nijmegen
python3 tools/fetch.py /tmp/raw              # ruwe data downloaden (honderden MB)
python3 tools/process.py /tmp/raw data   # terrein, gebouwen, bomen, wegen, water, luchtfoto en bruganschluitingen
python3 tools/details.py /tmp/raw data   # straatmeubilair en landmark-contouren uit OSM
python3 tools/hires.py /tmp/raw data     # scherpe luchtfoto's voor het centrum
python3 tools/squares.py data/squares.json   # BGT-voetgangersgebieden (en voetpaden in de centra)
python3 tools/surfaces.py data           # BGT-ondergrond van de gebieden -> surf/*.json
python3 tools/welvaart.py                # CBS-cijfers per buurt -> data/welvaart.json (na meta.json)
```

- `process.py` zet winkelpuien op de dichtstbijzijnde gevel. Waar dat de verkeerde kant is, corrigeert `SHOP_FIX` het; Camelot staat daar al in.
- `process.py` roept daarna `node tools/connect_bridges.mjs data` aan (Node.js 18 of nieuwer). Dat script zoekt gevalideerde aansluitingen tussen brug- en weg-einden, ook over tegelgrenzen, en schrijft ze naar `meta.bridgeConnections`. Los draaien kan met `node tools/connect_bridges.mjs data`; de tests draaien met `node --test tools/connect_bridges.test.mjs`.
- `pack_aerial.py` pakt de luchtfototegels per 2 × 2 km in, voor hosts met een limiet op het aantal bestanden.
- `squares.py` duurt 10–20 minuten, `surfaces.py` ruim een uur. PDOK geeft soms een 500-fout; de scripts splitsen dan het vak in vieren en proberen opnieuw.
- `squares.py` kan met een tweede argument (`voetpad`) alleen die functie ophalen en toevoegen. `surfaces.py data 5,6` haalt alleen die gebieden uit `AREAS` op en voegt ze toe aan de bestaande bundels.

## Dataformaten

Alles in `data/` en `assets/`:

- **Coördinaten:** wereldcoördinaten in meters: `x = RD_x − 176000` (oost), `z = 439000 − RD_y` (zuid), `y` = hoogte t.o.v. NAP. Tegels zijn 1 km² (`i` = kolom, `j` = rij).
- **Gecomprimeerde bestanden:** `terrain.txt`, `blocks/*.json`, `squares.txt` en de tegels in `surf/*.json` zijn gzip in base64. De browser pakt ze uit met `DecompressionStream`.

| Bestand | Inhoud |
|---|---|
| `terrain.txt` | 1700 × 1700 hoogtes en waterpeilen (int16, decimeters, per rij delta-gecodeerd) |
| `meta.json` | straatnamen, buurten en wijken (`areas`), plaatsen, bruggen en hun aansluitankers (`bridgeConnections`), POI's (stations, monumenten), hoogspanningsmasten |
| `blocks/b_I_J.json` | per 2 × 2 km: per km² gebouwen, bomen, wegen, water en brugdekken |
| `overview.jpg`, `overview_small.jpg` | luchtfoto van het hele gebied, voor verre tegels, de minimap en de kaart |
| `tiles/a_I_J.jpg`, `tiles/h_I_J.jpg` | luchtfoto per km², en scherpe tegels voor het centrum (lijst in `hires.json`) |
| `shops.json` | winkels en horeca: `[x, z, nx, nz, breedte, maaiveld, categorie, naam]`; (nx, nz) wijst van de gevel naar de straat |
| `props.json` | straatmeubilair: `[type, x, z, extra]` |
| `landmarks.json` | contouren voor de handgemaakte landmarks |
| `assets/models/player.glb`, `assets/models/car.glb` | Blender-modellen met benoemde ledematen, wielnodes en afzonderlijke materialen voor skins en character-keuzes |
| `squares.txt` | BGT-voetgangersgebieden: `[[soort, ring, gat…]]`, ringen als platte lijst in decimeters; invoer voor `surfaces.py` |
| `surf/b_BI_BJ.json`, `surf/rest.json` | BGT-ondergrond per km² (gzip in base64), gebundeld per 2 × 2 km waar de gebieden liggen en in `rest.json` voor de losse pleinen daarbuiten; geladen met de tegel. Binnen de gebieden alles, daarbuiten de pleinen. Soorten 0 tegels, 1 klinkers, 2 asfalt, 3 klinkerweg, 4 rood asfalt fietspad, 5 rode klinker fietspad, 6 groen, 7 erf, 8 zand/grind |
| `surf/index.json` | de gebieden (rechthoeken) waar de BGT de wegstroken vervangt, en in welke bundel elke tegel zit |

Een item in `bridgeConnections` is `[x, y, z, groep, brugX, brugZ, wegX, wegZ]`. De eerste drie waarden zijn de gedeelde aansluiting; de laatste vier zijn de oorspronkelijke eindpunten, zodat de runtime ook bij samenvallende segmenten het juiste anker kiest. Groep 0 is autoverkeer, 1 fiets/voet en 2 spoor. Bij het laden krijgen beide einden dezelfde positie en hoogte; een gewone weg loopt over maximaal 30 m (45 m voor fiets/voet) geleidelijk naar het brugdek. Spoor gebruikt dezelfde aansluiting met de eigen renderercorrectie van 0,6 m. Beide eindpunten worden na het berekenen van de ramps nog exact op het anker gezet, zodat korte segmenten niet door de ramp van de andere kant worden overschreven.

## Code

Alles in `js/`, zonder bundler:

| Module | Wat |
|---|---|
| `main.js` | opstarten en laden, renderer, lucht en dag/nacht, weer, besturing (toetsenbord en touch), camera (ook eerste persoon, met wapen in beeld en vizier), HUD, minimap en kaart, menu's, inventory en lootverkoop, plekken (`PLACES`), aanlegplaatsen, vliegveld, helipad, arrestatie |
| `world.js` | terreinraster, tegels streamen, gebouwen met de gevelshader en contactschaduw, bomen, wegen, bruggen en decks, water, gedeelde winkelgeometrie en vrije-toegangsqueries, winkelpuien en terrassen, BGT-ondergrond met stoepranden, natuurkunde-queries (`surfaceAt`, `holdDeck`, `passable`, `roadNear`) |
| `landmarks.js` | de handgemaakte gebouwen en hun zones |
| `campusData.js` | RU-studiepui, skilldefinities, gedeelde gymnasiumlayout en easter-egg-data |
| `transfer.js` | spel overzetten naar een ander apparaat: inpakken, controleren, code en link |
| `campus.js` | studie- en gymmarkers, nabijheidsdetectie, eenmalige vondsten en campusopslag |
| `windmills.js` | de drie windturbines op de windmolen-POI's, met mast, gondel en automatisch draaiende wieken |
| `game.js` | de spellaag: lopen (`Walker`), fiets, voetgangers en de Nuilert, verkeer, geparkeerde en dealerauto's, politie, treinen en bussen met echte stations en haltes, klussen, spuiterijen, kruisjes, badeend en meeuwen |
| `gangData.js` | bendes, leden, territoria, safe houses, reputatie-helpers en opslagkeys |
| `travelData.js` | plaats-ID's, ontdekkingsafstand en het filteren en valideren van ontgrendelde reisplekken |
| `extras.js` | radio-knop, krant, schansen, flitspalen, boa, parkeren en pimpen |
| `extrasData.js` | zenders, krantenkoppen, schansen, boetes en prijzen (zonder browser te testen) |
| `sides.js`, `sidesData.js` | café, darts, kapper, panden, valkenier en geheimen; gegevens zonder browser te testen |
| `kinds.js`, `kindsData.js` | gekke voertuigen: modellen, standplaatsen en klusjes; gegevens zonder browser te testen |
| `events.js`, `eventsData.js` | stadsgebeurtenissen: mars, feest, Arnhemmers, hoogwater en vorst; gegevens zonder browser te testen |
| `radio.js` | de muziek en de dj's van de autoradio |
| `gangJobs.js` | bendeklussen, rivalen, beloningen, en wie een invasie wint (zonder browser te testen) |
| `gangAction.js` | patrouilles, klussen en invasies in het spel, met naamloze helpers |
| `gangs.js` | bende- en safe-house-markers, NPC-spawning, dialogen, reputatie, rusten, opslaan en respawnpunten |
| `release.js` | het actuele versienummer en de changelog voor de openingspagina |
| `vehicles.js` | auto (met schade), vliegtuig, boot, meeuw, traumaheli en politieheli |
| `models.js` | GLB laden, materiaalkopieën, kapsels, speler- en autonodes en het rechterhand-punt; valt terug op procedurele modellen als laden mislukt |
| `weapons.js` | knuisten, zeldzame wapens en lootwapens, grepen in de rechterhand, driefasige sla-animatie, bloed en de discodel-party |
| `loot.js` | lootkisten en drops, persistente inventorydata, wapenselectie en de missies Lootrun, Wapenjacht en Nuilertjacht |
| `shops.js` | winkelcatalogus, prijzen, itemgroepen en het vinden van een vrij toegankelijke winkel in de buurt |
| `quests.js` | de 23 questgevers |
| `multiplayer.js` | samen spelen: eigen server, peer-to-peer (Trystero), artifact-room en tabbladen, gevalideerde gevechten en meeuwpoep-projectielen |
| `police.js`, `policeData.js` | agenten te voet: rennen, zien, zoeken, vasthouden en duiken; de regels zonder browser |
| `scatter.js` | bomen, lantaarnpalen, straatmeubilair en rommel: alleen tekenen binnen zicht, verderop met minder detail; onderdelen kleiner dan 3 pixels overslaan |
| `pedsData.js` | hoeveel mensen er voor een winkel mogen staan |
| `voice.js`, `voiceData.js` | voicechat met spelers in de buurt; de regels staan los van de browser |
| `welvaartData.js` | stappen, prijzen, fooi en straatbeeld van arme en rijke buurten |
| `online.js` | de eigen server: kamerverbinding met herverbinden, online bewaren onder een herstelcode, ranglijst |
| `meeuwpoepData.js` | projectielbaan, limieten en validatie van meeuwpoep en treffers |
| `props.js` | straatmeubilair als instanced modellen |
| `audio.js` | alle geluiden, gesynthetiseerd |
| `effects.js` | explosies |

Een paar dingen die handig zijn om te weten:

- **Gevelshader.** Het soort gevel zit in `aWall.z`, als kind + dakhoogte/100:
  - 0 bakstenen huis, 1 flats en kantoren, 2 industrie, 3 kas;
  - 4 oud stadshuis, 5 Museum Het Valkhof, 6 Gymnasium, 7 Marikenstraat;
  - 8 Lindenberg, 9 stationshallen, 10 politiebureau, 11 stadhuis.
- **`STYLE_ZONES`** (`world.js`) wijst een vlak of lijn een gevelsoort en kleur toe. **`LANDMARK_ZONES`** (`landmarks.js`) verbergt BAG-gebouwen waar een handgemaakt model staat.
- **Terreinhoogte.** Het zichtbare terrein is een raster van driehoeken op 10 m. `Terrain.heightAt` volgt precies die driehoeken, zodat lopen, rijden en alles wat op de grond ligt ook op hellingen en taluds exact aansluit. `rawHeightAt` is de vloeiende interpolatie van het hoogtemodel. BGT-vlakken en stoepranden worden op hellingen langs de randen van de terreindriehoeken geknipt (`sliceToMesh`, `meshCuts`); op vlak terrein blijven ze heel (`planarOver`).
- **Hoogte en natuurkunde.** `World.surfaceAt(x, z, yMax)` geeft het hoogste rijdbare oppervlak onder `yMax`. Dat is het terrein of een brugdek; waar decks overlappen wint het dek dat het dichtst bij je hoogte ligt. Extra vloeren, zoals de galerij van de Marikenstraat, voeg je toe met `World.addDeck`.
- **BGT-ondergrond.** Binnen de gebieden uit `surf/index.json` tekent `buildRoads` geen wegstroken, stoepen en bermen voor wegen op maaiveldniveau. De BGT-vlakken (`buildSquares`) nemen het over, met stoepranden. De hartlijnen blijven voor verkeer, voetgangers en de markeringen op grote wegen.
- **Doorgangen.** `WALKWAYS` in `world.js` maakt gebouwen begaanbaar langs een lijn (zoals de stationshal); de camera blijft daar binnen in de gang.
- **Opslag.** Geld, records, wapens, klussen, instellingen en je naam staan in `localStorage` onder `nijmegen3d.*`. Upgrades (inclusief RU-skills), gekochte en actieve accessoires en verzamelitems staan samen in `nijmegen3d.shop`; gevonden gym-geheimen staan in `nijmegen3d.campus`. Bendereputatie staat in `nijmegen3d.gangs`, gedane bendeklussen en bezette gebieden in `nijmegen3d.bendewerk`, dagteller, radiozender, krant, stunts, pimpwerk, afgeronde gebeurtenissen, panden, kapsel en geheimen in `nijmegen3d.extras`, het actieve safe house in `nijmegen3d.safehouse`, de safe-house-resume in `nijmegen3d.resume` en ontgrendelde reisplekken in `nijmegen3d.reizen`. De herstelcode van online bewaren staat in `nijmegen3d.online`; die hoort bij het apparaat en gaat niet mee met een code of link van Spel overzetten.

## Ontwikkelen en testen

- Lokaal serveren met `python3 -m http.server` in de hoofdmap.
- Testen gaat met Playwright en Chromium (SwiftShader). `window.nijmegen` geeft toegang tot `teleport`, `setMode`, `world`, `game`, `gangs`, `campus`, `veh`, `renderer` en meer.
- De bruggenerator, Rode Dorp-winkels, bende-data, safe houses, reputatie, reisprogressie, release-data en campus-data test je zonder extra packages met `node --test tools/*.test.mjs`.
- Genereer de speler- en automodellen opnieuw met Blender 4.2 of nieuwer: `blender -b -P tools/create_models.py`. Het script schrijft `assets/models/player.glb` en `assets/models/car.glb`; Blender is alleen voor het genereren nodig, niet om te spelen.
- De startknop pulseert; klik hem in tests met `{ force: true }`.
- De serverregels (codes, kamers, drops, saves lezen) test je met `node --test tools/server.test.mjs`.
- Multiplayer test je met twee aparte browsercontexten (peer-to-peer over internet, binnen ongeveer 10 seconden verbonden), of met twee pagina's in één context (BroadcastChannel). `window.nijmegen.mp` en `window.nijmegen.weapons` zijn beschikbaar voor tests.

## Uitrollen

- **Broncode:** deze map in de repo `sirolf102253/ages`.
- **GitHub Pages:** de inhoud van `` wordt naar de repo `sirolf102253/grand-theft-meeuw-nijmegen` (branch `main`) gekopieerd.
- **Artifact in Claude:** dezelfde bestanden. Het artifact declareert de `room`-capability als extra verbinding voor samen spelen.
- **Vers verversen:** de service worker haalt HTML, JavaScript en modellen met `cache: 'no-store'` op, ruimt oude `gtm-shell`-caches op en ververst een bestaand venster eenmalig wanneer een nieuwe worker actief wordt. `meta.json` en `shops.json` worden bij het opstarten ook vers opgehaald. Een al openstaand Claude-artifact wordt niet automatisch door een GitHub Pages-deployment bijgewerkt; open voor de nieuwste release de GitHub Pages-versie.

## De server

De map `server/` bevat de code van twee Cloudflare Workers: `worker.js` met de Durable Objects `Kamer` en `Archief`, en `logic.js` met de regels. `gtm-server` (`wrangler.jsonc`) beheert de opslag. Het spel gebruikt `meeuw-server` (`wrangler.meeuw.jsonc`): dezelfde code op dezelfde kamers en spellen, onder een naam die adblockers niet blokkeren. EasyPrivacy blokkeert namelijk elk adres dat met `gtm-server.` begint, omdat het op Google Tag Manager lijkt. Uitrollen: `npx wrangler deploy` en daarna `npx wrangler deploy -c wrangler.meeuw.jsonc` in `server/`, of via de Cloudflare-koppeling van Claude.

| Pad | Wat |
|---|---|
| `GET /` | `{ ok: true }` |
| `GET /kamer/<lobby\|kamer-code>` | WebSocket naar die kamer, hooguit 12 spelers, 60 berichten per seconde, 4 KB per bericht (16 KB voor de kennismaking van voicechat) |
| `PUT /spel/<herstelcode>` | bewaar een spel (de `GTM1.`-tekst van Spel overzetten, hooguit 300 KB); geeft je plek op de ranglijst |
| `GET /spel/<herstelcode>` | haal het bewaarde spel op |
| `DELETE /spel/<herstelcode>` | wis het spel en je plek op de ranglijst |
| `GET /ranglijst` | de 25 hoogste saldo's ooit |

- Spellen staan onder een SHA-256 van de herstelcode, niet onder de code zelf. Per IP-adres kan hooguit 30 keer per minuut een spel bewaard, gehaald of gewist worden; er passen 50.000 spellen in.
- De ranglijst leest geld, naam en kleur uit het bewaarde spel zelf. Spelers houden hun eigen geld bij, dus wie wil valsspelen, kan dat. Het is een spel onder vrienden, geen bank.
- Het gratis Workers-abonnement is ruim genoeg voor een handvol spelers tegelijk. Een speler stuurt tien berichten per seconde; Cloudflare telt twintig WebSocket-berichten als één verzoek.

## Roadmap

- **Meeuwpoep verder uitbreiden.** De eerste speelbare versie heeft een gericht projectiel, zichtbare spatten en gevalideerde multiplayer-hits. Een latere release kan meer projectielvariatie en extra slapstick-effecten toevoegen.
- **Roadmap persistent world (voorstel, eerder roadmap #22).** Een gedeelde wereld die spelers kunnen joinen en waarvan de world-state ook na het verlaten van een sessie behouden blijft. De huidige code ondersteunt al kamers met maximaal 12 spelers via peer-to-peer, de Claude-room en BroadcastChannel, maar heeft geen eigen server of persistente world-state. Hiervoor is nog een gezaghebbende backend en synchronisatie van wereld- en spelerstatus nodig; dit is dus nog niet werkend.

## Bekende beperkingen en ideeën

- Buiten de BGT-gebieden zijn wegen nog stroken met een geschatte breedte. Uitbreiden kan door rechthoeken toe te voegen aan `AREAS` in `tools/surfaces.py` en het script opnieuw te draaien.
- Verkeer en voetgangers volgen de OSM/TOP10NL-hartlijnen, niet de BGT-vlakken.
- Multiplayer: gevechten en geld-drops zijn gedeeld, maar klussen en races blijven lokaal. Zonder TURN-server lukt peer-to-peer niet achter elke firewall.
- De Holdeurn ligt net buiten de kaart; de gladius ligt daar aan de kaartrand.
- The Black Fox staat niet in OpenStreetMap; de plek is Kelfkensbos 32, volgens een gemeentelijke vergunning.
