using Toybox.System;
using Toybox.Timer;
using Toybox.WatchUi as Ui;
// Loopt vanzelf langs de schermen, om ze in de simulator te bekijken
(:demo) class Demo {
    hidden var t = new Timer.Timer(), n = 0;
    function initialize() { t.start(method(:stap), 1000, true); }
    function plek(f) { var q = TEES["P"], m = gR.kaart()[1], x = q[10], y = q[11]; naar(gR, x + (m[0] - x) * f, y + (m[1] - y) * f); }
    function stap() {
        n++;
        if (n == 1) { gR.opnemen = false; gR.begin("P", 19); for (var i = 0; i < 5; i++) { gR.nr = i; speel(gR, 4 + i % 2, 2); } gR.nr = 5; gR.bewaar(); plek(0); Ui.switchToView(new HoleView(), new HoleDelegate(), Ui.SLIDE_IMMEDIATE); gR.naWind(200, {"current" => {"wind_speed_10m" => 23, "wind_direction_10m" => 60}}); }
        if (n < 7) { plek(0); }
        if (n == 7) { Ui.pushView(new InfoView(), new InfoDelegate(), Ui.SLIDE_IMMEDIATE); }
        if (n > 7 && n < 13) { plek(0); }
        if (n == 13) { Ui.popView(Ui.SLIDE_IMMEDIATE); gR.slag(); }
        if (n > 13 && n < 19) { plek(0.35); }
        if (n == 19) { Ui.pushView(new InfoView(), new InfoDelegate(), Ui.SLIDE_IMMEDIATE); }
        if (n > 19 && n < 25) { plek(0.35); }
        if (n == 25) { gR.nr = 6; Ui.switchToView(new ScoreView(), new ScoreDelegate(), Ui.SLIDE_IMMEDIATE); }
        if (n == 31) { gR.hole()[1] = 5; gR.hole()[0] = 2; Ui.requestUpdate(); }
        if (n == 36) { gR.klaar(); Ui.switchToView(new EindView(), new EindDelegate(), Ui.SLIDE_IMMEDIATE); var s = System.getSystemStats(); System.println("GEHEUGEN " + s.usedMemory + " van " + s.totalMemory); }
        if (n == 41) { gR.sluit(); var v = new KeuzeView("Eerste lus", ["Peren", "Appel", "Kersen", "Oude rondes"], 1, -1); Ui.switchToView(v, new LusDelegate(v, ""), Ui.SLIDE_IMMEDIATE); t.stop(); }
    }
}
