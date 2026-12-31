package dev.pages.midailyplanner;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import org.json.JSONArray;
import org.json.JSONObject;

/** Los avisos antes de cada actividad. Vienen escritos en el paquete; acá se muestran a su hora. */
final class Avisos {
    static final String TOCA = "aviso";
    private static final long TARDE = 30 * 60_000L; // más tarde que esto ya no sirve
    private Avisos() {}

    static NotificationManager canales(Context c) {
        NotificationManager n = c.getSystemService(NotificationManager.class);
        n.createNotificationChannel(new NotificationChannel("avisos", "Avisos de tus actividades", NotificationManager.IMPORTANCE_HIGH));
        NotificationChannel alarma = new NotificationChannel("alarma", "Alarma para despertarte", NotificationManager.IMPORTANCE_HIGH);
        alarma.setSound(null, null); // la hace sonar AlarmaService, con el volumen de las alarmas
        alarma.setBypassDnd(true);
        alarma.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        n.createNotificationChannel(alarma);
        return n;
    }

    static String estado(Context c) {
        if (!canales(c).areNotificationsEnabled()) return Datos.de(c).getBoolean("pedido", false) ? "bloqueados" : "apagados";
        return Datos.de(c).getBoolean("avisos", false) ? "activos" : "apagados";
    }

    static void mostrar(Context c) {
        long ahora = System.currentTimeMillis(), hasta = Datos.de(c).getLong("avisado", ahora);
        Datos.de(c).edit().putLong("avisado", ahora).apply();
        if (!Datos.de(c).getBoolean("avisos", false)) return;
        JSONArray l = Datos.lista(Datos.paquete(c), "avisos");
        for (int i = 0; i < l.length(); i++) {
            JSONObject a = l.optJSONObject(i);
            long m = a == null ? 0 : Datos.momento(a.optString("cuando"));
            if (m <= hasta || m > ahora || m < ahora - TARDE || marcada(c, a.optString("id"))) continue;
            notificar(c, a.optString("id"), a.optString("titulo"), a.optString("texto"));
        }
    }
    private static boolean marcada(Context c, String id) {
        for (JSONObject h : Datos.hechas(c)) if ((h.optString("id") + "|" + h.optString("fecha")).equals(id)) return true;
        return false;
    }

    static void notificar(Context c, String id, String titulo, String texto) {
        PendingIntent abrir = PendingIntent.getActivity(c, 3, new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        canales(c).notify(id, 1, new Notification.Builder(c, "avisos").setSmallIcon(R.drawable.campana).setColor(c.getColor(R.color.marca))
            .setContentTitle(titulo).setContentText(texto).setStyle(new Notification.BigTextStyle().bigText(texto))
            .setContentIntent(abrir).setAutoCancel(true).setCategory(Notification.CATEGORY_REMINDER).build());
    }

    static void programar(Context c) {
        AlarmManager reloj = c.getSystemService(AlarmManager.class);
        PendingIntent toca = PendingIntent.getBroadcast(c, 4, new Intent(c, RelojReceiver.class).setAction(TOCA), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long ahora = System.currentTimeMillis(), proximo = 0;
        if (Datos.de(c).getBoolean("avisos", false)) {
            JSONArray l = Datos.lista(Datos.paquete(c), "avisos");
            for (int i = 0; i < l.length(); i++) {
                JSONObject a = l.optJSONObject(i);
                long m = a == null ? 0 : Datos.momento(a.optString("cuando"));
                if (m > ahora && (proximo == 0 || m < proximo)) proximo = m;
            }
        }
        if (proximo == 0) reloj.cancel(toca);
        else if (Alarmas.exactas(c)) reloj.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, proximo, toca);
        else reloj.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, proximo, toca);
    }
}
