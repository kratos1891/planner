package dev.pages.midailyplanner;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** Un toque en la lista del widget. No se ve: marca la tarea, o abre el planner. */
public class ToqueActivity extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        String id = getIntent().getStringExtra("id"), fecha = getIntent().getStringExtra("fecha");
        // Sin clave no hay cómo subirlo: se marca en el planner
        if (id != null && fecha != null && SincronizarJob.conLlave(this)) {
            Datos.sumarHecha(this, id, fecha);
            WidgetReceiver.redibujar(this);
            SincronizarJob.ya(this);
        } else startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
