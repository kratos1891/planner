package dev.pages.midailyplanner;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONException;

/** Deja puesta la próxima alarma en el reloj de Android, que la hace sonar aunque el teléfono duerma. */
final class Alarmas {
    static final String SUENA = "suena";
    private Alarmas() {}

    static boolean exactas(Context c) { return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms(); }

    static long proxima(Context c) {
        long ahora = System.currentTimeMillis(), proxima = Datos.alarmas(c).getLong("otraVez", 0);
        if (proxima <= ahora) proxima = 0;
        try {
            JSONArray l = new JSONArray(Datos.alarmas(c).getString("lista", "[]"));
            for (int i = 0; i < l.length(); i++) {
                long m = Datos.momento(l.optString(i));
                if (m > ahora && (proxima == 0 || m < proxima)) proxima = m;
            }
        } catch (JSONException e) { /* sin lista */ }
        return proxima;
    }

    static void programar(Context c) {
        AlarmManager reloj = c.getSystemService(AlarmManager.class);
        PendingIntent suena = PendingIntent.getBroadcast(c, 1, new Intent(c, RelojReceiver.class).setAction(SUENA), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long m = proxima(c);
        if (m == 0) { reloj.cancel(suena); return; }
        if (exactas(c)) {
            PendingIntent ver = PendingIntent.getActivity(c, 2, new Intent(c, MainActivity.class).putExtra("abrir", "sueño"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            reloj.setAlarmClock(new AlarmManager.AlarmClockInfo(m, ver), suena);
        } else reloj.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, m, suena); // puede atrasarse; la página avisa que falta el permiso
    }

    static void otraVez(Context c, int minutos) {
        Datos.alarmas(c).edit().putLong("otraVez", minutos == 0 ? 0 : System.currentTimeMillis() + minutos * 60_000L).commit();
        programar(c);
    }
}
