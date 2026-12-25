using Toybox.Application.Storage as Storage;
using Toybox.Math;
using Toybox.Position;
using Toybox.System;
using Toybox.Test;
using Toybox.WatchUi as Ui;

(:demo) class NepPlek { hidden var p; function initialize(a) { p = a; } function toDegrees() { return p; } }
(:demo) class NepInfo { var position, accuracy; function initialize(p, k) { position = new NepPlek(p); accuracy = k; } }
(:demo) function graden(x, y) { return [51.93d + y / 1113200.0d, 5.42d + x / (1113200.0d * 0.616624d)]; }   // decimeters
(:demo) function naar(r, x, y) { r.opPositie(new NepInfo(graden(x, y), Position.QUALITY_GOOD)); }
(:demo) function schoon() { Storage.clearValues(); var r = new Ronde(); r.opnemen = false; return r; }
// speel hole i met n slagen in een rechte lijn van tee naar green
(:demo) function speel(r, n, putts) {
    var t = TEES[r.lus()], i = r.nr % 9, m = r.kaart()[1], x = t[2 * i], y = t[2 * i + 1];
    for (var k = 0; k < n; k++) { naar(r, x + (m[0] - x) * k / n, y + (m[1] - y) * k / n); r.slag(); }
    r.hole()[0] = putts; r.hole()[2] = 1; r.bewaar();
}

(:test, :demo) function testRondeEnPunten(log) {
    var r = schoon(); r.begin("P", 19);
    for (var i = 0; i < 9; i++) { r.nr = i; speel(r, 4, 2); }
    var som = 0; for (var i = 0; i < 9; i++) { som += r.krijgt(i); }
    Test.assertEqual(som, 19); Test.assertEqual(r.scoreVan(r.holes[0]), 6);
    r.nr = 5; Test.assertEqual(r.twee(5), 7); Test.assertEqual(r.punten(5), 3);
    r.stopOpname(); return true;
}
(:test, :demo) function testLogboekKlein(log) {
    var r = schoon(); r.begin("PA", 38);
    for (var i = 0; i < 18; i++) { r.nr = i; speel(r, 6, 3); }
    var l = r.regels(), n = 0; for (var i = 0; i < l.size(); i++) { n += l[i].length() + 1; }
    log.debug("18 holes met 6 slagen: " + n + " tekens"); r.stopOpname();
    return n < 4000 && l.size() == 20;
}
(:test, :demo) function testArchiefEnGemiddeld(log) {
    var r = schoon(); r.begin("P", 19); var g = r.gemiddeld(0);
    for (var i = 0; i < 9; i++) { r.nr = i; speel(r, 4, 2); }
    r.klaar(); r.klaar();                                   // twee keer afronden telt maar één keer
    var h = r.gemiddeld(0); Test.assertEqual(h[0], g[0] + 1);
    Test.assert((h[1] - (g[0] * g[1] + 6) / (g[0] + 1)).abs() < 0.01);
    Test.assertEqual(r.logOud(), 1); r.sluit(); Test.assert(new Ronde().id == null);
    return true;
}
(:test, :demo) function testMatch(log) {
    var r = schoon(); r.begin("PK", 38);
    for (var i = 0; i < 18; i++) { r.nr = i; r.hole()[1] = r.tegen(i) + (i < 10 ? -1 : (i < 14 ? 1 : 0)); r.hole()[2] = 1; }
    r.stopOpname(); Test.assertEqual(r.match(), 6); return true;
}
(:test, :demo) function testWind(log) {
    var a = Reken.wind(20, 0, 0, 100), b = Reken.wind(20, 270, 0, 100);
    return (a[0] + 20).abs() < 0.1 && a[1].abs() < 0.1 && (b[1] - 20).abs() < 0.1 && b[0].abs() < 0.1;
}
(:test, :demo) function testHindernissen(log) {
    var r = schoon(); r.begin("P", 19); r.nr = 5; var t = TEES["P"], m = r.kaart()[1];
    naar(r, t[10], t[11]); var v = r.voorJe(); r.stopOpname();
    for (var i = 0; i < v.size(); i++) { log.debug(v[i].toString()); if (v[i][2] > v[i][3] || v[i][2] < 5 || v[i][3] > 520) { return false; } }
    if (v.size() == 0) { return false; }
    naar(r, m[0], m[1]); return r.voorJe().size() == 0;
}
(:test, :demo) function testKapotWeer(log) {
    var r = schoon(); r.begin("P", 19); naar(r, 0, 0);
    r.naWind(-104, null); r.naWind(200, "x"); r.naWind(200, {"current" => {}}); Test.assert(r.windTekst() == null);
    r.naWind(200, {"current" => {"wind_speed_10m" => 23, "wind_direction_10m" => 180}}); r.stopOpname(); return r.windTekst() != null;
}
(:test, :demo) function testHervatten(log) {
    var r = schoon(); r.begin("AK", 36); r.nr = 3; speel(r, 3, 1); r.stopOpname();
    var q = new Ronde(); return q.bezig() && q.nr == 3 && q.holes[3][3].size() == 3 && q.lus().equals("A") && q.holes.size() == 18;
}
(:test, :demo) function testGeheugen(log) {
    var r = schoon(); gR = r; r.begin("PA", 38);
    for (var i = 0; i < 18; i++) { r.nr = i; speel(r, 9, 3); }
    r.match(); r.totaal(); r.stopOpname(); var s = System.getSystemStats();
    log.debug("gebruikt " + s.usedMemory + " van " + s.totalMemory); return s.freeMemory > 25000;
}

(:test, :demo) function testWindAfstand(log) {
    var r = schoon(); r.begin("P", 19); r.zetTelt(false); r.nr = 6; var m = r.kaart()[1], a = r.speeltAls(150), v = TEES["P"];
    naar(r, v[12], v[13]); var hoek = Math.toDegrees(Math.atan2(m[0] - v[12], m[1] - v[13])); if (hoek < 0) { hoek += 360; }
    r.naWind(200, {"current" => {"wind_speed_10m" => 20, "wind_direction_10m" => hoek}}); var tegen = r.speeltAls(150);
    r.naWind(200, {"current" => {"wind_speed_10m" => 20, "wind_direction_10m" => hoek + 180}}); var mee = r.speeltAls(150);
    log.debug("tegen " + tegen + ", mee " + mee); return a == 150 && tegen == 168 && mee == 141;
}
(:test, :demo) function testKorteSwing(log) {
    var r = schoon(); r.begin("P", 19); r.zetTelt(false); var m = r.kaart()[1]; naar(r, m[0] - 1500, m[1]); r.slag(); naar(r, m[0] - 480, m[1]);
    var k = r.korteSwing(); log.debug(k == null ? "niets" : k.toString()); if (k == null || (k[2] - 48).abs() > 12) { return false; }
    r.club = 3; return r.korteSwing() == null;                  // zelf een club gekozen: geen advies
}
(:test, :demo) function testGreen(log) {
    var r = schoon(); gR = r; r.begin("K", 18);
    for (var i = 0; i < 9; i++) {
        r.nr = i; var g = new GreenView(), m = r.kaart()[1], p = g.plek([120, 105]), x = p[0] - m[0], y = p[1] - m[1];
        if (Math.sqrt(x * x + y * y) > 120) { log.debug("hole " + i + " midden " + x + "," + y); return false; }
    }
    r.hole()[5] = [r.kaart()[1][0] + 50, r.kaart()[1][1]]; r.hole()[6] = [10, 20]; r.hole()[2] = 1; r.bewaar();
    var l = r.regels()[1]; log.debug(l); var q = new Ronde();
    return l.find(";10,20") != null && q.holes[8][5][0] == r.hole()[5][0] && Reken.json(r.vorm()).find("null") != null;
}

(:test, :demo) function testWedstrijd(log) {
    var r = schoon(); r.begin("P", 19); var m = r.kaart()[1];
    if (!r.telt || r.gekozen() != -1) { log.debug("standaard hoort zonder advies"); return false; }
    naar(r, m[0] - 1500, m[1]); r.slag(); if (!r.clubOpen()) { return false; }
    var l = r.regels()[1]; log.debug(l); if (l.find(";-1,") == null || Reken.json(r.vorm()).find("\"?\"") == null) { return false; }
    r.zetClub(4); if (r.clubOpen() || r.hole()[3][0][0] != 4 || r.korteSwing() != null) { return false; }
    naar(r, m[0] - 480, m[1]); r.slag(); r.hole()[2] = 1; r.bewaar();
    var q = new Ronde(); if (!q.telt) { return false; }
    r.klaar();                                                // onbekende club mag het leren niet laten crashen
    r = schoon(); r.begin("P", 19); r.zetTelt(false); r.nr = 5; m = r.kaart()[1]; naar(r, m[0] - 3800, m[1]); r.slag(); naar(r, m[0] - 2800, m[1]);
    var c = r.gekozen(); log.debug("advies op 280 m: " + CLUB_NAAM[c]); return c > 0 && !(new Ronde()).telt;
}
