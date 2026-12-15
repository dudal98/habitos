package io.github.dudal98.habitos.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;

import java.time.LocalDate;
import java.time.ZoneId;

import org.json.JSONObject;

/** Widget da tela inicial: hábitos de hoje, com toque para marcar. */
public class HabitosWidget extends AppWidgetProvider {
    static final String REFRESH = "io.github.dudal98.habitos.widget.REFRESH";
    static final String TAP = "io.github.dudal98.habitos.widget.TAP";

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        work(c, null);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        super.onReceive(c, i);
        if (REFRESH.equals(i.getAction())) work(c, null);
        else if (TAP.equals(i.getAction())) work(c, i.getStringExtra("id"));
    }

    @Override
    public void onDisabled(Context c) {
        alarms(c).cancel(refreshIntent(c));
    }

    /** Busca os dados fora da tela principal e redesenha. */
    private void work(Context c, String tapId) {
        Context app = c.getApplicationContext();
        PendingResult done = goAsync();
        render(app, true);
        new Thread(() -> {
            try {
                if (tapId != null) {
                    try { Data.tap(app, tapId); } catch (Exception e) { Data.refresh(app); }
                } else Data.refresh(app);
                render(app, false);
                scheduleMidnight(app);
            } finally {
                done.finish();
            }
        }).start();
    }

    static void update(Context c) {
        c.sendBroadcast(new Intent(REFRESH).setClass(c, HabitosWidget.class));
    }

    static void render(Context c, boolean busy) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, HabitosWidget.class));
        JSONObject day = Data.cache(c);
        for (int id : ids) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
            v.setOnClickPendingIntent(R.id.refresh, refreshIntent(c));
            v.setOnClickPendingIntent(R.id.head, PendingIntent.getActivity(c, 1,
                new Intent(Intent.ACTION_VIEW, Uri.parse(Api.APP_URL + "#/hoje")), PendingIntent.FLAG_IMMUTABLE));
            if (!Api.loggedIn(c)) {
                v.setTextViewText(R.id.sub, "");
                v.setViewVisibility(R.id.list, View.GONE);
                v.setViewVisibility(R.id.empty, View.VISIBLE);
                v.setTextViewText(R.id.empty, "Toque aqui para entrar na sua conta");
                v.setOnClickPendingIntent(R.id.empty, PendingIntent.getActivity(c, 2,
                    new Intent(c, LoginActivity.class), PendingIntent.FLAG_IMMUTABLE));
                m.updateAppWidget(id, v);
                continue;
            }
            String sub;
            if (busy) sub = "Atualizando…";
            else if (day.has("error")) sub = day.optString("error");
            else if (!day.has("total")) sub = "";
            else if (!day.optString("date").equals(Data.today())) sub = "Toque em atualizar";
            else sub = day.optInt("done") + " de " + day.optInt("total") + " feitos";
            v.setTextViewText(R.id.sub, sub);
            v.setViewVisibility(R.id.list, View.VISIBLE);
            v.setViewVisibility(R.id.empty, View.GONE);
            Intent svc = new Intent(c, ListService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
            svc.setData(Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME)));
            v.setRemoteAdapter(R.id.list, svc);
            v.setEmptyView(R.id.list, R.id.empty);
            v.setTextViewText(R.id.empty, day.has("total") ? "Nada para hoje" : "Carregando…");
            v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, 3,
                new Intent(c, TapActivity.class), PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT));
            m.updateAppWidget(id, v);
            if (!busy) m.notifyAppWidgetViewDataChanged(id, R.id.list);
        }
    }

    private static AlarmManager alarms(Context c) { return (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); }

    private static PendingIntent refreshIntent(Context c) {
        return PendingIntent.getBroadcast(c, 0, new Intent(REFRESH).setClass(c, HabitosWidget.class), PendingIntent.FLAG_IMMUTABLE);
    }

    /** Vira o dia: a lista começa de novo logo depois da meia-noite. */
    private static void scheduleMidnight(Context c) {
        long at = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 60000;
        alarms(c).set(AlarmManager.RTC, at, refreshIntent(c));
    }
}
