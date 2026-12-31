package dev.pages.midailyplanner;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Base64;
import java.nio.charset.StandardCharsets;

/** Para las pruebas en el Android virtual (android/probar.sh). No está en la APK que se instala. */
public class PruebaReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String p = i.getStringExtra("paquete");
        if (p != null) Datos.guardarPaquete(c, new String(Base64.decode(p, Base64.DEFAULT), StandardCharsets.UTF_8));
        if (i.hasExtra("avisos")) { Datos.de(c).edit().putBoolean("avisos", true).apply(); Avisos.programar(c); }
        if (i.hasExtra("widget")) WidgetReceiver.ofrecer(c);
    }
}
