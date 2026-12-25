using Toybox.System;
using Toybox.Timer;
using Toybox.WatchUi as Ui;
// Loopt vanzelf langs de schermen, om ze in de simulator te bekijken
(:demo) class Demo {
    hidden var t = new Timer.Timer(), n = -5;                 // eerst vijf holes, een per tik
    function initialize() { t.start(method(:stap), 1000, true); }
    function plek(f) { var q = TEES["P"], m = gR.kaart()[1], x = q[10], y = q[11]; naar(gR, x + (m[0] - x) * f, y + (m[1] - y) * f); }
    function stap() {
        n++;
        if (n == -4) { gR.opnemen = false; gR.begin("P", 19); gR.zetTelt(false); }
        if (n < 1) { gR.nr = n + 4; speel(gR, 4 + n.abs() % 2, 2); return; }
        if (n == 1) { gR.nr = 5; gR.bewaar(); plek(0); Ui.switchToView(new HoleView(), new HoleDelegate(), Ui.SLIDE_IMMEDIATE); gR.naWind(200, {"current" => {"wind_speed_10m" => 23, "wind_direction_10m" => 60}}); }
        if (n < 7) { plek(0); }
        if (n == 7) { Ui.pushView(new InfoView(), new InfoDelegate(), Ui.SLIDE_IMMEDIATE); }
        if (n > 7 && n < 13) { plek(0); }
        if (n == 10) { Ui.popView(Ui.SLIDE_IMMEDIATE); gR.zetTelt(true); }
        if (n == 12) { gR.zetTelt(false); Ui.pushView(new InfoView(), new InfoDelegate(), Ui.SLIDE_IMMEDIATE); }
        if (n == 13) { Ui.popView(Ui.SLIDE_IMMEDIATE); gR.slag(); }
        if (n > 13 && n < 19) { plek(0.35); }
        if (n == 19) { Ui.pushView(new InfoView(), new InfoDelegate(), Ui.SLIDE_IMMEDIATE); }
        if (n > 19 && n < 25) { plek(0.35); }
        if (n == 22) { gR.hole()[5] = [gR.kaart()[1][0] + 40, gR.kaart()[1][1] + 30]; gR.hole()[6] = [gR.kaart()[1][0] - 20, gR.kaart()[1][1] - 40]; var g = new GreenView(); Ui.switchToView(g, new GreenDelegate(g), Ui.SLIDE_IMMEDIATE); }
        if (n == 25) { Ui.popView(Ui.SLIDE_IMMEDIATE); gR.slag(); plek(0.9); }
        if (n > 25 && n < 28) { plek(0.9); }
        if (n == 28) { gR.nr = 6; Ui.switchToView(new ScoreView(), new ScoreDelegate(), Ui.SLIDE_IMMEDIATE); }
        if (n == 31) { gR.hole()[1] = 5; gR.hole()[0] = 2; Ui.requestUpdate(); }
        if (n == 36) { gR.klaar(); Ui.switchToView(new EindView(), new EindDelegate(), Ui.SLIDE_IMMEDIATE); var s = System.getSystemStats(); System.println("GEHEUGEN " + s.usedMemory + " van " + s.totalMemory); }
        if (n == 41) { gR.sluit(); var v = new KeuzeView("Eerste lus", ["Peren", "Appel", "Kersen", "Oude rondes"], 1, -1); Ui.switchToView(v, new LusDelegate(v, ""), Ui.SLIDE_IMMEDIATE); t.stop(); }
    }
}
