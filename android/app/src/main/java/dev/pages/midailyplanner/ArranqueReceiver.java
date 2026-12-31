package dev.pages.midailyplanner;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Android olvida las alarmas al reiniciarse, y hay que rehacerlas si cambia la hora. Solo vuelve a programar lo guardado. */
public class ArranqueReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        Alarmas.programar(c);
        if (!Datos.desbloqueado(c)) return;
        Avisos.programar(c);
        SincronizarJob.cadaTanto(c);
        WidgetReceiver.redibujar(c);
    }
}
