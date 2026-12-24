using Toybox.Application as App;
using Toybox.Application.Storage as Storage;
using Toybox.ActivityRecording;
using Toybox.Communications as Comm;
using Toybox.Lang;
using Toybox.Math;
using Toybox.Position;
using Toybox.System;
using Toybox.Time;
using Toybox.WatchUi as Ui;

const LUS_NAAM = {"P" => "Peren", "A" => "Appel", "K" => "Kersen"};

// De ronde en de positie. Elke hole wordt meteen opgeslagen, zodat een lege batterij niets wist.
class Ronde {
    var id = null, lussen = "", nr = 0, club = null;
    var holes = [];            // per hole: [putts, score of -1, klaar, [[club, lat, lon, nauwkeurigheid, tijd], ...]]
    var pos = null, kwaliteit = 0, posTijd = 0;
    var status = "";
    hidden var mData = null, mLus = "", mSessie = null;

    function initialize() {
        var r = Storage.getValue("ronde");
        if (r != null) {
            id = r[0]; lussen = r[1]; nr = r[2];
            for (var i = 0; i < lussen.length() * 9; i++) {
                var h = Storage.getValue("h" + i);
                holes.add(h == null ? [0, -1, 0, []] : h);
            }
        }
    }
    function bezig() { return id != null; }

    function begin(l) {
        id = Time.now().value(); lussen = l; nr = 0; holes = [];
        for (var i = 0; i < l.length() * 9; i++) { holes.add([0, -1, 0, []]); Storage.deleteValue("h" + i); }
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
        Storage.setValue("ronde", [id, lussen, nr]);
        Storage.setValue("h" + nr, holes[nr]);
    }

    function lus() { return lussen.substring(nr / 9, nr / 9 + 1); }
    function holeNr() { return nr % 9 + 1; }
    function hole() { return holes[nr]; }
    // [par, [x, y] midden, [x, y] tee, [x, y, x, y, ...] green], in decimeters
    function kaart() {
        var l = lus();
        if (!l.equals(mLus)) {
            mData = null;
            mData = Ui.loadResource(l.equals("P") ? Rez.JsonData.lusP : (l.equals("A") ? Rez.JsonData.lusA : Rez.JsonData.lusK));
            mLus = l;
        }
        return mData[nr % 9];
    }
    function ga(stap) {
        bewaar();
        var n = nr + stap;
        if (n < 0 || n >= holes.size()) { return false; }
        nr = n; club = null; bewaar();
        return true;
    }

    function opPositie(info) {
        kwaliteit = info.accuracy == null ? 0 : info.accuracy;
        if (info.position != null && kwaliteit >= Position.QUALITY_POOR) {
            pos = info.position.toDegrees();
            posTijd = System.getTimer();
        }
        Ui.requestUpdate();
    }
    function vers() { return pos != null && kwaliteit >= Position.QUALITY_USABLE && System.getTimer() - posTijd < 10000; }

    // Meters tot voor-, midden- en achterkant van de green, of null
    function afstanden() {
        if (!vers()) { return null; }
        var x = ((pos[1] - 5.42d) * 1113200.0d * 0.616622d).toFloat(), y = ((pos[0] - 51.93d) * 1113200.0d).toFloat();
        return Reken.green(x, y, kaart());
    }
    function advies() {
        var h = kaart(), d = afstanden();
        if (hole()[3].size() == 0 && h[0] > 3) { return 0; }   // afslag op een par 4 of 5: driver
        var m = d == null ? 150 : d[1], beste = 1, v = 9999;
        for (var i = 1; i < CLUB_METERS.size(); i++) {
            var w = (CLUB_METERS[i] - m).abs();
            if (w < v) { v = w; beste = i; }
        }
        return beste;
    }
    function gekozen() { return club == null ? advies() : club; }

    function slag() {
        if (!vers()) { return false; }
        hole()[3].add([gekozen(), Math.round(pos[0] * 1000000).toNumber(), Math.round(pos[1] * 1000000).toNumber(), kwaliteit, Time.now().value()]);
        club = null; bewaar();
        return true;
    }
    function wisLaatste() {
        var s = hole()[3];
        if (s.size() == 0) { return false; }
        hole()[3] = s.slice(0, s.size() - 1); bewaar();
        return true;
    }
    function score() { var h = hole(); return h[1] >= 0 ? h[1] : h[3].size() + h[0]; }

    function klaar() {
        stopOpname();
        Storage.setValue("ronde", [id, lussen, nr]);
        logboek();
        verstuur();
    }
    function vorm() {
        var uit = [];
        for (var i = 0; i < holes.size(); i++) {
            var h = holes[i], s = [];
            for (var j = 0; j < h[3].size(); j++) { var q = h[3][j]; s.add([CLUB_ID[q[0]], q[1], q[2], q[3], q[4]]); }
            uit.add([h[0], h[1], h[2], s]);
        }
        return {"horloge" => 1, "id" => id, "lussen" => lussen, "holes" => uit};
    }
    // Reserve: via de usb-kabel uit te lezen in GARMIN/APPS/LOGS
    function logboek() {
        System.println("RONDE;" + id + ";" + lussen);
        for (var i = 0; i < holes.size(); i++) {
            var h = holes[i];
            System.println("HOLE;" + i + ";" + h[0] + ";" + h[1] + ";" + h[2]);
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
