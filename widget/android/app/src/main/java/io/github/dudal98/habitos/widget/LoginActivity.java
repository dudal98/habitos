package io.github.dudal98.habitos.widget;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;

/** Entrar com a mesma conta do site. Depois disso, o widget mostra os hábitos. */
public class LoginActivity extends Activity {
    private TextView info;
    private EditText email, password;
    private Button go;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setContentView(R.layout.login);
        info = findViewById(R.id.info);
        email = findViewById(R.id.email);
        password = findViewById(R.id.password);
        go = findViewById(R.id.go);
        findViewById(R.id.open).setOnClickListener(x -> startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(Api.APP_URL))));
        go.setOnClickListener(x -> {
            if (Api.loggedIn(this)) { Api.logout(this); HabitosWidget.update(this); show(); }
            else login();
        });
        show();
    }

    private void show() {
        boolean in = Api.loggedIn(this);
        email.setVisibility(in ? View.GONE : View.VISIBLE);
        password.setVisibility(in ? View.GONE : View.VISIBLE);
        go.setText(in ? "Sair da conta" : "Entrar");
        go.setEnabled(true);
        info.setText(in
            ? "Conectado como " + Api.email(this) + ".\n\nPara colocar o widget: segure num espaço vazio da tela inicial, toque em Widgets e escolha Hábitos widget. Tocar num hábito simples marca como feito; os outros abrem no app."
            : "Entre com a mesma conta do app Hábitos. Depois, segure na tela inicial, toque em Widgets e escolha Hábitos widget.");
    }

    private void login() {
        String e = email.getText().toString().trim(), p = password.getText().toString();
        if (e.isEmpty() || p.isEmpty()) { info.setText("Preencha o e-mail e a senha."); return; }
        go.setEnabled(false);
        info.setText("Entrando…");
        new Thread(() -> {
            String err = null;
            try { Api.login(this, e, p); }
            catch (Exception x) { err = x instanceof Api.HttpError ? x.getMessage() : "Sem conexão. Tente de novo."; }
            String msg = err;
            runOnUiThread(() -> {
                if (msg != null) { info.setText(msg); go.setEnabled(true); return; }
                password.setText("");
                HabitosWidget.update(this);
                show();
            });
        }).start();
    }
}
