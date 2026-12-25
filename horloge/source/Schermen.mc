using Toybox.Application as App;
using Toybox.Attention;
using Toybox.Graphics as Gfx;
using Toybox.Math;
using Toybox.Position;
using Toybox.System;
using Toybox.WatchUi as Ui;

var gR;
const GEEL = 0xFFAA00, GROEN = 0x005500;
const MID = Gfx.TEXT_JUSTIFY_CENTER | Gfx.TEXT_JUSTIFY_VCENTER;

function tril(n) {
    if (Attention has :vibrate) {
        Attention.vibrate(n > 1 ? [new Attention.VibeProfile(75, 150), new Attention.VibeProfile(0, 100), new Attention.VibeProfile(75, 150)] : [new Attention.VibeProfile(75, 200)]);
    }
}
function kleur(l) { return l.equals("P") ? 0x00AA00 : (l.equals("A") ? 0xFF0055 : 0xAA55FF); }

class GolfApp extends App.AppBase {
    function initialize() { AppBase.initialize(); }
    function onStart(s) {
        gR = new Ronde();
        if (self has :demo) { demo(); }
        if (gR.voelen) { gR.luister(true); }
        Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:opPositie));
    }
    function opPositie(info) { gR.opPositie(info); }
    (:demo) var mDemo;
    (:demo) function demo() { mDemo = new Demo(); }
    function onStop(s) {
        gR.bewaar(); gR.stopOpname();
        if (gR.voelen) { gR.luister(false); }
        Position.enableLocationEvents(Position.LOCATION_DISABLE, method(:opPositie));
    }
    function getInitialView() {
        if (gR.bezig()) { gR.neemOp(); return [new HoleView(), new HoleDelegate()]; }
        var v = new KeuzeView("Eerste lus", ["Peren", "Appel", "Kersen", "Oude rondes"], 1, -1);
        return [v, new LusDelegate(v, "")];
    }
}

// ---------- kiezen uit een raster ----------
class KeuzeView extends Ui.View {
    var titel, items, kol, aan, rijen;
    function initialize(t, i, k, a) { View.initialize(); titel = t; items = i; kol = k; aan = a; rijen = (i.size() + k - 1) / k; }
    function vak(i) {
        var b = 188 / kol, h = 152 / rijen;
        return [26 + (i % kol) * b, 46 + (i / kol) * h, b - 4, h - 4];
    }
    function raak(c) {
        for (var i = 0; i < items.size(); i++) {
            var v = vak(i);
            if (c[0] >= v[0] - 2 && c[0] < v[0] + v[2] + 2 && c[1] >= v[1] - 2 && c[1] < v[1] + v[3] + 2) { return i; }
        }
        return -1;
    }
    function onUpdate(dc) {
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_BLACK); dc.clear();
        dc.drawText(120, 28, Gfx.FONT_XTINY, titel, MID);
        for (var i = 0; i < items.size(); i++) {
            var v = vak(i);
            dc.setColor(i == aan ? GEEL : 0x555555, Gfx.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(v[0], v[1], v[2], v[3], 6);
            dc.setColor(i == aan ? Gfx.COLOR_BLACK : Gfx.COLOR_WHITE, Gfx.COLOR_TRANSPARENT);
            dc.drawText(v[0] + v[2] / 2, v[1] + v[3] / 2, Gfx.FONT_SMALL, items[i], MID);
        }
    }
}
class LusDelegate extends Ui.BehaviorDelegate {
    hidden var v, eerste;
    function initialize(view, e) { BehaviorDelegate.initialize(); v = view; eerste = e; }
    function onTap(e) {
        var i = v.raak(e.getCoordinates());
        if (i < 0) { return true; }
        var over = "PAK";
        if (eerste.length() == 0) {
            if (i == 3) {   // opnieuw in het logboek zetten, als je ze nog niet had overgenomen
                var n0 = gR.logOud(); tril(n0 > 0 ? 1 : 2); v.titel = n0 + " in logboek"; Ui.requestUpdate(); return true;
            }
            var l = over.substring(i, i + 1), namen = [], n;
            for (var j = 0; j < 3; j++) { if (j != i) { namen.add(LUS_NAAM[over.substring(j, j + 1)]); } }
            namen.add("Geen (9 holes)");
            n = new KeuzeView("Tweede lus", namen, 1, -1);
            Ui.pushView(n, new LusDelegate(n, l), Ui.SLIDE_LEFT);
            return true;
        }
        var l2 = "";
        if (i < 2) {
            var t = 0;
            for (var j = 0; j < 3; j++) {
                var x = over.substring(j, j + 1);
                if (!x.equals(eerste)) { if (t == i) { l2 = x; } t++; }
            }
        }
        var m = new MeeView(eerste + l2);
        Ui.switchToView(m, new MeeDelegate(m), Ui.SLIDE_LEFT);
        return true;
    }
}
// Handicapslagen voor deze ronde; onthoudt per lussencombinatie wat je de vorige keer koos
class MeeView extends Ui.View {
    var l, n;
    function initialize(lussen) { View.initialize(); l = lussen; n = App.Storage.getValue("mee" + l); if (n == null) { n = l.length() * 18; } }
    function onUpdate(dc) {
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_BLACK); dc.clear();
        dc.drawText(120, 40, Gfx.FONT_SMALL, "Slagen mee", MID);
        dc.drawText(120, 104, Gfx.FONT_NUMBER_MEDIUM, n.toString(), MID);
        dc.setColor(0x555555, Gfx.COLOR_TRANSPARENT); dc.fillRoundedRectangle(14, 74, 60, 60, 8); dc.fillRoundedRectangle(166, 74, 60, 60, 8);
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_TRANSPARENT); dc.drawText(44, 104, Gfx.FONT_MEDIUM, "-", MID); dc.drawText(196, 104, Gfx.FONT_MEDIUM, "+", MID);
        dc.drawText(120, 154, Gfx.FONT_XTINY, "zie je telefoon", MID);
        dc.setColor(GEEL, Gfx.COLOR_TRANSPARENT); dc.fillRectangle(0, 170, 240, 70);
        dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT); dc.drawText(120, 196, Gfx.FONT_SMALL, "Start", MID);
    }
}
class MeeDelegate extends Ui.BehaviorDelegate {
    hidden var v;
    function initialize(view) { BehaviorDelegate.initialize(); v = view; }
    hidden function start() { var k = new KeuzeView("Telt voor handicap?", ["Ja, geen advies", "Nee, met advies"], 1, -1); Ui.switchToView(k, new TeltDelegate(k, v.l, v.n), Ui.SLIDE_LEFT); }
    function onTap(e) {
        var c = e.getCoordinates();
        if (c[1] >= 168) { start(); return true; }
        v.n += c[0] < 90 ? -1 : (c[0] > 150 ? 1 : 0);
        if (v.n < 0) { v.n = 0; } if (v.n > 72) { v.n = 72; }
        Ui.requestUpdate();
        return true;
    }
    function onKey(e) { if (e.getKey() == Ui.KEY_ENTER) { start(); return true; } return false; }
}
class TeltDelegate extends Ui.BehaviorDelegate {
    hidden var v, l, n;
    function initialize(view, lussen, mee) { BehaviorDelegate.initialize(); v = view; l = lussen; n = mee; }
    function onTap(e) {
        var i = v.raak(e.getCoordinates());
        if (i < 0) { return true; }
        gR.begin(l, n); gR.zetTelt(i == 0); tril(1);
        Ui.popView(Ui.SLIDE_IMMEDIATE);
        Ui.switchToView(new HoleView(), new HoleDelegate(), Ui.SLIDE_LEFT);
        return true;
    }
}
class ClubDelegate extends Ui.BehaviorDelegate {
    hidden var v, achteraf;                                // achteraf: club bij de slag die net is vastgelegd
    function initialize(view, na) { BehaviorDelegate.initialize(); v = view; achteraf = na; }
    function onTap(e) {
        var i = v.raak(e.getCoordinates());
        if (i >= 0) { if (achteraf) { gR.zetClub(i); } else { gR.club = i; } tril(1); Ui.popView(Ui.SLIDE_DOWN); }
        return true;
    }
}

// ---------- hole ----------
class HoleView extends Ui.View {
    function initialize() { View.initialize(); }
    function onUpdate(dc) {
        if (gR.naarScore) { gR.naarScore = false; Ui.pushView(new ScoreView(), new ScoreDelegate(), Ui.SLIDE_LEFT); return; }
        var h = gR.kaart(), d = gR.afstanden(), c = gR.gekozen(), n = gR.hole()[3].size(), cm = c < 0 ? 0 : gR.clubMeters(c);
        dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_WHITE); dc.clear();
        dc.setColor(gR.lus().equals("P") ? 0x005500 : (gR.lus().equals("A") ? 0xAA0000 : 0x5500AA), Gfx.COLOR_TRANSPARENT);
        dc.fillRectangle(0, 0, 240, 42);
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_TRANSPARENT);
        dc.drawText(120, 24, Gfx.FONT_XTINY, LUS_NAAM[gR.lus()] + " " + gR.holeNr() + "  par " + h[0], MID);
        dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT);
        if (d == null) {
            dc.drawText(120, 84, Gfx.FONT_SMALL, "GPS zoeken...", MID);
        } else {
            dc.drawText(120, 74, Gfx.FONT_NUMBER_HOT, d[1].toString(), MID);
            dc.drawText(32, 76, Gfx.FONT_SMALL, d[0].toString(), MID);
            dc.drawText(208, 76, Gfx.FONT_SMALL, d[2].toString(), MID);
        }
        var s = gR.sindsSlag(), k = gR.korteSwing(), als = d == null ? 0 : gR.speeltAls(d[1]), onder = !gR.telt && d != null && d[1] < 260 && (als - d[1]).abs() > 3 ? "speelt als " + als + " m" : s != null ? "vorige slag " + s + " m" : (n == 0 ? "2 pt = " + gR.twee(gR.nr) : "");
        dc.drawText(120, 112, Gfx.FONT_XTINY, onder, MID);
        dc.setColor(0xAAAAAA, Gfx.COLOR_TRANSPARENT); dc.fillRoundedRectangle(20, 124, 200, 38, 8);
        dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT);
        dc.drawText(120, 142, Gfx.FONT_SMALL, k != null && k[1] > 0 ? CLUB_NAAM[c] + (k[1] == 2 ? " half  " : " 3/4  ") + k[2] + " m" : "Club " + (c < 0 ? "kiezen" : CLUB_NAAM[c]) + (cm > 0 ? "  " + cm + " m" : ""), MID);
        dc.setColor(gR.vers() ? GEEL : 0xAAAAAA, Gfx.COLOR_TRANSPARENT); dc.fillRectangle(0, 168, 240, 72);
        dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT);
        if (gR.gemist) { dc.drawText(120, 186, Gfx.FONT_XTINY, "Slag vergeten?", MID); dc.drawText(120, 209, Gfx.FONT_XTINY, "Tik = toevoegen", MID); }
        else { dc.drawText(120, 196, Gfx.FONT_MEDIUM, "SLAG " + (n + 1), MID); }
    }
}
class HoleDelegate extends Ui.BehaviorDelegate {
    function initialize() { BehaviorDelegate.initialize(); }
    hidden function slag() {
        if (gR.gemist) { gR.slagAchteraf(); tril(1); vraagClub(); Ui.requestUpdate(); return; }
        var ok = gR.slag(); tril(ok ? 1 : 2); if (ok) { vraagClub(); } Ui.requestUpdate();
    }
    // de plek staat al vast; de club mag je daarna rustig kiezen, of later op je telefoon
    hidden function vraagClub() { if (gR.clubOpen()) { var v = new KeuzeView("Welke club?", CLUB_NAAM, 4, -1); Ui.pushView(v, new ClubDelegate(v, true), Ui.SLIDE_UP); } }
    hidden function naarScore() { Ui.pushView(new ScoreView(), new ScoreDelegate(), Ui.SLIDE_LEFT); }
    function onTap(e) {
        var y = e.getCoordinates()[1];
        if (y >= 166) { slag(); }
        else if (y >= 118) { var v = new KeuzeView("Club", CLUB_NAAM, 4, gR.gekozen()); Ui.pushView(v, new ClubDelegate(v, false), Ui.SLIDE_UP); }
        else { Ui.pushView(new InfoView(), new InfoDelegate(), Ui.SLIDE_DOWN); }
        return true;
    }
    function onKey(e) { if (e.getKey() == Ui.KEY_ENTER) { slag(); return true; } return false; }
    function onSwipe(e) {
        var r = e.getDirection();
        if (r == Ui.SWIPE_LEFT) { naarScore(); }
        else if (r == Ui.SWIPE_UP) { gR.ga(1); }
        else if (r == Ui.SWIPE_DOWN) { gR.ga(-1); }
        else { opties(); }
        Ui.requestUpdate();
        return true;
    }
    function onMenu() { opties(); return true; }
    function onBack() { opties(); return true; }    // niet per ongeluk uit je ronde vegen
    hidden function opties() { var v = new KeuzeView("Ronde", ["Green", gR.gemist ? "Negeer swing" : "Wis laatste slag", gR.voelen ? "Swing voelen uit" : "Swing voelen aan", "Ronde klaar", "Pauze, sluit app"], 1, -1); Ui.pushView(v, new OptieDelegate(v), Ui.SLIDE_RIGHT); }
}
class OptieDelegate extends Ui.BehaviorDelegate {
    hidden var v;
    function initialize(view) { BehaviorDelegate.initialize(); v = view; }
    function onTap(e) {
        var i = v.raak(e.getCoordinates());
        if (i == 0) { var g = new GreenView(); Ui.switchToView(g, new GreenDelegate(g), Ui.SLIDE_LEFT); }
        else if (i == 1 && gR.gemist) { gR.gemist = false; gR.kandidaat = null; Ui.popView(Ui.SLIDE_LEFT); }
        else if (i == 1) { tril(gR.wisLaatste() ? 1 : 2); Ui.popView(Ui.SLIDE_LEFT); }
        else if (i == 2) { gR.zetVoelen(!gR.voelen); tril(1); Ui.popView(Ui.SLIDE_LEFT); }
        else if (i == 3) { gR.klaar(); Ui.popView(Ui.SLIDE_IMMEDIATE); Ui.switchToView(new EindView(), new EindDelegate(), Ui.SLIDE_LEFT); }
        else if (i == 4) { gR.bewaar(); System.exit(); }
        return true;
    }
}

// ---------- plan en hindernissen ----------
class InfoView extends Ui.View {
    hidden var mStand, mGem, mPlan;
    function initialize() {
        View.initialize();
        // één keer uitrekenen: matchplay over twee lussen moet kaarten laden
        var m = gR.match(), g = gR.gemiddeld(gR.nr), p = gR.eigen(gR.nr)[2];
        mStand = m == 0 ? "Match: gelijk" : "Match: " + m.abs() + (m > 0 ? " voor" : " achter");
        mGem = g[0] > 0 ? "jij gemiddeld " + (Math.round(g[1] * 10).toNumber() / 10) + "," + (Math.round(g[1] * 10).toNumber() % 10) : "nog niet gespeeld";
        mPlan = ""; for (var i = 0; i < p.size(); i++) { mPlan += (i > 0 ? " - " : "") + CLUB_NAAM[p[i]]; }
    }
    function onUpdate(dc) {
        var l = gR.voorJe(), w = gR.windTekst(), y = 134;
        dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_WHITE); dc.clear();
        dc.drawText(120, 26, Gfx.FONT_SMALL, "2 pt = " + gR.twee(gR.nr), MID);
        dc.drawText(120, 49, Gfx.FONT_XTINY, mGem, MID);
        dc.drawText(120, 74, Gfx.FONT_SMALL, mPlan, MID);
        dc.drawText(120, 97, Gfx.FONT_XTINY, mStand, MID);
        dc.setColor(0xAAAAAA, Gfx.COLOR_TRANSPARENT); dc.drawLine(20, 111, 220, 111);
        if (w != null) { dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT); dc.drawText(120, 124, Gfx.FONT_XTINY, w, MID); y = 145; }
        for (var i = 0; i < l.size() && y < 215; i++) {
            var h = l[i];
            dc.setColor(h[0] == 0 ? 0x0055AA : 0xAA5500, Gfx.COLOR_TRANSPARENT);
            dc.drawText(120, y, Gfx.FONT_XTINY, (h[0] == 0 ? "Water" : "Bunker") + (h[1] == 1 ? " L " : (h[1] == 2 ? " R " : " ")) + h[2] + (h[3] > h[2] ? "-" + h[3] : ""), MID);
            y += 21;
        }
        if (l.size() == 0) { dc.setColor(0x555555, Gfx.COLOR_TRANSPARENT); dc.drawText(120, y + 10, Gfx.FONT_XTINY, gR.vers() ? "geen hindernissen" : "wacht op GPS", MID); }
    }
}
class InfoDelegate extends Ui.BehaviorDelegate {
    function initialize() { BehaviorDelegate.initialize(); }
    function onTap(e) { Ui.popView(Ui.SLIDE_UP); return true; }
    function onSwipe(e) { Ui.popView(Ui.SLIDE_UP); return true; }
    function onBack() { Ui.popView(Ui.SLIDE_UP); return true; }
}

// ---------- green ----------
class GreenView extends Ui.View {
    var bal = false;                                       // false: vlag neerzetten, true: je bal
    hidden var mP, mM, mUx, mUy, mS, mCx, mCy;
    function initialize() {
        View.initialize();
        var h = gR.kaart(), v = gR.vanaf(), g = h[3]; mM = h[1];
        var x = mM[0] - v[0], y = mM[1] - v[1], L = Math.sqrt(x * x + y * y); if (L < 1) { x = 0; y = 1; L = 1; }
        mUx = x / L; mUy = y / L;
        var a0 = 9999, a1 = -9999, b0 = 9999, b1 = -9999, p = [];
        for (var i = 0; i < g.size(); i += 2) {
            var q = draai(g[i], g[i + 1]); p.add(q);
            if (q[0] < a0) { a0 = q[0]; } if (q[0] > a1) { a1 = q[0]; } if (q[1] < b0) { b0 = q[1]; } if (q[1] > b1) { b1 = q[1]; }
        }
        mS = 170.0 / (a1 - a0); if (118.0 / (b1 - b0) < mS) { mS = 118.0 / (b1 - b0); }
        mCx = (a0 + a1) / 2; mCy = (b0 + b1) / 2; mP = [];
        for (var i = 0; i < p.size() && i < 64; i++) { mP.add(scherm(p[i])); }
        bal = gR.hole()[5] != null;
    }
    hidden function draai(x, y) { x -= mM[0]; y -= mM[1]; return [x * mUy - y * mUx, x * mUx + y * mUy]; }
    hidden function scherm(q) { return [Math.round(120 + (q[0] - mCx) * mS).toNumber(), Math.round(105 - (q[1] - mCy) * mS).toNumber()]; }
    // tik op het scherm terug naar een plek op de baan
    function plek(c) {
        var a = (c[0] - 120) / mS + mCx, b = (105 - c[1]) / mS + mCy;
        return [Math.round(mM[0] + a * mUy + b * mUx).toNumber(), Math.round(mM[1] - a * mUx + b * mUy).toNumber()];
    }
    function onUpdate(dc) {
        var h = gR.hole(), t = "tik waar de vlag staat";
        dc.setColor(0x005500, 0x005500); dc.clear();
        dc.setColor(0x55FF55, Gfx.COLOR_TRANSPARENT); dc.fillPolygon(mP);
        if (h[5] != null) {
            var v = scherm(draai(h[5][0], h[5][1]));
            dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT); dc.setPenWidth(2); dc.drawLine(v[0], v[1], v[0], v[1] - 22);
            dc.setColor(0xFF0000, Gfx.COLOR_TRANSPARENT); dc.fillPolygon([[v[0], v[1] - 22], [v[0] + 14, v[1] - 17], [v[0], v[1] - 12]]); dc.setPenWidth(1);
        }
        if (h[6] != null) {
            var v = scherm(draai(h[6][0], h[6][1]));
            dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT); dc.fillCircle(v[0], v[1], 7); dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_TRANSPARENT); dc.fillCircle(v[0], v[1], 5);
        }
        if (bal) { t = "tik waar je bal ligt"; }
        if (h[5] != null && h[6] != null) { var x = h[5][0] - h[6][0], y = h[5][1] - h[6][1]; t = "putt van " + Math.round(Math.sqrt(x * x + y * y) / 10).toNumber() + " m"; }
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_TRANSPARENT); dc.drawText(120, 24, Gfx.FONT_XTINY, t, MID);
        dc.setColor(bal ? Gfx.COLOR_WHITE : 0xFF0000, Gfx.COLOR_TRANSPARENT); dc.fillRectangle(0, 178, 240, 62);
        dc.setColor(bal ? Gfx.COLOR_BLACK : Gfx.COLOR_WHITE, Gfx.COLOR_TRANSPARENT); dc.drawText(120, 200, Gfx.FONT_SMALL, bal ? "Bal" : "Vlag", MID);
    }
}
class GreenDelegate extends Ui.BehaviorDelegate {
    hidden var v;
    function initialize(view) { BehaviorDelegate.initialize(); v = view; }
    function onTap(e) {
        var c = e.getCoordinates();
        if (c[1] >= 176) { v.bal = !v.bal; }
        else { gR.hole()[v.bal ? 6 : 5] = v.plek(c); gR.bewaar(); tril(1); if (!v.bal) { v.bal = true; } }
        Ui.requestUpdate();
        return true;
    }
    function onSwipe(e) { Ui.popView(Ui.SLIDE_RIGHT); return true; }
    function onKey(e) { if (e.getKey() == Ui.KEY_ENTER) { Ui.popView(Ui.SLIDE_RIGHT); return true; } return false; }
}

// ---------- score ----------
class ScoreView extends Ui.View {
    function initialize() { View.initialize(); }
    hidden function regel(dc, y, naam, n) {
        dc.setColor(0x555555, Gfx.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(22, y, 58, 40, 8); dc.fillRoundedRectangle(160, y, 58, 40, 8);
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_TRANSPARENT);
        dc.drawText(51, y + 20, Gfx.FONT_MEDIUM, "-", MID); dc.drawText(189, y + 20, Gfx.FONT_MEDIUM, "+", MID);
        dc.drawText(120, y + 7, Gfx.FONT_XTINY, naam, MID); dc.drawText(120, y + 27, Gfx.FONT_SMALL, n.toString(), MID);
    }
    function onUpdate(dc) {
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_BLACK); dc.clear();
        dc.drawText(120, 24, Gfx.FONT_XTINY, LUS_NAAM[gR.lus()] + " " + gR.holeNr(), MID);
        regel(dc, 38, "Putts", gR.hole()[0]); regel(dc, 82, "Straf", gR.hole()[4]); regel(dc, 126, "Score", leeg() ? "-" : gR.score());
        dc.setColor(GEEL, Gfx.COLOR_TRANSPARENT); dc.fillRectangle(0, 170, 240, 70);
        dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT); dc.drawText(120, 196, Gfx.FONT_SMALL, leeg() ? "+ of - = " + gR.twee(gR.nr) : "Klaar, " + gR.punten(gR.nr) + " pt", MID);
    }
    hidden function leeg() { var h = gR.hole(); return h[1] < 0 && h[3].size() == 0; }
}
class ScoreDelegate extends Ui.BehaviorDelegate {
    function initialize() { BehaviorDelegate.initialize(); }
    function onTap(e) {
        var c = e.getCoordinates(), h = gR.hole();
        if (c[1] >= 168) { klaar(); return true; }
        var stap = c[0] < 90 ? -1 : (c[0] > 150 ? 1 : 0);
        if (stap != 0 && c[1] >= 36) {
            var k = c[1] < 80 ? 0 : 4;
            if (c[1] < 124) { if (h[k] + stap >= 0) { h[k] += stap; if (h[1] >= 0 && h[3].size() > 0) { h[1] += stap; } } }
            else if (h[1] < 0 && h[3].size() == 0) { h[1] = gR.twee(gR.nr); }   // snelle invoer: begin bij de score voor 2 punten
            else { var s = gR.score() + stap; if (s >= 1) { h[1] = s == h[3].size() + h[0] + h[4] ? -1 : s; } }
            gR.bewaar(); Ui.requestUpdate();
        }
        return true;
    }
    function onKey(e) { if (e.getKey() == Ui.KEY_ENTER) { klaar(); return true; } return false; }
    hidden function klaar() {
        if (gR.score() < 1 || (gR.hole()[1] < 0 && gR.hole()[3].size() == 0)) { tril(2); return; }
        gR.hole()[2] = 1; gR.bewaar(); tril(1);
        Ui.popView(Ui.SLIDE_LEFT);
        if (!gR.ga(1)) { gR.klaar(); Ui.switchToView(new EindView(), new EindDelegate(), Ui.SLIDE_LEFT); }
    }
}
class EindView extends Ui.View {
    function initialize() { View.initialize(); }
    function onUpdate(dc) {
        var t = 0, n = 0;
        for (var i = 0; i < gR.holes.size(); i++) { var h = gR.holes[i]; if (h[2] == 1) { n++; t += h[1] >= 0 ? h[1] : h[3].size() + h[0] + h[4]; } }
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_BLACK); dc.clear();
        dc.drawText(120, 40, Gfx.FONT_XTINY, n + (n == 1 ? " hole, " : " holes, ") + t + " slagen", MID);
        dc.drawText(120, 86, Gfx.FONT_NUMBER_HOT, gR.totaal().toString(), MID);
        dc.drawText(120, 122, Gfx.FONT_XTINY, "punten", MID);
        dc.drawText(120, 142, Gfx.FONT_XTINY, gR.status, MID);
        dc.setColor(0x555555, Gfx.COLOR_TRANSPARENT); dc.fillRoundedRectangle(24, 154, 92, 46, 8);
        dc.setColor(GEEL, Gfx.COLOR_TRANSPARENT); dc.fillRoundedRectangle(124, 154, 92, 46, 8);
        dc.setColor(Gfx.COLOR_WHITE, Gfx.COLOR_TRANSPARENT); dc.drawText(70, 177, Gfx.FONT_XTINY, "Opnieuw", MID);
        dc.setColor(Gfx.COLOR_BLACK, Gfx.COLOR_TRANSPARENT); dc.drawText(170, 177, Gfx.FONT_XTINY, "Sluiten", MID);
    }
}
class EindDelegate extends Ui.BehaviorDelegate {
    function initialize() { BehaviorDelegate.initialize(); }
    function onTap(e) {
        var c = e.getCoordinates();
        if (c[1] < 150) { return true; }
        if (c[0] < 120) { gR.verstuur(); }
        else {
            // alleen wissen als hij is aangekomen, of als er bewust geen sleutel is (dan staat hij in het logboek)
            if (gR.status.equals("Verstuurd") || SLEUTEL.length() == 0) { gR.sluit(); }
            System.exit();
        }
        return true;
    }
    function onBack() { return true; }
}
