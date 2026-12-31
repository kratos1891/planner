package dev.pages.midailyplanner;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Con el planner cerrado, sube lo marcado en el widget y trae lo que cambió en otro dispositivo. */
public class SincronizarJob extends JobService {
    private static final int SEGUIDO = 1, YA = 2;

    static boolean conLlave(Context c) { return Datos.de(c).contains("llave"); }
    private static JobInfo.Builder tarea(Context c, int id) { return new JobInfo.Builder(id, new ComponentName(c, SincronizarJob.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY); }
    static void cadaTanto(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (conLlave(c) && j.getPendingJob(SEGUIDO) == null) j.schedule(tarea(c, SEGUIDO).setPeriodic(30 * 60_000L).setPersisted(true).build());
    }
    static void ya(Context c) { if (conLlave(c)) c.getSystemService(JobScheduler.class).schedule(tarea(c, YA).setBackoffCriteria(30_000, JobInfo.BACKOFF_POLICY_EXPONENTIAL).setPersisted(true).build()); }
    static void parar(Context c) { c.getSystemService(JobScheduler.class).cancel(SEGUIDO); c.getSystemService(JobScheduler.class).cancel(YA); }

    @Override public boolean onStartJob(JobParameters p) {
        new Thread(() -> jobFinished(p, !sincronizar(this) && p.getJobId() == YA)).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return true; }

    /** Uno a la vez. Devuelve false si conviene volver a probar. */
    static synchronized boolean sincronizar(Context c) {
        String k = Datos.de(c).getString("llave", null), dir = Datos.de(c).getString("url", "");
        if (k == null || !dir.startsWith(BuildConfig.NUBE + "/")) return true;
        List<JSONObject> hechas = Datos.hechas(c);
        if (hechas.size() > 50) hechas = hechas.subList(0, 50); // lo que acepta la función por vez
        HttpURLConnection r = null;
        try {
            byte[] cuerpo = new JSONObject().put("k", k).put("zona", TimeZone.getDefault().getID()).put("hechas", new JSONArray(hechas)).toString().getBytes(StandardCharsets.UTF_8);
            r = (HttpURLConnection) new URL(dir).openConnection();
            r.setConnectTimeout(15_000);
            r.setReadTimeout(30_000);
            r.setInstanceFollowRedirects(false);
            r.setDoOutput(true);
            r.setRequestProperty("Content-Type", "application/json");
            r.getOutputStream().write(cuerpo);
            int estado = r.getResponseCode();
            if (!k.equals(Datos.de(c).getString("llave", null))) return true; // mientras tanto salió de la cuenta
            if (estado == 401) { // la desconectaron desde otro lado, quizás porque perdió el teléfono: las tareas dejan de verse. Las alarmas quedan
                Datos.de(c).edit().remove("llave").remove("paquete").remove("hechas").commit();
                parar(c);
                Avisos.programar(c);
                WidgetReceiver.redibujar(c);
                return true;
            }
            if (estado != 200) return false;
            String texto = leer(r.getInputStream());
            if (!Datos.guardarPaquete(c, texto)) return false;
            Datos.sacarHechas(c, hechas);
            return Datos.hechas(c).isEmpty();
        } catch (IOException | JSONException e) { return false; }
        finally { if (r != null) r.disconnect(); }
    }
    private static String leer(InputStream i) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] t = new byte[8192];
        for (int n; (n = i.read(t)) > 0; ) { b.write(t, 0, n); if (b.size() > 2_000_000) throw new IOException("demasiado"); }
        return b.toString("UTF-8");
    }
}
