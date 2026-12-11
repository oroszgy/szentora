/**
 * PROTOTYPE — the three reading shapes #13 must show together, copied verbatim
 * from the upstream day file 2027-02-27.json (the day of the Prodigal Son).
 *
 * Plain reading: Mik 7,14-15.18-20, four paragraph breaks.
 * Psalm: Zsolt 102,1-2.3-4.10 és 12, twelve line breaks, cantor labels included.
 * Long gospel: Lk 15,1-3.11-32, ~2.4 screens at 18 px / 1.6 — the longest of 2027.
 *
 * The html is a fixture, not user input; it is still rebuilt through the same
 * whitelist as production (see reading.ts) so the prototype cannot teach a bad habit.
 */

export type FixtureKey = "olvasmány" | "zsoltár" | "evangélium";

export type Fixture = {
  key: FixtureKey;
  kind: string;
  ref: string;
  html: string;
};

export const FIXTURES: readonly Fixture[] = [
  {
    key: "olvasmány",
    kind: "olvasmány",
    ref: "Mik 7,14-15.18-20",
    html: "A nép nevében Isten prófétája így imádkozik:\nLegeltesd pásztorbotoddal népedet,\nörökséged nyáját,\namely egyedül él az erdőben, egy gyümölcsöskertnek a közepén.<br>\nBárcsak legelhetne a Básánon és Gileádban,\nmint hajdanában!<br>\nMint azokban a napokban,\namikor kivonultál Egyiptom földjéről:\nmutass nekünk csodajeleket!<br>\nMelyik isten olyan, mint te,\naki elveszed a gonoszságot,\nés megbocsátod választott néped maradékának bűneit?<br>\nAki nem haragszol mindörökre,\nmert kedvedet találod az irgalomban?\nIrgalmazz nekünk még ez egyszer,\ntipord össze vétkeinket,\nvesd a tenger mélyére\nminden bűnünket!\nTanúsíts hűséget Jákob iránt,\nirgalmat Ábrahám iránt,\namint megesküdtél atyáinknak\nősidőktől fogva.",
  },
  {
    key: "zsoltár",
    kind: "zsoltár",
    ref: "Zsolt 102,1-2.3-4.10 és 12",
    html: "Válasz: <b>Irgalmas a mi Urunk, Istenünk: * könyörületre hajlik szíve.</b> (Vö. 8a. vers. - 11. tónus.)<br>\nElőénekes: Áldjad, lelkem, az Urat, * egész bensőm az ő szent nevét áldja.<br>\nÁldjad, lelkem, az Urat, * és ne feledd, hogy hozzád milyen jó volt.<br>\nHívek: <b>Irgalmas a mi Urunk, Istenünk: * könyörületre hajlik szíve.</b><br>\nE: Megbocsátja minden vétked, * meggyógyítja minden gyengeséged.<br>\nA pusztulástól megmenti életed, * kegyelmében és irgalmában meg is koronázza.<br>\nH: <b>Irgalmas a mi Urunk, Istenünk: * könyörületre hajlik szíve.</b><br>\nE: Nem pöröl velünk szüntelen, * és haragja nem tart örökké.<br>\nNem bűneink szerint bánik velünk, * és nem gonoszságunk szerint fizet vissza nekünk.<br>\nH: <b>Irgalmas a mi Urunk, Istenünk: * könyörületre hajlik szíve.</b><br>\nE: Mert amilyen messze van az ég a földtől, * oly nagy a szeretete az őt félők iránt.<br>\nAmilyen messze van napkelettől a napnyugat, * bűneinket olyan messze dobja tőlünk.<br>\nH: <b>Irgalmas a mi Urunk, Istenünk: * könyörületre hajlik szíve.</b>",
  },
  {
    key: "evangélium",
    kind: "evangélium",
    ref: "Lk 15,1-3.11-32",
    html: "Azokban a napokban vámosok és bűnösök jöttek Jézushoz, hogy hallgassák őt. A farizeusok és az írástudók méltatlankodtak miatta. „Ez szóba áll bűnösökkel, sőt eszik is velük” – mondták. Jézus erre a következő példabeszédet mondta nekik:<br>\n„Egy embernek két fia volt, A fiatalabbik egyszer így szólt apjához: Atyám, add ki nekem az örökség rám eső részét. Erre ő szétosztotta köztük vagyonát. Nem sokkal ezután a fiatalabbik összeszedte mindenét, és elment egy távoli országba. Ott léha életet élt, és eltékozolta vagyonát. Amikor mindenét elpazarolta, az országban nagy éhínség támadt, s ő maga is nélkülözni kezdett. Erre elment és elszegődött egy ottani gazdához. Az kiküldte a tanyájára, hogy őrizze a sertéseket. Szívesen megtöltötte volna gyomrát a sertések eledelével, de még abból sem adtak neki. Ekkor magába szállt: »Atyám házában hány napszámos bővelkedik kenyérben – mondta –, én meg itt éhen halok. Felkelek, atyámhoz megyek, és azt mondom neki: Atyám, vétkeztem az ég ellen és teellened. Arra már nem vagyok méltó, hogy fiadnak nevezz, csak béreseid közé fogadj be.«<br>\nAzonnal útra is kelt, és visszatért atyjához. Atyja már messziről meglátta, és megesett rajta a szíve. Eléje sietett, nyakába borult, és megcsókolta. Ekkor a fiú megszólalt: »Atyám, vétkeztem az ég ellen és teellened. Arra már nem vagyok méltó, hogy fiadnak nevezz.« Az atya odaszólt a szolgáknak: Hozzátok hamar a legdrágább ruhát, és adjátok rá. Húzzatok gyűrűt az ujjára és sarut a lábára. Vezessétek elő a hizlalt borjút, és vágjátok le. Együnk és vigadjunk, hisz fiam halott volt és életre kelt, elveszett és megkerült.« Erre vigadozni kezdtek.<br>\nAz idősebbik fiú kint volt a mezőn. Amikor hazatérőben közeledett a házhoz, meghallotta a zeneszót és a táncot. Szólt az egyik szolgának, és megkérdezte: »Mi történt?« »Megjött az öcséd, és atyád levágatta a hizlalt borjút, mivel épségben visszakapta őt« – felelte a szolga. Erre az idősebbik fiú megharagudott, és nem akart bemenni. Ezért atyja kijött és kérlelni kezdte. De ő szemére vetette atyjának: »Látod, én annyi éve szolgálok neked, és egyszer sem szegtem meg parancsodat. És te nekem még egy gödölyét sem adtál soha, hogy mulathassak egyet a barátaimmal. Most pedig, hogy ez a te fiad, aki vagyonodat rossz nőkre pazarolta, megjött, hizlalt borjút vágattál le neki.«<br>\nŐ erre azt mondta: »Fiam, te mindig itt vagy velem, és mindenem a tied. De most úgy illett, hogy vigadjunk és örüljünk, mert ez a te öcséd meghalt és most életre kelt, elveszett és újra megkerült.«”",
  },
];

/**
 * The celebration the fixtures come from. The mock clock behind the pane shows the
 * references and nothing else, the way ADR-0008 draws the clock (no kind words).
 */
export const DAY = {
  date: "2027. február 27., szombat",
  refs: ["Mik 7,14-15.18-20", "Zsolt 102,1-2.3-4.10 és 12", "Lk 15,1-3.11-32"],
};
