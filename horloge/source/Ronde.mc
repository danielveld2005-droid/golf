using Toybox.Application as App;
using Toybox.Application.Storage as Storage;
using Toybox.ActivityRecording;
using Toybox.Communications as Comm;
using Toybox.Lang;
using Toybox.Math;
using Toybox.Position;
using Toybox.Sensor;
using Toybox.System;
using Toybox.Time;
using Toybox.WatchUi as Ui;

const LUS_NAAM = {"P" => "Peren", "A" => "Appel", "K" => "Kersen"};

// De ronde en de positie. Elke hole wordt meteen opgeslagen, zodat een lege batterij niets wist.
class Ronde {
    var id = null, lussen = "", nr = 0, club = null;
    var holes = [];            // per hole: [putts, score of -1, klaar, [[club, lat, lon, nauwkeurigheid, tijd], ...], strafslagen]
    var pos = null, kwaliteit = 0, posTijd = 0;
    var status = "", mee = 0;
    var voelen = false, kandidaat = null, gemist = false;   // swing zonder vastgelegde slag
    var naarScore = false;                                 // je staat al op de volgende tee
    hidden var mGevraagd = -1, mLaatsteSwing = 0;
    hidden var mData = null, mLus = "", mSessie = null;

    function initialize() {
        voelen = Storage.getValue("voelen") == true;
        var r = Storage.getValue("ronde");
        if (r != null) {
            id = r[0]; lussen = r[1]; nr = r[2]; mee = r[3];
            for (var i = 0; i < lussen.length() * 9; i++) {
                var h = Storage.getValue("h" + i);
                holes.add(h == null ? [0, -1, 0, [], 0] : h);
            }
        }
    }
    function bezig() { return id != null; }

    function begin(l, slagenMee) {
        mee = slagenMee; Storage.setValue("mee" + l, mee);
        id = Time.now().value(); lussen = l; nr = 0; holes = [];
        for (var i = 0; i < l.length() * 9; i++) { holes.add([0, -1, 0, [], 0]); Storage.deleteValue("h" + i); }
        bewaar();
        neemOp();
    }
    // Ook als gewone golfactiviteit bewaren (hartslag en stappen in Garmin Connect)
    function neemOp() {
        if (mSessie == null) {
            mSessie = ActivityRecording.createSession({:name => "Golf", :sport => ActivityRecording.SPORT_GENERIC});
            mSessie.start();
        }
    }
    function stopOpname() {
        if (mSessie != null) { mSessie.stop(); mSessie.save(); mSessie = null; }
    }
    function bewaar() {
        if (id == null) { return; }
        Storage.setValue("ronde", [id, lussen, nr, mee]);
        Storage.setValue("h" + nr, holes[nr]);
    }

    function lus() { return lussen.substring(nr / 9, nr / 9 + 1); }
    function holeNr() { return nr % 9 + 1; }
    function hole() { return holes[nr]; }
    // [par, [x, y] midden, moeilijkheid 1-9, [x, y, x, y, ...] green], in decimeters
    function kaart() { return data(lus())[nr % 9]; }
    function data(l) {
        if (!l.equals(mLus)) {
            mData = null;
            mData = Ui.loadResource(l.equals("P") ? Rez.JsonData.lusP : (l.equals("A") ? Rez.JsonData.lusA : Rez.JsonData.lusK));
            mLus = l;
        }
        return mData;
    }
    function ga(stap) {
        bewaar();
        var n = nr + stap;
        if (n < 0 || n >= holes.size()) { return false; }
        nr = n; club = null; naarScore = false; bewaar();
        return true;
    }

    function opPositie(info) {
        kwaliteit = info.accuracy == null ? 0 : info.accuracy;
        if (info.position != null && kwaliteit >= Position.QUALITY_POOR) {
            pos = info.position.toDegrees();
            posTijd = System.getTimer();
            if (bezig() && vers()) { volgHole(); volgSwing(); }
        }
        Ui.requestUpdate();
    }
    function vers() { return pos != null && kwaliteit >= Position.QUALITY_USABLE && System.getTimer() - posTijd < 10000; }

    hidden function plek() { return [((pos[1] - 5.42d) * 1113200.0d * 0.616624d).toFloat(), ((pos[0] - 51.93d) * 1113200.0d).toFloat()]; }
    hidden function totTee(q, i) {
        var t = TEES[lussen.substring(i / 9, i / 9 + 1)], x = t[2 * (i % 9)] - q[0], y = t[2 * (i % 9) + 1] - q[1];
        return Math.sqrt(x * x + y * y) / 10;
    }
    // Zonder slagen op deze hole: naar de hole van de tee waar je staat. Met slagen: bij de volgende tee om je score vragen.
    hidden function volgHole() {
        var q = plek();
        if (hole()[3].size() == 0 && hole()[2] == 0) {
            var beste = nr, d = totTee(q, nr), hier = d;
            for (var i = 0; i < holes.size(); i++) {
                if (holes[i][2] == 0 && holes[i][3].size() == 0) { var e = totTee(q, i); if (e < d) { d = e; beste = i; } }
            }
            if (beste != nr && d < 30 && hier > d + 40) { ga(beste - nr); tril(1); }
        } else if (hole()[2] == 0 && nr + 1 < holes.size() && mGevraagd != nr && hole()[3].size() > 1) {
            var h = kaart(), x = h[1][0] - q[0], y = h[1][1] - q[1], d = totTee(q, nr + 1);
            if (d < 20 && Math.sqrt(x * x + y * y) / 10 > d + 15) { mGevraagd = nr; naarScore = true; tril(2); }
        }
    }

    // ---------- swing voelen (proef) ----------
    function zetVoelen(aan) {
        voelen = aan; Storage.setValue("voelen", aan); kandidaat = null; gemist = false;
        luister(aan);
    }
    function luister(aan) {
        if (!(Sensor has :registerSensorDataListener)) { voelen = false; return; }
        try {
            if (aan) { Sensor.registerSensorDataListener(method(:opBeweging), {:period => 1, :accelerometer => {:enabled => true, :sampleRate => 25}}); }
            else { Sensor.unregisterSensorDataListener(); }
        } catch (e) { voelen = false; }
    }
    function opBeweging(d) {
        if (d.accelerometerData == null) { return; }
        var x = d.accelerometerData.x, y = d.accelerometerData.y, z = d.accelerometerData.z, top = 0;
        for (var i = 0; i < x.size(); i++) {
            var a = x[i].toFloat() * x[i] + y[i].toFloat() * y[i] + z[i].toFloat() * z[i];
            if (a > top) { top = a; }
        }
        top = Math.sqrt(top);
        if (top > 5000 && bezig()) { swing(top); }
    }
    function swing(kracht) {
        var t = System.getTimer();
        if (!vers() || t - mLaatsteSwing < 3000) { return; }
        mLaatsteSwing = t;
        System.println("SWING;" + kracht.toNumber() + ";" + Time.now().value());   // om later op af te stellen
        var s = hole()[3];
        if (s.size() > 0 && meters([s[s.size() - 1][1] / 1000000.0d, s[s.size() - 1][2] / 1000000.0d], pos) < 15) { return; }
        kandidaat = [pos[0], pos[1], Time.now().value()]; gemist = false;
    }
    // Pas melden als je wegloopt zonder de slag vast te leggen
    hidden function volgSwing() {
        if (kandidaat != null && !gemist && meters(kandidaat, pos) > 25) { gemist = true; tril(2); }
    }
    function meters(a, b) {
        var x = (a[1] - b[1]) * 111320.0d * 0.616624d, y = (a[0] - b[0]) * 111320.0d;
        return Math.sqrt(x * x + y * y);
    }

    // ---------- clubafstanden bijstellen met je eigen slagen ----------
    function clubMeters(i) {
        var g = Storage.getValue("club" + i), s = CLUB_METERS[i];
        if (g == null) { return s; }
        if (s == 0) { return g[0] >= 3 ? Math.round(g[1]).toNumber() : 0; }
        return Math.round((s * 4 + g[1] * g[0]) / (4 + g[0])).toNumber();
    }
    hidden function leerAfstanden() {
        for (var i = 0; i < holes.size(); i++) {
            var s = holes[i][3];
            if (holes[i][4] > 0) { continue; }             // na een strafslag klopt de afstand niet
            for (var j = 0; j + 1 < s.size(); j++) {
                var c = s[j][0], w = CLUB_METERS[c] == 0 ? 190 : CLUB_METERS[c];
                var d = meters([s[j][1] / 1000000.0d, s[j][2] / 1000000.0d], [s[j + 1][1] / 1000000.0d, s[j + 1][2] / 1000000.0d]);
                if (d < w * 0.6 || d > w * 1.45) { continue; }   // misser, korte slag of vergeten slag
                var g = Storage.getValue("club" + c); if (g == null) { g = [0, 0.0]; }
                var n = g[0] < 20 ? g[0] + 1 : 20;               // recente slagen blijven meetellen
                Storage.setValue("club" + c, [n, (g[1] + (d - g[1]) / n).toFloat()]);
            }
        }
    }

    // Meters tot voor-, midden- en achterkant van de green, of null
    function afstanden() {
        if (!vers()) { return null; }
        var q = plek();
        return Reken.green(q[0], q[1], kaart());
    }
    function advies() {
        var h = kaart(), d = afstanden();
        if (hole()[3].size() == 0 && h[0] > 3) { return 0; }   // afslag op een par 4 of 5: driver
        var m = d == null ? 150 : d[1], beste = 1, v = 9999;
        for (var i = 1; i < CLUB_METERS.size(); i++) {
            var w = (clubMeters(i) - m).abs();
            if (w < v) { v = w; beste = i; }
        }
        return beste;
    }
    function gekozen() { return club == null ? advies() : club; }

    function slag() {
        if (!vers()) { return false; }
        hole()[3].add([gekozen(), Math.round(pos[0] * 1000000).toNumber(), Math.round(pos[1] * 1000000).toNumber(), kwaliteit, Time.now().value()]);
        club = null; if (kandidaat != null && meters(kandidaat, pos) < 15) { kandidaat = null; }
        bewaar();
        return true;
    }
    // De gevoelde maar niet vastgelegde slag alsnog bewaren, op de plek van de swing
    function slagAchteraf() {
        var h = kaart(), q = pos; pos = [kandidaat[0], kandidaat[1]];
        var c = club == null ? advies() : club; pos = q;
        hole()[3].add([c, Math.round(kandidaat[0] * 1000000).toNumber(), Math.round(kandidaat[1] * 1000000).toNumber(), kwaliteit, kandidaat[2]]);
        kandidaat = null; gemist = false; club = null; bewaar();
    }
    function wisLaatste() {
        var s = hole()[3];
        if (s.size() == 0) { return false; }
        hole()[3] = s.slice(0, s.size() - 1); bewaar();
        return true;
    }
    function score() { var h = hole(); return h[1] >= 0 ? h[1] : h[3].size() + h[0] + h[4]; }
    function krijgt(i) {
        var n = holes.size(), basis = mee / n, extra = mee % n, l = lussen.substring(i / 9, i / 9 + 1);
        var rang = data(l)[i % 9][2];                      // 1 t/m 9 binnen de lus
        if (n == 18) {                                     // Peren oneven; Kersen even; Appel even met Peren, oneven met Kersen
            var oneven = l.equals("P") || (l.equals("A") && lussen.find("K") != null);
            rang = rang * 2 - (oneven ? 1 : 0);
        }
        return basis + (rang <= extra ? 1 : 0);
    }
    function punten(i) {
        var h = holes[i], s = h[1] >= 0 ? h[1] : h[3].size() + h[0] + h[4];
        var p = 2 + data(lussen.substring(i / 9, i / 9 + 1))[i % 9][0] + krijgt(i) - s;
        return p > 0 ? p : 0;
    }
    function totaal() { var t = 0; for (var i = 0; i < holes.size(); i++) { if (holes[i][2] == 1) { t += punten(i); } } return t; }

    function klaar() {
        stopOpname();
        Storage.setValue("ronde", [id, lussen, nr, mee]);
        leerAfstanden();
        logboek();
        verstuur();
    }
    function vorm() {
        var uit = [];
        for (var i = 0; i < holes.size(); i++) {
            var h = holes[i], s = [];
            for (var j = 0; j < h[3].size(); j++) { var q = h[3][j]; s.add([CLUB_ID[q[0]], q[1], q[2], q[3], q[4]]); }
            uit.add([h[0], h[1], h[2], s, h[4]]);
        }
        return {"horloge" => 1, "id" => id, "lussen" => lussen, "holes" => uit};
    }
    // Reserve: via de usb-kabel uit te lezen in GARMIN/APPS/LOGS
    function logboek() {
        System.println("RONDE;" + id + ";" + lussen);
        for (var i = 0; i < holes.size(); i++) {
            var h = holes[i];
            System.println("HOLE;" + i + ";" + h[0] + ";" + h[1] + ";" + h[2] + ";" + h[4]);
            for (var j = 0; j < h[3].size(); j++) { var q = h[3][j]; System.println("SLAG;" + i + ";" + CLUB_ID[q[0]] + ";" + q[1] + ";" + q[2] + ";" + q[3] + ";" + q[4]); }
        }
    }
    function verstuur() {
        if (SLEUTEL.length() == 0) { status = "Bewaard op horloge"; Ui.requestUpdate(); return; }
        status = "Versturen..."; Ui.requestUpdate();
        Comm.makeWebRequest("https://api.github.com/gists",
            {"description" => "Golfapp horloge", "public" => false, "files" => {"ronde-" + id + ".json" => {"content" => Reken.json(vorm())}}},
            {:method => Comm.HTTP_REQUEST_METHOD_POST, :responseType => Comm.HTTP_RESPONSE_CONTENT_TYPE_JSON,
             :headers => {"Content-Type" => Comm.REQUEST_CONTENT_TYPE_JSON, "Authorization" => "Bearer " + SLEUTEL, "Accept" => "application/vnd.github+json"}},
            method(:naVersturen));
    }
    function naVersturen(code, data) {
        // -402 en -403: antwoord te groot voor het horloge, maar de ronde is dan wel aangekomen
        status = code == 201 || code == -402 || code == -403 ? "Verstuurd" : "Niet verstuurd (" + code + ")";
        Ui.requestUpdate();
    }
    function sluit() { Storage.deleteValue("ronde"); id = null; holes = []; }
}

module Reken {
    function green(x, y, h) {
        var mx = h[1][0] - x, my = h[1][1] - y, L = Math.sqrt(mx * mx + my * my);
        if (L < 1) { return [0, 0, 0]; }
        var ux = mx / L, uy = my / L, g = h[3], n = g.size() / 2, lo = null, hi = null;
        for (var i = 0; i < n; i++) {
            var k = (i + 1) % n;
            var ax = g[2 * i] - x, ay = g[2 * i + 1] - y, bx = g[2 * k] - x, by = g[2 * k + 1] - y;
            var a = ax * ux + ay * uy, b = ax * uy - ay * ux, c = bx * ux + by * uy, d = bx * uy - by * ux;
            if ((b > 0) != (d > 0)) {
                var s = a + (c - a) * b / (b - d);
                if (lo == null || s < lo) { lo = s; }
                if (hi == null || s > hi) { hi = s; }
            }
        }
        if (lo == null) { lo = L; hi = L; }
        if (lo < 0) { lo = 0; }
        return [Math.round(lo / 10).toNumber(), Math.round(L / 10).toNumber(), Math.round(hi / 10).toNumber()];
    }
    function json(v) {
        if (v instanceof Lang.String) { return "\"" + v + "\""; }
        var s = "";
        if (v instanceof Lang.Array) {
            for (var i = 0; i < v.size(); i++) { s += (i > 0 ? "," : "") + json(v[i]); }
            return "[" + s + "]";
        }
        if (v instanceof Lang.Dictionary) {
            var k = v.keys();
            for (var i = 0; i < k.size(); i++) { s += (i > 0 ? "," : "") + "\"" + k[i] + "\":" + json(v[k[i]]); }
            return "{" + s + "}";
        }
        return v.toString();
    }
}
