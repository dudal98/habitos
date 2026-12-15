package io.github.dudal98.habitos.widget;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/** Toque numa linha: hábito simples é marcado ali mesmo; os outros abrem no app. */
public class TapActivity extends Activity {
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String id = getIntent().getStringExtra("id");
        if (id != null) {
            if (getIntent().getBooleanExtra("quick", false))
                sendBroadcast(new Intent(HabitosWidget.TAP).setClass(this, HabitosWidget.class).putExtra("id", id));
            else
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.APP_URL + "#/habito/" + Uri.encode(id))));
        }
        finish();
    }
}
