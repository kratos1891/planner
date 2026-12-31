package dev.pages.midailyplanner;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.json.JSONObject;

/** El widget: cuánto falta hoy, la lista que se desliza, y botones para anotar y hablarle. */
public class WidgetReceiver extends AppWidgetProvider {
    private static ComponentName yo(Context c) { return new ComponentName(c, WidgetReceiver.class); }
    static boolean hay(Context c) { return AppWidgetManager.getInstance(c).getAppWidgetIds(yo(c)).length > 0; }
    static boolean ofrecer(Context c) { AppWidgetManager w = AppWidgetManager.getInstance(c); return w.isRequestPinAppWidgetSupported() && w.requestPinAppWidget(yo(c), null, null); }

    @SuppressWarnings("deprecation")
    static void redibujar(Context c) {
        AppWidgetManager w = AppWidgetManager.getInstance(c);
        int[] ids = w.getAppWidgetIds(yo(c));
        if (ids.length == 0) return;
        w.updateAppWidget(ids, dibujo(c));
        w.notifyAppWidgetViewDataChanged(ids, R.id.lista);
    }

    @Override public void onUpdate(Context c, AppWidgetManager w, int[] ids) {
        redibujar(c);
        SincronizarJob.cadaTanto(c);
        SincronizarJob.ya(c);
    }

    private static PendingIntent abrir(Context c, String que, int n) {
        Intent i = new Intent(c, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (que != null) i.putExtra("abrir", que);
        return PendingIntent.getActivity(c, n, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @SuppressWarnings("deprecation")
    private static RemoteViews dibujo(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        JSONObject p = Datos.paquete(c);
        LocalDate hoy = LocalDate.now();
        String dia = p.optString("dia"), titulo = hoy.format(DateTimeFormatter.ofPattern("EEEE d", new Locale("es")));
        v.setTextViewText(R.id.titulo, titulo.substring(0, 1).toUpperCase(Locale.ROOT) + titulo.substring(1));
        int faltan = p.optInt("faltan"), total = p.optInt("total");
        for (JSONObject h : Datos.hechas(c)) { if (h.optString("fecha").equals(hoy.toString())) faltan--; total--; }
        v.setTextViewText(R.id.detalle, dia.isEmpty() ? "Abrí el planner para empezar" : !dia.equals(hoy.toString()) ? "Sin actualizar desde el " + dia.substring(8) + "/" + dia.substring(5, 7)
            : faltan <= 0 ? "Hoy no te falta nada" : faltan == 1 ? "Te falta 1 hoy" : "Te faltan " + faltan + " hoy");
        v.setTextViewText(R.id.vacio, c.getString(R.string.nada));
        v.setViewVisibility(R.id.vacio, total <= 0 ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.lista, total <= 0 ? View.GONE : View.VISIBLE);
        v.setRemoteAdapter(R.id.lista, new Intent(c, ListaService.class));
        // Cada renglón completa este pedido con lo suyo, por eso tiene que poder cambiarse. Solo llega a esta app
        Intent toque = new Intent(c, ToqueActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK).setData(Uri.parse("planner-toque:lista"));
        v.setPendingIntentTemplate(R.id.lista, PendingIntent.getActivity(c, 10, toque, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)));
        v.setOnClickPendingIntent(R.id.cabeza, abrir(c, null, 11));
        v.setOnClickPendingIntent(R.id.vacio, abrir(c, null, 11));
        v.setOnClickPendingIntent(R.id.anotar, abrir(c, "anotar", 12));
        v.setOnClickPendingIntent(R.id.hablar, abrir(c, "hablar", 13));
        return v;
    }
}
