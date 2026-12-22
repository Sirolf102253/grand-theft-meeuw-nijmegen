export const GAME_VERSION = '1.14.0';

export const CHANGELOG = [
  {
    version: '1.14.0', date: '2026-12-22', title: 'Agenten te voet',
    changes: [
      'Achtervolgingen te voet: agenten stappen uit hun auto en rennen achter je aan, om gebouwen heen en via de weg die jij nam.',
      'Agenten zien niet meer door muren. Uit het zicht zoeken ze rond de plek waar ze je het laatst zagen. Onder de sterren staat of ze je zien en hoelang je nog verborgen moet blijven.',
      'Je bent pas opgepakt als een agent je echt vasthoudt. Ruk je los of sla. Vanaf twee sterren duiken ze ook naar je: spring op tijd weg.',
    ],
  },
  {
    version: '1.13.1', date: '2026-12-22', title: 'Vlotter, en geen drommen voor winkels',
    changes: [
      'Het spel loopt een stuk lichter: bomen verderop krijgen minder detail, en straatmeubilair, lantaarnpalen, zwerfafval en kleine onderdelen van verre monumenten worden alleen getekend waar je ze kunt zien.',
      'Geen drommen mensen meer voor winkels: hooguit twee per winkel, met wat ruimte ertussen.',
    ],
  },
  {
    version: '1.13.0', date: '2026-12-22', title: 'Voicechat, arme en rijke buurten',
    changes: [
      'Voicechat met spelers in je buurt: hoe dichterbij, hoe harder, en vanaf 45 meter hoor je elkaar niet meer. Zet hem aan in het menu onder Samen spelen: met een knop (P of 🎙️) of met een open microfoon. Zonder microfoon kun je meeluisteren, en je kunt elke speler dempen.',
      'Arme en rijke buurten, op basis van CBS-cijfers over WOZ-waarde en inkomen: zwerfafval, vuilniszakken en beklade kastjes tegenover heggen, bloembakken en laadpalen.',
      'Winkels zijn in arme buurten tot 20% goedkoper en in rijke tot 30% duurder. Taxiklanten naar rijke buurten geven meer fooi, en de politie is er sneller gebeld.',
      'De knop Welvaart op de kaart kleurt elke buurt en toont de cijfers van de buurt waar je bent.',
      'Je wapen zit nu echt in je rechterhand.',
      'Online bewaren, de ranglijst en samen spelen via de server werken ook met een adblocker: die blokkeerde het oude serveradres.',
    ],
  },
  {
    version: '1.12.0', date: '2026-12-22', title: 'Echte adressen voor safe houses',
    changes: [
      'Jelmers huis verhuist van de fictieve locatie in de Wolfskuil naar Frankrijkstraat 1 in Lent.',
      'Drie extra safe houses en startlocaties: Berg en Dalseweg 196 in Nijmegen, Platolaan 494 in Nijmegen en Henriëtte Roland Holstlaan 50 in Elst.',
      'Alle vijf safe houses zijn direct beschikbaar als fast-travel- en startlocatie. Adrespunten komen uit PDOK; entrees zijn op de juiste straat in de TOP10NL-data geplaatst.',
    ],
  },
  {
    version: '1.11.1', date: '2026-12-22', title: 'Online bewaren zegt wat er mis is',
    changes: [
      'Kan je spel even niet online bewaard worden, dan zegt het menu nu waarom: offline, een drukke server, of een server die vanaf dit apparaat niet te bereiken is (bijvoorbeeld door een adblocker).',
      "Na zo'n fout probeert het spel het na 15 seconden opnieuw, en meteen als je terugkomt in de app of weer online bent.",
      'Wegklikken op je telefoon geeft geen valse foutmelding meer als het laatste bewaren onderweg wordt afgebroken.',
    ],
  },
  {
    version: '1.11.0', date: '2026-12-21', title: 'Een eigen server',
    changes: [
      'Samen spelen loopt nu ook via een eigen server. Vrienden vinden elkaar sneller, ook achter strenge wifi, en de server beslist wie geld op straat als eerste oppakt.',
      'Geld dat iemand laat vallen, blijft liggen als die speler weggaat. Wie later binnenkomt, ziet het ook.',
      'Online bewaren: je spel gaat elke minuut naar de server, onder een herstelcode in het menu. Met die code speel je op een ander apparaat verder, ook als het eerste uit staat.',
      'Rijkste meeuwen aller tijden: een ranglijst van het hoogste saldo dat ooit online bewaard is.',
    ],
  },
  {
    version: '1.10.0', date: '2026-12-21', title: 'Dorpsfacties en ontgrendelbare fast travel',
    changes: [
      'Zes nieuwe dorpsfacties: de Lentse Brugwachters, Oosterhoutse Knooppunters, Elsterse Appelaars, Beuningse Baksteencowboys, Wijchense Kasteelgeesten en Persingse Polderpiraten. Elk met drie leden, eigen klussen en rivallen.',
      'Nieuwe spellen starten met alleen Jelmers huis en Lijsterbesstraat 111 als fast-travel- en startlocatie.',
      'Ontdek plekken binnen 160 meter te voet of met een voertuig om ze blijvend te ontgrendelen. Ontgrendelingen gaan mee bij Spel overzetten.',
      'De kaart teleporteert niet meer willekeurig; gebruik Ga naar voor ontgrendelde plekken. Bestaande spellen zonder reisprogressie krijgen eenmalig alle plekken.',
    ],
  },
  {
    version: '1.9.0', date: '2026-12-21', title: 'Aan de bar, panden en geheimen',
    changes: [
      'Aan de bar (E bij elk café): een pilske, sterke koffie of darten tegen Ome Gerrit om € 20. Bij vijf tipsy gaat het licht uit en word je ergens anders wakker.',
      'De kapper knipt en verft. Een nieuw kapsel of een nieuwe outfit scheelt één politiester.',
      'Acht panden te koop (🏠 op de kaart), van frietpaleis tot villa. Ze verdienen ook als je niet speelt; leeg de kas voordat die na zes uur vol is.',
      'Bepoep je als meeuw drie mensen binnen een minuut, dan stuurt de valkenier zijn valk. Schud hem af voor € 120.',
      'Vier geheimen in en om de stad, vooral ’s nachts. De krant houdt bij hoeveel je er vond.',
      'Cafés en winkels waarvan de deur in het buurpand zat, staan nu aan de straat. Rond de Grote Markt zijn daardoor ook Samson, de Blonde Pater en Grand Café Moenen binnen te lopen.',
    ],
  },
  {
    version: '1.8.0', date: '2026-12-21', title: 'Gekke voertuigen en stadsgebeurtenissen',
    changes: [
      'Vijf gekke voertuigen op vaste plekken in de stad: bierfiets, bakfiets, opgevoerde scootmobiel, ijscokar en vuilniswagen. Stap in met F en verdien bij met E: ijs verkopen, kinderen wegbrengen of grofvuil ophalen. De bierfiets betaalt per rondje.',
      'Om de dag gebeurt er iets in de stad; De Nimweegse Koerier zet het in de agenda.',
      'Dag van Gladiolen: honderden wandelaars op de Via Gladiola. Loop 600 meter mee voor een kruisje, en vier ’s avonds feest op de Waalkade.',
      'Arnhem op bezoek: zoek zes Arnhemmers in de binnenstad en jaag ze weg.',
      'Hoogwater: de Waalkade en de uiterwaarden staan blank. Vaar eroverheen of sjouw zandzakken.',
      'Winterdag: sneeuw op straat en daken, en schaatsen op de Spiegelwaal met koek-en-zopie en een tocht op tijd.',
      'Een auto die te water raakt terwijl de laatste droge plek ook onder water staat, komt nu op de dichtstbijzijnde droge weg terug.',
    ],
  },
  {
    version: '1.7.1', date: '2026-12-21', title: 'Groene rook voor de Schaamhaarjoint',
    changes: [
      'Wie door de Schaamhaarjoint wordt geraakt, wordt vier seconden felgroen en rent weg in plaats van neer te gaan.',
      'De oorspronkelijke kleuren van het personage keren daarna automatisch terug.',
    ],
  },
  {
    version: '1.7.0', date: '2026-12-21', title: 'Radio, krant, stunts en boetes',
    changes: [
      'Vijf radiozenders in auto, boot, bus, vliegtuig en heli, met eigen muziek, dj’s, reclame en nieuws: Radio Waalgolf, Snelbinder FM, Omroep Dukenburg, Keizer Karel Klassiek en Meeuw FM. Wissel met L of tik op de zendernaam.',
      'De Nimweegse Koerier (K of het menu) schrijft over wat jij uitspookt, met weer, records en kleintjes.',
      'Acht stuntschansen (🛞 op de kaart), met slow motion, een prijs per schans en records.',
      'Pimp je auto bij een garage als de politie je niet zoekt: acht kleuren, neon eronder en een eigen toeter.',
      'Flitspalen op hun echte plek, een boa in de Broerstraat, fietscontrole zonder licht en een parkeerwachter in het centrum.',
    ],
  },
  {
    version: '1.6.0', date: '2026-12-21', title: 'Bendes op pad: klussen, patrouilles en invasies',
    changes: [
      'Bendeleden geven klussen: praat met een lid (F of In/Uit) en praat nog een keer om de klus aan te nemen. De baas, de uitkijk en de fixer hebben elk ander werk: spullen halen, iets terugpikken bij een rivaal, stickers plakken, meelopen op patrouille of rivalen verjagen.',
      'De uitkijk loopt met twee helpers patrouille door de eigen straten. Sta je op vijandige voet, dan komen ze achter je aan.',
      'Af en toe valt een bende een andere binnen. Help de aanvallers, de verdedigers of niemand. Het gebied kan van eigenaar wisselen, en met een klus pak je het terug.',
      'Goede vrienden betalen een vijfde meer. Ruzie maak je goed bij de baas met een krat bier van € 75.',
      'Praten geeft nog hoogstens één keer per minuut reputatie; klussen leveren meer op.',
    ],
  },
  {
    version: '1.5.0', date: '2026-12-21', title: 'Je spel mee naar een ander apparaat',
    changes: [
      'Met Spel overzetten, op het startscherm en in het menu, speel je op je pc verder met het spel van je telefoon, of andersom.',
      'Kies een korte code als beide apparaten open staan, of stuur jezelf een link.',
      'Geld, wapens, loot, outfits, klussen, records, bendereputatie en je plek gaan mee. Beeldkwaliteit en geluid blijven per apparaat.',
    ],
  },
  {
    version: '1.4.0', date: '2026-12-21', title: 'Schaamhaarjoint in het Kronenburgerpark',
    changes: [
      'Een zeldzame Schaamhaarjoint ligt als unieke parkvondst nabij de Kruittoren, apart van het pistool en poes Moenen.',
      'Het fictieve melee-wapen heeft een eigen model met opgerold papier, filter, groen uiteinde en transparante rook.',
      'Eigen slapstick-trefferteksten, bestaande wapenopslag en multiplayer-ondersteuning; het wapen valt niet uit lootkisten.',
    ],
  },
  {
    version: '1.3.0', date: '2026-12-21', title: 'Meer bendes in Nijmegen-wijken',
    changes: [
      'De Dukenburgse Duivers krijgen een eigen territorium en drie leden in Dukenburg.',
      'De Lindenbergse Lintjes verschijnen met drie leden en eigen dialogen bij De Lindenberg.',
      'De Goffertse Grijpers krijgen een territorium rond het Goffertstadion, met marker, snel reizen en persistente reputatie.',
    ],
  },
  {
    version: '1.2.0', date: '2026-12-21', title: 'Meeuwpoep voor multiplayer',
    changes: [
      'Als meeuw vuur je met G of de touchknop 💩 Poep een gericht, niet-dodelijk projectiel in de vliegrichting af.',
      'Het projectiel volgt een zwaartekrachtbaan en laat zichtbare witte spatten achter bij impact.',
      'Multiplayer-hits worden door de ontvanger gevalideerd op baan, afstand en vliegmodus; de afzender krijgt een trefferbevestiging.',
    ],
  },
  {
    version: '1.1.0', date: '2026-12-21', title: 'Bendes, safe houses, RU-studie en gymnasiumgeheimen',
    changes: [
      'Drie nieuwe bendes met eigen territorium, kleuren, dialogen en reputatie: Rooie Dorp, Wolfskuil Bende en Kakkersbende Heilig Landstichting.',
      'Negen benoemde bendeleden, waaronder Jeffrey, Jerry en Rickey, met naamkaartjes en straatveilige spawnpunten.',
      'Safe houses bij Jelmers huis en Lijsterbesstraat 111: met F rusten, voortgang opslaan, wantedsterren wissen en een respawnpunt instellen.',
      'Bendes en safe houses zijn zichtbaar op de minimap, grote kaart en in het snel reismenu.',
      'Een RU-studiepui met drie permanente skills: studentenconditie, focus & planning en meeuwkunde.',
      'Drie gymnasium-easter-eggs met verhalen, eenmalige beloningen en verzamelitems.',
      'Een versienummer en dit changelogpaneel op het openingsscherm.',
    ],
  },
  {
    version: '1.0.0', date: '2026-12-21', title: 'Rode Dorp en draagbaar bosbrandje',
    changes: [
      'Meer detailing rond het Esdoornplein en drie buurtwinkels met eigen assortimenten.',
      'Het unieke wapen Draagbaar bosbrandje met plaatsen, opruimen, animatie en multiplayer-schade.',
    ],
  },
];
