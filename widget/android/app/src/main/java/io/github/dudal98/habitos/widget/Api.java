package io.github.dudal98.habitos.widget;

import android.content.Context;
import android.content.SharedPreferences;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

import org.json.JSONException;
import org.json.JSONObject;

/** Login e chamadas ao Supabase, iguais às de js/auth.js. A chave é a pública do site. */
final class Api {
    private Api() {}

    static final String SUPABASE_URL = "https://ywbcwwdfpxcortwaypnt.supabase.co";
    static final String SUPABASE_KEY = "sb_publishable_NDss3LfJLCX92sD8sbX1Xw_02oCOvxC";
    static final String APP_URL = "https://dudal98.github.io/habitos/";

    static final class HttpError extends IOException {
        final int status;
        HttpError(int status, String msg) { super(msg); this.status = status; }
    }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("sessao", Context.MODE_PRIVATE); }

    static boolean loggedIn(Context c) { return prefs(c).contains("refresh"); }
    static String email(Context c) { return prefs(c).getString("email", ""); }

    private static void save(Context c, JSONObject j) throws JSONException {
        prefs(c).edit()
            .putString("email", j.getJSONObject("user").optString("email"))
            .putString("access", j.getString("access_token"))
            .putString("refresh", j.getString("refresh_token"))
            .putLong("exp", System.currentTimeMillis() + j.getLong("expires_in") * 1000)
            .apply();
    }

    static void login(Context c, String email, String password) throws IOException, JSONException {
        JSONObject body = new JSONObject().put("email", email).put("password", password);
        save(c, new JSONObject(call("POST", "/auth/v1/token?grant_type=password", body.toString(), null)));
    }

    static void logout(Context c) {
        String access = prefs(c).getString("access", null);
        prefs(c).edit().clear().apply();
        c.getSharedPreferences("cache", Context.MODE_PRIVATE).edit().clear().apply();
        if (access != null) new Thread(() -> {
            try { call("POST", "/auth/v1/logout?scope=local", null, access); } catch (IOException ignored) { /* já saiu deste aparelho */ }
        }).start();
    }

    /** Token válido, renovado quando perto de vencer. Sem conta: null. */
    static synchronized String token(Context c, boolean force) throws IOException {
        SharedPreferences p = prefs(c);
        String refresh = p.getString("refresh", null);
        if (refresh == null) return null;
        if (!force && p.getLong("exp", 0) - System.currentTimeMillis() > 60000) return p.getString("access", null);
        try {
            String body = new JSONObject().put("refresh_token", refresh).toString();
            JSONObject j = new JSONObject(call("POST", "/auth/v1/token?grant_type=refresh_token", body, null));
            save(c, j);
            return j.getString("access_token");
        } catch (HttpError e) {
            if (e.status == 400 || e.status == 401 || e.status == 403) { p.edit().clear().apply(); return null; }
            throw e;
        } catch (JSONException e) {
            throw new IOException(e);
        }
    }

    /** Chamada com a conta; renova o token uma vez se o servidor recusar. */
    static String authed(Context c, String method, String path, String body) throws IOException {
        for (int i = 0; ; i++) {
            String t = token(c, i > 0);
            if (t == null) throw new HttpError(401, "Entre na sua conta");
            try { return call(method, path, body, t); } catch (HttpError e) { if (e.status != 401 || i > 0) throw e; }
        }
    }

    static String call(String method, String path, String body, String token) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(SUPABASE_URL + path).openConnection();
        try {
            h.setRequestMethod(method);
            h.setConnectTimeout(10000);
            h.setReadTimeout(15000);
            h.setUseCaches(false);
            h.setRequestProperty("apikey", SUPABASE_KEY);
            h.setRequestProperty("Content-Type", "application/json");
            if (token != null) h.setRequestProperty("Authorization", "Bearer " + token);
            if (body != null) {
                h.setDoOutput(true);
                try (OutputStream o = h.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            int code = h.getResponseCode();
            String text = read(code < 400 ? h.getInputStream() : h.getErrorStream());
            if (code >= 400) throw new HttpError(code, message(code, text));
            return text;
        } finally {
            h.disconnect();
        }
    }

    private static String message(int code, String text) {
        String err = "";
        try { err = new JSONObject(text).optString("error_code"); } catch (JSONException ignored) { /* resposta sem JSON */ }
        if (err.equals("invalid_credentials")) return "E-mail ou senha incorretos.";
        if (err.equals("email_not_confirmed")) return "Este e-mail ainda não foi confirmado.";
        if (code == 429) return "Muitas tentativas. Espere um pouco.";
        return "O servidor respondeu com erro " + code + ".";
    }

    private static String read(InputStream in) throws IOException {
        if (in == null) return "";
        try (InputStream s = in) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; (n = s.read(b)) > 0; ) out.write(b, 0, n);
            return out.toString("UTF-8");
        }
    }
}
