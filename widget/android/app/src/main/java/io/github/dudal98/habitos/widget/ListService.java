package io.github.dudal98.habitos.widget;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;

import org.json.JSONArray;
import org.json.JSONObject;

/** Linhas da lista do widget, lidas da cópia salva por Data.refresh. */
public class ListService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new Rows(getApplicationContext());
    }

    static final class Rows implements RemoteViewsFactory {
        private final Context c;
        private JSONArray rows = new JSONArray();

        Rows(Context c) { this.c = c; }

        @Override public void onCreate() {}
        @Override public void onDestroy() {}

        @Override
        public void onDataSetChanged() {
            JSONObject day = Data.cache(c);
            JSONArray r = day.optJSONArray("rows");
            rows = r != null && day.optString("date").equals(Data.today()) ? r : new JSONArray();
        }

        @Override public int getCount() { return rows.length(); }

        @Override
        public RemoteViews getViewAt(int i) {
            JSONObject r = rows.optJSONObject(i);
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.row);
            if (r == null) return v;
            v.setTextViewText(R.id.name, r.optString("name"));
            v.setTextViewText(R.id.value, r.optString("value"));
            int color;
            try { color = Color.parseColor(r.optString("color")); } catch (IllegalArgumentException e) { color = 0xFF9FA8DA; }
            v.setInt(R.id.dot, "setBackgroundColor", color);
            v.setImageViewResource(R.id.tick, r.optBoolean("done") ? R.drawable.tick_on : R.drawable.tick_off);
            v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("id", r.optString("id")).putExtra("quick", r.optBoolean("quick")));
            return v;
        }

        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i; }
        @Override public boolean hasStableIds() { return false; }
    }
}
