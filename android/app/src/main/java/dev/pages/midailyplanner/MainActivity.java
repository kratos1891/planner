package dev.pages.midailyplanner;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.webkit.JavaScriptReplyProxy;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

/** El planner: la misma página de siempre, y del otro lado del puente (src/android.ts) lo que una página no puede hacer. */
@SuppressWarnings("deprecation")
public class MainActivity extends Activity {
    private static final int MICRO = 1, LUGAR = 2, AVISAR = 3, ARCHIVO = 4, GUARDAR = 5, OIR = 6;
    /** Lo más viejo con lo que la página se ve bien. En Android 8 y 9 el último que hay es el 138. */
    private static final int NAVEGADOR_MINIMO = 111;

    private FrameLayout raiz;
    private WebView web;
    private JavaScriptReplyProxy pagina; // aparece cuando la página saluda
    private PermissionRequest quiereMicro;
    private GeolocationPermissions.Callback quiereLugar;
    private ValueCallback<Uri[]> quiereArchivo;
    private long esperaAviso;
    private boolean encenderAvisos;
    private TextToSpeech voz;
    private SpeechRecognizer oreja;
    private long esperaOir;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        raiz = new FrameLayout(this);
        raiz.setBackgroundColor(getColor(R.color.fondo));
        raiz.setOnApplyWindowInsetsListener((v, i) -> {
            if (Build.VERSION.SDK_INT < 30) return v.onApplyWindowInsets(i);
            Insets x = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(x.left, x.top, x.right, x.bottom);
            return WindowInsets.CONSUMED;
        });
        setContentView(raiz);
        if (viejo()) return;
        armar();
        web.loadUrl(direccion(getIntent()));
        SincronizarJob.cadaTanto(this);
    }

    // ---- La página ----

    private boolean viejo() {
        PackageInfo n = WebViewCompat.getCurrentWebViewPackage(this);
        int version = 0;
        try { if (n != null && n.versionName != null) version = Integer.parseInt(n.versionName.split("\\.")[0]); } catch (NumberFormatException e) { version = NAVEGADOR_MINIMO; }
        if (version >= NAVEGADOR_MINIMO && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) return false;
        String cual = n == null ? "com.google.android.webview" : n.packageName;
        cartel("Falta actualizar una pieza de Android", "El planner se dibuja con " + ("com.android.chrome".equals(cual) ? "Chrome" : "“Android System WebView”") + ", que en este teléfono es muy viejo. Actualizalo gratis en Play Store y volvé a abrir el planner.",
            "Actualizar", () -> afuera(Uri.parse("https://play.google.com/store/apps/details?id=" + cual)));
        return true;
    }

    private void cartel(String titulo, String texto, String accion, Runnable hacer) {
        raiz.removeAllViews();
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        int p = Math.round(28 * getResources().getDisplayMetrics().density);
        l.setPadding(p, p, p, p);
        for (String s : new String[]{ titulo, texto }) {
            TextView t = new TextView(this);
            t.setText(s);
            t.setGravity(Gravity.CENTER);
            t.setTextSize(s.equals(titulo) ? 21 : 16);
            t.setTextColor(getColor(s.equals(titulo) ? R.color.texto : R.color.suave));
            t.setPadding(0, 0, 0, p / 2);
            l.addView(t);
        }
        Button b = new Button(this);
        b.setText(accion);
        b.setAllCaps(false);
        b.setOnClickListener(v -> hacer.run());
        l.addView(b, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        raiz.addView(l);
    }

    /** Con qué se abre: el inicio, lo que se tocó en el widget o en el ícono, o la vuelta de Google. */
    private String direccion(Intent i) {
        Uri.Builder u = Uri.parse(BuildConfig.SITIO + "/").buildUpon();
        Uri d = i == null ? null : i.getData();
        if (d != null && "dev.pages.midailyplanner".equals(d.getScheme())) {
            for (String k : new String[]{ "code", "error", "error_code" }) if (d.getQueryParameter(k) != null) u.appendQueryParameter(k, d.getQueryParameter(k));
        } else if (pide(i) != null) u.appendQueryParameter("abrir", pide(i));
        return u.build().toString();
    }
    private static String pide(Intent i) {
        if (i == null) return null;
        if (i.getData() != null && "planner-atajo".equals(i.getData().getScheme())) return i.getData().getSchemeSpecificPart();
        return i.getStringExtra("abrir");
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (web == null) return;
        boolean vuelve = i.getData() != null && "dev.pages.midailyplanner".equals(i.getData().getScheme());
        if (vuelve || (pagina == null && pide(i) != null)) web.loadUrl(direccion(i));
        else if (pide(i) != null) decirle("abrir", 0, pide(i));
    }

    @android.annotation.SuppressLint("SetJavaScriptEnabled")
    private void armar() {
        raiz.removeAllViews();
        pagina = null;
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100); // el tamaño de letra se elige en el planner
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        WebViewCompat.addWebMessageListener(web, "PlannerAndroid", Collections.singleton(BuildConfig.SITIO), (v, m, origen, principal, responde) -> {
            if (!principal || m.getData() == null) return;
            pagina = responde;
            try { atender(new JSONObject(m.getData())); } catch (JSONException e) { /* no es de la página */ }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (r.getUrl().toString().startsWith(BuildConfig.SITIO + "/")) return false;
                if (r.isForMainFrame()) afuera(r.getUrl());
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) cartel("No se pudo abrir el planner", "La primera vez hace falta internet. Después se abre también sin conexión.", "Probar de nuevo", MainActivity.this::recreate);
            }
            // Con poca memoria, Android puede cerrar la página: se abre de nuevo en vez de cerrarse la app
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                raiz.removeAllViews();
                v.destroy();
                web = null;
                recreate();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest p) {
                boolean micro = p.getOrigin().toString().replaceAll("/$", "").equals(BuildConfig.SITIO) && p.getResources().length == 1 && PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(p.getResources()[0]);
                if (!micro) p.deny();
                else if (tiene(Manifest.permission.RECORD_AUDIO)) p.grant(p.getResources());
                else { quiereMicro = p; requestPermissions(new String[]{ Manifest.permission.RECORD_AUDIO }, MICRO); }
            }
            @Override public void onGeolocationPermissionsShowPrompt(String origen, GeolocationPermissions.Callback c) {
                if (!origen.replaceAll("/$", "").equals(BuildConfig.SITIO)) c.invoke(origen, false, false);
                else if (tiene(Manifest.permission.ACCESS_COARSE_LOCATION)) c.invoke(origen, true, false);
                else { quiereLugar = c; requestPermissions(new String[]{ Manifest.permission.ACCESS_COARSE_LOCATION }, LUGAR); }
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> c, FileChooserParams p) {
                if (quiereArchivo != null) quiereArchivo.onReceiveValue(null);
                quiereArchivo = c;
                try { startActivityForResult(p.createIntent(), ARCHIVO); } catch (ActivityNotFoundException e) { quiereArchivo = null; return false; }
                return true;
            }
        });
        raiz.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    // ---- El puente ----

    private void decirle(String que, long id, Object valor) {
        if (pagina == null) return;
        try { pagina.postMessage(new JSONObject().put("que", que).put("id", id).put("valor", valor).toString()); } catch (JSONException | IllegalStateException e) { /* la página ya no está */ }
    }
    private void estado(long id) {
        boolean avisa = Avisos.canales(this).areNotificationsEnabled();
        try {
            decirle("respuesta", id, new JSONObject().put("version", BuildConfig.VERSION_CODE).put("llave", SincronizarJob.conLlave(this)).put("avisos", Avisos.estado(this)).put("widget", WidgetReceiver.hay(this))
                .put("alarma", !avisa || !Alarmas.exactas(this) ? "sin-permiso" : Build.VERSION.SDK_INT >= 34 && !getSystemService(NotificationManager.class).canUseFullScreenIntent() ? "sin-pantalla" : "lista"));
        } catch (JSONException e) { /* no pasa */ }
    }

    private void atender(JSONObject m) throws JSONException {
        long id = m.optLong("id");
        switch (m.getString("que")) {
            case "estado": estado(id); break;
            case "paquete":
                JSONObject p = m.getJSONObject("paquete");
                Datos.guardarPaquete(this, p.toString());
                // Sin este permiso la alarma no se puede mostrar. Se pide una sola vez
                if (Datos.lista(p, "alarmas").length() > 0 && !Datos.de(this).getBoolean("pedido", false)) permisoDeAvisar(0, false);
                break;
            case "llave":
                Datos.de(this).edit().putString("llave", m.getString("k")).putString("url", m.getString("url")).commit();
                SincronizarJob.cadaTanto(this);
                break;
            case "sin-llave": Datos.de(this).edit().remove("llave").commit(); break;
            case "salir": Datos.borrar(this); break;
            case "google":
                Uri u = Uri.parse(m.getString("url"));
                if (!u.toString().startsWith(BuildConfig.NUBE + "/auth/v1/authorize?")) break;
                Bundle sesion = new Bundle();
                sesion.putBinder("android.support.customtabs.extra.SESSION", null); // se abre como pestaña dentro de la app
                abrir(new Intent(Intent.ACTION_VIEW, u).putExtras(sesion));
                break;
            case "avisos-si": permisoDeAvisar(id, true); break;
            case "avisos-no": Datos.de(this).edit().putBoolean("avisos", false).commit(); Avisos.programar(this); estado(id); break;
            case "avisos-probar": Avisos.notificar(this, "prueba", "Los avisos funcionan", "Así te voy a avisar antes de cada actividad."); break;
            case "alarma-probar": startForegroundService(new Intent(this, AlarmaService.class)); startActivity(new Intent(this, AlarmaActivity.class)); break;
            case "permisos": permisos(); break;
            case "widget": decirle("respuesta", id, WidgetReceiver.ofrecer(this)); break;
            case "compartir": abrir(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, m.getString("texto")), null)); break;
            case "guardar":
                try { Files.write(aGuardar(), m.getString("texto").getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { break; }
                try { startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, m.getString("nombre")), GUARDAR); } catch (ActivityNotFoundException e) { /* sin gestor de archivos */ }
                break;
            case "decir": decir(id, m.getString("texto")); break;
            case "oir":
                esperaOir = id;
                if (!SpeechRecognizer.isRecognitionAvailable(this)) oido("error", "motivo", "sin-dictado");
                else if (tiene(Manifest.permission.RECORD_AUDIO)) oir(0);
                else requestPermissions(new String[]{ Manifest.permission.RECORD_AUDIO }, OIR);
                break;
            case "oir-basta": if (oreja != null) oreja.stopListening(); break;
            case "oir-nada": esperaOir = 0; soltarOreja(); break;
            case "callar": if (voz != null) voz.stop(); break;
            case "fondo": fondo(m.getString("color"), m.optBoolean("claro")); break;
            case "salir-de-la-pantalla": moveTaskToBack(true); break;
            default: break;
        }
    }

    private void fondo(String color, boolean claro) {
        int c;
        try { c = Color.parseColor(color); } catch (IllegalArgumentException e) { return; }
        raiz.setBackgroundColor(c);
        getWindow().setStatusBarColor(c);
        getWindow().setNavigationBarColor(c);
        if (Build.VERSION.SDK_INT >= 30) {
            int iconos = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            WindowInsetsController w = getWindow().getInsetsController();
            if (w != null) w.setSystemBarsAppearance(claro ? iconos : 0, iconos);
        } else getWindow().getDecorView().setSystemUiVisibility(claro ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
    }

    private void decir(long id, String texto) {
        if (voz != null) { hablar(id, texto); return; }
        TextToSpeech[] nueva = new TextToSpeech[1];
        nueva[0] = new TextToSpeech(this, ok -> runOnUiThread(() -> {
            if (ok != TextToSpeech.SUCCESS || isDestroyed()) { decirle("respuesta", id, false); return; }
            voz = nueva[0];
            for (String pais : new String[]{ "UY", "AR", "US", "MX", "ES" }) if (voz.setLanguage(new Locale("es", pais)) >= TextToSpeech.LANG_COUNTRY_AVAILABLE) break;
            voz.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                private void fin(String n) { runOnUiThread(() -> decirle("respuesta", Long.parseLong(n), true)); }
                @Override public void onStart(String n) {}
                @Override public void onDone(String n) { fin(n); }
                @Override public void onError(String n) { fin(n); }
                @Override public void onStop(String n, boolean cortada) { fin(n); }
            });
            hablar(id, texto);
        }));
    }
    private void hablar(long id, String texto) {
        String t = texto.length() > 3900 ? texto.substring(0, 3900) : texto;
        if (voz.speak(t, TextToSpeech.QUEUE_FLUSH, null, String.valueOf(id)) != TextToSpeech.SUCCESS) decirle("respuesta", id, false);
    }

    // ---- El dictado de Android, para las cuentas sin Groq ----

    /** No todos los teléfonos tienen el español de acá: se prueba con el siguiente. */
    private static final String[] IDIOMAS = { "es-UY", "es-US", "es-ES" };

    private void oido(String paso, String dato, Object valor) {
        if (esperaOir == 0) return;
        try { decirle("oido", esperaOir, new JSONObject().put("paso", paso).putOpt(dato, valor)); } catch (JSONException e) { /* no pasa */ }
        if (paso.equals("fin") || paso.equals("error")) { esperaOir = 0; soltarOreja(); }
    }
    private void soltarOreja() {
        if (oreja != null) oreja.destroy();
        oreja = null;
    }
    private static String primero(Bundle b) {
        ArrayList<String> l = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return l == null || l.isEmpty() ? "" : l.get(0);
    }
    private void oir(int idioma) {
        soltarOreja();
        SpeechRecognizer esta = oreja = SpeechRecognizer.createSpeechRecognizer(this);
        esta.setRecognitionListener(new RecognitionListener() {
            private boolean mia() { return oreja == esta; }
            @Override public void onReadyForSpeech(Bundle b) { if (mia()) oido("listo", null, null); }
            @Override public void onPartialResults(Bundle b) { if (mia() && !primero(b).isEmpty()) oido("parcial", "texto", primero(b)); }
            @Override public void onEndOfSpeech() { if (mia()) oido("pensando", null, null); }
            @Override public void onResults(Bundle b) {
                if (!mia()) return;
                float[] c = b.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES);
                JSONObject o = new JSONObject();
                // Cero o menos es que no lo dice
                try { o.put("paso", "fin").put("texto", primero(b)).put("confianza", c == null || c.length == 0 || !(c[0] > 0) ? 1 : c[0]); } catch (JSONException e) { /* no pasa */ }
                decirle("oido", esperaOir, o);
                esperaOir = 0;
                soltarOreja();
            }
            @Override public void onError(int e) {
                if (!mia()) return;
                boolean noHay = e == 12 || e == 13; // ese idioma no está, o falta bajarlo
                if (noHay && idioma + 1 < IDIOMAS.length) { oir(idioma + 1); return; }
                if (e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) oido("fin", "texto", "");
                else oido("error", "motivo", noHay ? "sin-dictado"
                    : e == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS ? "not-allowed"
                    : e == SpeechRecognizer.ERROR_AUDIO ? "audio-capture"
                    : e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "network" : "dictado-" + e);
            }
            @Override public void onBeginningOfSpeech() {}
            @Override public void onRmsChanged(float f) {}
            @Override public void onBufferReceived(byte[] b) {}
            @Override public void onEvent(int t, Bundle b) {}
        });
        esta.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, IDIOMAS[idioma])
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getPackageName()));
    }

    // ---- Permisos y archivos ----

    private boolean tiene(String permiso) { return checkSelfPermission(permiso) == PackageManager.PERMISSION_GRANTED; }

    private void permisoDeAvisar(long id, boolean encender) {
        boolean ya = Avisos.canales(this).areNotificationsEnabled();
        if (!ya && Build.VERSION.SDK_INT >= 33 && !tiene(Manifest.permission.POST_NOTIFICATIONS)) {
            Datos.de(this).edit().putBoolean("pedido", true).commit();
            esperaAviso = id;
            encenderAvisos = encender;
            requestPermissions(new String[]{ Manifest.permission.POST_NOTIFICATIONS }, AVISAR);
            return;
        }
        if (encender) encender(id, ya);
    }
    private void encender(long id, boolean si) {
        Datos.de(this).edit().putBoolean("avisos", si).putBoolean("pedido", true).putLong("avisado", System.currentTimeMillis()).commit();
        Avisos.programar(this);
        estado(id);
    }
    /** La pantalla de ajustes de lo que falte para la alarma. */
    private void permisos() {
        Uri yo = Uri.parse("package:" + getPackageName());
        if (Avisos.canales(this).areNotificationsEnabled()) {
            if (!Alarmas.exactas(this)) { abrir(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, yo)); return; }
            if (Build.VERSION.SDK_INT >= 34) { abrir(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, yo)); return; }
        }
        abrir(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
    }

    @Override public void onRequestPermissionsResult(int que, String[] permisos, int[] r) {
        boolean si = r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED;
        if (que == MICRO && quiereMicro != null) { if (si) quiereMicro.grant(quiereMicro.getResources()); else quiereMicro.deny(); quiereMicro = null; }
        else if (que == OIR && esperaOir != 0) { if (si) oir(0); else oido("error", "motivo", "not-allowed"); }
        else if (que == LUGAR && quiereLugar != null) { quiereLugar.invoke(BuildConfig.SITIO, si, false); quiereLugar = null; }
        else if (que == AVISAR && encenderAvisos) { encenderAvisos = false; encender(esperaAviso, si); }
    }

    private java.nio.file.Path aGuardar() { return new java.io.File(getCacheDir(), "copia.json").toPath(); }

    @Override protected void onActivityResult(int que, int r, Intent d) {
        if (que == ARCHIVO && quiereArchivo != null) { quiereArchivo.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(r, d)); quiereArchivo = null; }
        if (que == GUARDAR) try {
            if (r == RESULT_OK && d != null && d.getData() != null) try (OutputStream o = getContentResolver().openOutputStream(d.getData())) { if (o != null) Files.copy(aGuardar(), o); }
            Files.deleteIfExists(aGuardar());
        } catch (IOException e) { cartelito("No se pudo guardar la copia"); }
    }

    private void cartelito(String t) { android.widget.Toast.makeText(this, t, android.widget.Toast.LENGTH_LONG).show(); }
    private void abrir(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException e) { cartelito("Este teléfono no tiene con qué abrirlo"); } }
    private void afuera(Uri u) {
        String e = u.getScheme() == null ? "" : u.getScheme();
        if (e.equals("https") || e.equals("http") || e.equals("mailto") || e.equals("tel")) abrir(new Intent(Intent.ACTION_VIEW, u));
    }

    // ---- La pantalla ----

    @Override protected void onResume() {
        super.onResume();
        if (AlarmaService.sonando) startActivity(new Intent(this, AlarmaActivity.class)); // si no se abrió sola, que se pueda apagar
    }
    /** Con la app tapada no se sigue escuchando. */
    @Override protected void onStop() {
        if (oreja != null) oido("fin", "texto", "");
        super.onStop();
    }
    @Override public void onBackPressed() {
        if (web == null || pagina == null) super.onBackPressed();
        else decirle("atras", 0, "");
    }
    @Override protected void onDestroy() {
        if (voz != null) voz.shutdown();
        soltarOreja();
        if (web != null) { raiz.removeAllViews(); web.destroy(); }
        super.onDestroy();
    }
}
