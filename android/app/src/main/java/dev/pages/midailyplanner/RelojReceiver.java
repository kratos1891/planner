package dev.pages.midailyplanner;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Lo llama el reloj de Android a la hora de una alarma o de un aviso. */
public class RelojReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (Alarmas.SUENA.equals(i.getAction())) {
            c.startForegroundService(new Intent(c, AlarmaService.class));
            Alarmas.otraVez(c, 0); // deja puesta la que sigue
        } else if (Avisos.TOCA.equals(i.getAction()) && Datos.desbloqueado(c)) {
            Avisos.mostrar(c);
            Avisos.programar(c);
        }
    }
}
