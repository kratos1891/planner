package dev.pages.midailyplanner;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.UserManager;
import java.time.DateTimeException;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Lo que el teléfono recuerda con el planner cerrado: el paquete (src/paquete.ts), la clave y lo que falta subir. */
final class Datos {
    private Datos() {}

    static SharedPreferences de(Context c) { return c.getSharedPreferences("planner", Context.MODE_PRIVATE); }
    /** Las alarmas van aparte, en un lugar que se puede leer antes de desbloquear: si el teléfono se reinicia de noche, suenan igual. */
    static SharedPreferences alarmas(Context c) { return c.createDeviceProtectedStorageContext().getSharedPreferences("alarmas", Context.MODE_PRIVATE); }
    static boolean desbloqueado(Context c) { return c.getSystemService(UserManager.class).isUserUnlocked(); }

    static JSONObject paquete(Context c) {
        try { return new JSONObject(de(c).getString("paquete", "{}")); } catch (JSONException e) { return new JSONObject(); }
    }
    static JSONArray lista(JSONObject o, String que) { JSONArray l = o.optJSONArray(que); return l == null ? new JSONArray() : l; }

    /** Uno mal armado no pisa al anterior: ante la duda, la alarma vieja queda. */
    static synchronized boolean guardarPaquete(Context c, String texto) {
        JSONArray suenan;
        try {
            JSONObject p = new JSONObject(texto);
            suenan = p.getJSONArray("alarmas");
            p.getJSONArray("grupos");
            p.getJSONArray("avisos");
        } catch (JSONException e) { return false; }
        Avisos.mostrar(c); // lo que justo tocaba ahora ya no viene en el nuevo
        boolean distinto = !texto.equals(de(c).getString("paquete", ""));
        de(c).edit().putString("paquete", texto).apply();
        alarmas(c).edit().putString("lista", suenan.toString()).apply();
        Alarmas.programar(c);
        Avisos.programar(c);
        if (distinto) WidgetReceiver.redibujar(c);
        return true;
    }

    /** Milisegundos de "2026-12-31T07:00" en el reloj de este teléfono, o cero. */
    static long momento(String s) {
        try { return LocalDateTime.parse(s).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli(); } catch (DateTimeException e) { return 0; }
    }

    // ---- Lo marcado en el widget que todavía no se subió ----

    static List<JSONObject> hechas(Context c) {
        List<JSONObject> l = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(de(c).getString("hechas", "[]"));
            for (int i = 0; i < a.length(); i++) l.add(a.getJSONObject(i));
        } catch (JSONException e) { /* nada */ }
        return l;
    }
    static boolean es(JSONObject a, String id, String fecha) { return a.optString("id").equals(id) && a.optString("fecha").equals(fecha); }
    static synchronized void sumarHecha(Context c, String id, String fecha) {
        List<JSONObject> l = hechas(c);
        for (JSONObject h : l) if (es(h, id, fecha)) return;
        try { l.add(new JSONObject().put("id", id).put("fecha", fecha)); } catch (JSONException e) { return; }
        de(c).edit().putString("hechas", new JSONArray(l).toString()).commit();
    }
    static synchronized void sacarHechas(Context c, List<JSONObject> subidas) {
        List<JSONObject> l = hechas(c);
        l.removeIf(h -> { for (JSONObject s : subidas) if (es(h, s.optString("id"), s.optString("fecha"))) return true; return false; });
        de(c).edit().putString("hechas", new JSONArray(l).toString()).commit();
    }

    /** Salió de la cuenta: no queda nada de ella en el teléfono. */
    static void borrar(Context c) {
        de(c).edit().clear().commit();
        alarmas(c).edit().clear().commit();
        Alarmas.programar(c);
        Avisos.programar(c);
        SincronizarJob.parar(c);
        WidgetReceiver.redibujar(c);
    }
}
