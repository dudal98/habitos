package io.github.dudal98.habitos.widget;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import org.json.JSONArray;
import org.json.JSONObject;

/** Cópia em Java das regras de js/logic.js usadas no widget: em que dia o hábito vale e quando está feito. */
final class Rules {
    private Rules() {}

    static String str(JSONObject o, String k) {
        Object v = o.opt(k);
        return v == null || v == JSONObject.NULL ? "" : String.valueOf(v);
    }

    static double num(JSONObject o, String k, double d) {
        Object v = o.opt(k);
        if (v instanceof Number) return ((Number) v).doubleValue();
        try { return Double.parseDouble(String.valueOf(v)); } catch (RuntimeException e) { return d; }
    }

    static LocalDate parse(String s) { return LocalDate.parse(s); }
    static String addDays(String s, int n) { return parse(s).plusDays(n).toString(); }
    /** Domingo = 0, como no JavaScript. */
    static int dow(String s) { return parse(s).getDayOfWeek().getValue() % 7; }
    static String weekStart(String s) { return addDays(s, -dow(s)); }
    static String monthStart(String s) { return s.substring(0, 8) + "01"; }
    static String monthEnd(String s) { LocalDate d = parse(s); return d.withDayOfMonth(d.lengthOfMonth()).toString(); }

    static String periodOf(JSONObject h) {
        String p = str(h, "period");
        return "count".equals(str(h, "type")) && !p.isEmpty() ? p : "day";
    }

    static String[] bounds(JSONObject h, String date) {
        String p = periodOf(h);
        if (p.equals("week")) return new String[] { weekStart(date), addDays(weekStart(date), 6) };
        if (p.equals("month")) return new String[] { monthStart(date), monthEnd(date) };
        return new String[] { date, date };
    }

    /** logs: { data: valor } */
    static double total(JSONObject h, Map<String, Double> logs, String date) {
        String[] b = bounds(h, date);
        double s = 0;
        for (String d = b[0]; d.compareTo(b[1]) <= 0; d = addDays(d, 1)) {
            Double v = logs.get(d);
            if (v != null) s += v;
        }
        return s;
    }

    private static boolean has(JSONArray a, int n) {
        if (a == null) return false;
        for (int i = 0; i < a.length(); i++) if (a.optInt(i, -1) == n) return true;
        return false;
    }

    static boolean everyGap(JSONObject h) {
        return periodOf(h).equals("day") && "gap".equals(str(h, "sched")) && num(h, "gap", 0) >= 2;
    }

    static boolean isDue(JSONObject h, String date) {
        if (date.compareTo(str(h, "start")) < 0) return false;
        if (!periodOf(h).equals("day")) return true;
        String sched = str(h, "sched");
        if (sched.equals("days")) return has(h.optJSONArray("days"), dow(date));
        if (sched.equals("mdays")) {
            // 29, 30 e 31 caem no último dia dos meses mais curtos.
            JSONArray m = h.optJSONArray("mdays");
            int n = Integer.parseInt(date.substring(8)), last = Integer.parseInt(monthEnd(date).substring(8));
            if (m != null) for (int i = 0; i < m.length(); i++) if (Math.min(m.optInt(i), last) == n) return true;
            return false;
        }
        if (everyGap(h)) {
            String since = str(h, "since").isEmpty() ? str(h, "start") : str(h, "since");
            long days = ChronoUnit.DAYS.between(parse(since), parse(date));
            return days % (long) num(h, "gap", 1) == 0;
        }
        return true;
    }

    static boolean isDone(JSONObject h, Map<String, Double> logs, String date) {
        String type = str(h, "type");
        if (type.equals("mood") || type.equals("weight")) return logs.get(date) != null;
        if (type.equals("quit")) {
            Double v = logs.get(date);
            return date.compareTo(str(h, "start")) >= 0 && (v == null || v == 0);
        }
        double t = total(h, logs, date), target = num(h, "target", 1);
        return "neg".equals(str(h, "goal")) ? t <= target : t >= target;
    }

    /** Toque no widget soma 1, igual ao botão da tela Hoje; os outros casos abrem o app. */
    static boolean quickTap(JSONObject h, Map<String, Double> logs, String date) {
        if (!"count".equals(str(h, "type"))) return false;
        double target = num(h, "target", 1);
        Double v = logs.get(date);
        if (!"neg".equals(str(h, "goal")) && isDone(h, logs, date)) return target == 1 && v != null && v != 0;
        String unit = str(h, "unit");
        return target <= 12 && !java.util.Arrays.asList("minutos", "horas", "km", "ml", "litros", "kcal", "passos").contains(unit);
    }

    static String fmt(double n) {
        if (n == Math.rint(n)) return String.valueOf((long) n);
        return String.format(java.util.Locale.forLanguageTag("pt-BR"), "%.2f", n).replaceAll("0+$", "");
    }

    static String unitOf(String u, double n) { return u.equals("vez") ? (n == 1 ? "vez" : "vezes") : u; }

    static String valueText(JSONObject h, Map<String, Double> logs, String date) {
        String type = str(h, "type");
        if (type.equals("mood")) return logs.get(date) == null ? "Como você está?" : "Registrado";
        if (type.equals("weight")) return logs.get(date) == null ? "Registrar peso" : "Registrado";
        double target = num(h, "target", 1);
        return (fmt(total(h, logs, date)) + " / " + fmt(target) + " " + unitOf(str(h, "unit"), target)).trim();
    }
}
