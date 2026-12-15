package io.github.dudal98.habitos.widget;

import android.content.Context;
import android.net.Uri;

import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Busca os hábitos no banco, monta a lista de hoje e grava o toque de "feito". */
final class Data {
    private Data() {}

    static String today() { return LocalDate.now().toString(); }

    /** Tudo o que o widget precisa para o dia de hoje. */
    static final class Day {
        final String date;
        final List<JSONObject> habits = new ArrayList<>();
        final Map<String, Map<String, Double>> logs = new HashMap<>();
        final Map<String, JSONObject> logRecords = new HashMap<>();
        Day(String date) { this.date = date; }
        Map<String, Double> logsOf(String id) { return logs.computeIfAbsent(id, k -> new HashMap<>()); }
        JSONObject habit(String id) { for (JSONObject h : habits) if (h.optString("id").equals(id)) return h; return null; }
    }

    private static String q(String s) { return Uri.encode(s, "*,.:()"); }

    /** Lê todas as páginas (o Supabase entrega no máximo 1000 linhas por vez). */
    private static List<JSONObject> rows(Context c, String query) throws IOException, JSONException {
        List<JSONObject> out = new ArrayList<>();
        for (int from = 0; ; from += 1000) {
            JSONArray a = new JSONArray(Api.authed(c, "GET", "/rest/v1/records?" + query + "&order=id.asc&limit=1000&offset=" + from, null));
            for (int i = 0; i < a.length(); i++) out.add(a.getJSONObject(i));
            if (a.length() < 1000) return out;
        }
    }

    static Day load(Context c) throws IOException, JSONException {
        Day day = new Day(today());
        String from = Rules.weekStart(day.date).compareTo(Rules.monthStart(day.date)) < 0 ? Rules.weekStart(day.date) : Rules.monthStart(day.date);
        boolean journal = false;
        for (JSONObject r : rows(c, "select=data&" + q("data->>kind") + "=eq.habit")) {
            JSONObject h = r.getJSONObject("data");
            if (h.optBoolean("deleted") || h.optBoolean("archived")) continue;
            if (Rules.str(h, "type").equals("quit") || !Rules.isDue(h, day.date)) continue;
            day.habits.add(h);
            journal |= Rules.str(h, "type").equals("journal");
        }
        for (JSONObject r : rows(c, "select=data&id=like." + q("log:*") + "&" + q("data->>date") + "=gte." + from)) {
            JSONObject l = r.getJSONObject("data");
            day.logRecords.put(l.optString("id"), l);
            if (l.optBoolean("deleted")) continue;
            String d = Rules.str(l, "date");
            if (d.compareTo(day.date) > 0) continue;
            Map<String, Double> m = day.logsOf(Rules.str(l, "habitId"));
            double v = Rules.num(l, "value", 0);
            // Humor e peso podem ter vários registros no dia; aqui só importa se existe algum.
            m.put(d, m.containsKey(d) ? m.get(d) + v : v);
        }
        if (journal) {
            // O diário conta as entradas escritas.
            for (JSONObject e : rows(c, "select=h:" + q("data->>habitId") + ",d:" + q("data->>date") + ",x:" + q("data->>deleted") + "&" + q("data->>kind") + "=eq.entry&" + q("data->>date") + "=gte." + from)) {
                if ("true".equals(Rules.str(e, "x"))) continue;
                String d = Rules.str(e, "d");
                if (d.compareTo(day.date) > 0) continue;
                Map<String, Double> m = day.logsOf(Rules.str(e, "h"));
                m.put(d, m.getOrDefault(d, 0.0) + 1);
            }
        }
        // Mesma ordem da tela Hoje: diários, semanais, mensais; depois a ordem escolhida no app.
        day.habits.sort((a, b) -> {
            int g = group(a) - group(b);
            if (g != 0) return g;
            int p = Double.compare(Rules.num(a, "pos", 1e9), Rules.num(b, "pos", 1e9));
            return p != 0 ? p : Double.compare(Rules.num(a, "createdAt", 0), Rules.num(b, "createdAt", 0));
        });
        return day;
    }

    private static int group(JSONObject h) {
        String p = Rules.periodOf(h);
        return p.equals("day") ? 0 : p.equals("week") ? 1 : 2;
    }

    /** Lista pronta para o widget, guardada no aparelho. */
    static JSONObject summary(Day day) throws JSONException {
        JSONArray list = new JSONArray();
        int done = 0;
        for (JSONObject h : day.habits) {
            String id = h.getString("id");
            Map<String, Double> l = day.logsOf(id);
            boolean ok = Rules.isDone(h, l, day.date);
            if (ok) done++;
            list.put(new JSONObject()
                .put("id", id)
                .put("name", Rules.str(h, "name"))
                .put("color", Rules.str(h, "color"))
                .put("value", Rules.valueText(h, l, day.date))
                .put("done", ok && !"neg".equals(Rules.str(h, "goal")))
                .put("quick", Rules.quickTap(h, l, day.date)));
        }
        return new JSONObject().put("date", day.date).put("rows", list).put("done", done).put("total", day.habits.size());
    }

    static void refresh(Context c) {
        try {
            if (!Api.loggedIn(c)) return;
            save(c, summary(load(c)));
        } catch (IOException | JSONException e) {
            try {
                JSONObject old = cache(c);
                save(c, old.put("error", e instanceof Api.HttpError ? e.getMessage() : "Sem conexão"));
            } catch (JSONException ignored) { /* sem cópia salva */ }
        }
    }

    static JSONObject cache(Context c) {
        try { return new JSONObject(c.getSharedPreferences("cache", Context.MODE_PRIVATE).getString("day", "{}")); }
        catch (JSONException e) { return new JSONObject(); }
    }

    private static void save(Context c, JSONObject day) {
        c.getSharedPreferences("cache", Context.MODE_PRIVATE).edit().putString("day", day.toString()).apply();
    }

    /** O toque do widget: soma 1 ao dia, ou desfaz quando a meta é uma vez só. */
    static void tap(Context c, String habitId) throws IOException, JSONException {
        Day day = load(c);
        JSONObject h = day.habit(habitId);
        if (h == null) return;
        Map<String, Double> l = day.logsOf(habitId);
        if (!Rules.quickTap(h, l, day.date)) return;
        String id = "log:" + habitId + ":" + day.date;
        JSONObject prev = day.logRecords.get(id);
        long updatedAt = Math.max(System.currentTimeMillis(), prev == null ? 0 : (long) Rules.num(prev, "updatedAt", 0) + 1);
        Double v = l.get(day.date);
        boolean undo = !"neg".equals(Rules.str(h, "goal")) && Rules.isDone(h, l, day.date);
        JSONObject rec = new JSONObject().put("id", id).put("kind", "log").put("updatedAt", updatedAt);
        if (undo) rec.put("deleted", true);
        else {
            double value = (v == null ? 0 : v) + 1;
            JSONObject live = prev == null || prev.optBoolean("deleted") ? null : prev;
            rec.put("habitId", habitId).put("date", day.date).put("value", number(value)).put("hits", nextHits(live, value, now()));
        }
        Api.authed(c, "POST", "/rest/v1/rpc/push_records", new JSONObject().put("items", new JSONArray().put(rec)).toString());
        refresh(c);
    }

    private static String now() {
        LocalTime t = LocalTime.now();
        return String.format("%02d:%02d", t.getHour(), t.getMinute());
    }

    private static Object number(double n) { return n == Math.rint(n) ? (Object) (long) n : (Object) n; }
    private static double r2(double n) { return Math.round(n * 100) / 100.0; }
    private static double sum(List<double[]> hits) { double s = 0; for (double[] x : hits) s += x[0]; return r2(s); }

    /** Igual a hitsOf + nextHits de js/logic.js: guarda quanto entrou em cada horário. */
    static JSONArray nextHits(JSONObject log, double value, String t) throws JSONException {
        List<String> times = new ArrayList<>();
        List<double[]> hits = new ArrayList<>();
        if (log != null) {
            JSONArray a = log.optJSONArray("hits");
            if (a != null) for (int i = 0; i < a.length(); i++) {
                JSONObject x = a.optJSONObject(i);
                String tt = x == null ? "" : Rules.str(x, "t");
                times.add(tt.matches("\\d\\d:\\d\\d") ? tt : "");
                hits.add(new double[] { x == null ? 0 : Rules.num(x, "v", 0) });
            }
            double old = Rules.num(log, "value", 0);
            if (hits.isEmpty() || sum(hits) != r2(old)) {
                // Registro antigo: só dá para saber a hora se ele foi feito no próprio dia.
                times.clear(); hits.clear();
                long at = (long) Rules.num(log, "updatedAt", 0);
                java.time.LocalDateTime w = java.time.LocalDateTime.ofInstant(Instant.ofEpochMilli(at), ZoneId.systemDefault());
                boolean same = at > 0 && w.toLocalDate().toString().equals(Rules.str(log, "date"));
                times.add(same ? String.format("%02d:%02d", w.getHour(), w.getMinute()) : "");
                hits.add(new double[] { old });
            }
        }
        double d = r2(value - sum(hits));
        if (d > 0) {
            for (int i = hits.size() - 1; i >= 0; i--) if (hits.get(i)[0] <= 0) { hits.remove(i); times.remove(i); }
            int last = hits.size() - 1;
            if (last >= 0 && times.get(last).equals(t)) hits.get(last)[0] = r2(hits.get(last)[0] + d);
            else { hits.add(new double[] { d }); times.add(t); }
        }
        JSONArray out = new JSONArray();
        for (int i = 0; i < hits.size(); i++) out.put(new JSONObject().put("t", times.get(i)).put("v", number(hits.get(i)[0])));
        if (out.length() == 0) out.put(new JSONObject().put("t", t).put("v", number(value)));
        return out;
    }
}
