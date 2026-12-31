package dev.pages.midailyplanner;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Los renglones del widget. */
public class ListaService extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return new Renglones(getApplicationContext()); }

    private static final class Renglones implements RemoteViewsFactory {
        private final Context c;
        private List<Object> filas = new ArrayList<>(); // un texto es el título de un día
        Renglones(Context c) { this.c = c; }

        @Override public void onDataSetChanged() {
            List<Object> l = new ArrayList<>();
            List<JSONObject> hechas = Datos.hechas(c);
            JSONArray grupos = Datos.lista(Datos.paquete(c), "grupos");
            for (int g = 0; g < grupos.length(); g++) {
                JSONObject grupo = grupos.optJSONObject(g);
                if (grupo == null) continue;
                JSONArray tareas = Datos.lista(grupo, "lista");
                List<JSONObject> quedan = new ArrayList<>();
                for (int n = 0; n < tareas.length(); n++) {
                    JSONObject t = tareas.optJSONObject(n);
                    if (t != null && hechas.stream().noneMatch(h -> Datos.es(h, t.optString("id"), t.optString("fecha")))) quedan.add(t);
                }
                if (!quedan.isEmpty()) { l.add(grupo.optString("titulo")); l.addAll(quedan); }
            }
            filas = l;
        }

        @Override public RemoteViews getViewAt(int n) {
            if (n >= filas.size()) return null;
            Object f = filas.get(n);
            if (f instanceof String) {
                RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.dia);
                v.setTextViewText(R.id.dia, (String) f);
                return v;
            }
            JSONObject t = (JSONObject) f;
            boolean ajeno = t.optBoolean("ajeno");
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.tarea);
            v.setTextViewText(R.id.nombre, t.optString("titulo"));
            v.setTextViewText(R.id.hora, t.optString("hora"));
            v.setViewVisibility(R.id.hora, t.optString("hora").isEmpty() ? View.GONE : View.VISIBLE);
            v.setImageViewResource(R.id.circulo, ajeno ? R.drawable.rombo : R.drawable.circulo);
            v.setInt(R.id.circulo, "setColorFilter", color(t.optString("color")));
            v.setOnClickFillInIntent(R.id.fila, new Intent());
            v.setOnClickFillInIntent(R.id.circulo, ajeno ? new Intent() : new Intent().putExtra("id", t.optString("id")).putExtra("fecha", t.optString("fecha")));
            return v;
        }
        private int color(String s) { try { return Color.parseColor(s); } catch (IllegalArgumentException | StringIndexOutOfBoundsException e) { return c.getColor(R.color.suave); } }

        @Override public void onCreate() {}
        @Override public void onDestroy() {}
        @Override public int getCount() { return filas.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public long getItemId(int n) { return n; }
        @Override public boolean hasStableIds() { return false; }
    }
}
