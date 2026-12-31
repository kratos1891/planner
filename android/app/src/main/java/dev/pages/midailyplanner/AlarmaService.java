package dev.pages.midailyplanner;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;

/** Hace sonar la alarma, con el volumen de las alarmas aunque el teléfono esté en silencio, hasta que la apagan. */
public class AlarmaService extends Service {
    static final String APAGAR = "apagar", POSPONER = "posponer";
    static final int MINUTOS = 10;
    private static final long RENDIRSE = 15 * 60_000L;
    static boolean sonando;
    static Runnable alTerminar; // cierra la pantalla de la alarma

    private final Handler reloj = new Handler(Looper.getMainLooper());
    private MediaPlayer musica;
    private ToneGenerator tono;
    private PowerManager.WakeLock despierto;
    private float volumen = 0.15f;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent i, int f, int id) {
        String que = i == null ? null : i.getAction();
        if (APAGAR.equals(que) || POSPONER.equals(que)) {
            if (POSPONER.equals(que)) Alarmas.otraVez(this, MINUTOS);
            stopSelf();
            return START_NOT_STICKY;
        }
        mostrar();
        if (!sonando) { sonando = true; sonar(); }
        return START_NOT_STICKY;
    }

    private PendingIntent boton(String que, int n) { return PendingIntent.getService(this, n, new Intent(this, AlarmaService.class).setAction(que), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    private void mostrar() {
        Avisos.canales(this);
        PendingIntent pantalla = PendingIntent.getActivity(this, 5, new Intent(this, AlarmaActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, "alarma").setSmallIcon(R.drawable.campana).setColor(getColor(R.color.marca))
            .setContentTitle("Hora de levantarte").setContentText("Son las " + LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm")))
            .setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(true)
            .setContentIntent(pantalla).setFullScreenIntent(pantalla, true)
            .addAction(new Notification.Action.Builder(null, "Apagar", boton(APAGAR, 6)).build())
            .addAction(new Notification.Action.Builder(null, MINUTOS + " minutos más", boton(POSPONER, 7)).build()).build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(2, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(2, n);
    }

    private void sonar() {
        despierto = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "planner:alarma");
        despierto.acquire(RENDIRSE + 60_000);
        AudioManager audio = getSystemService(AudioManager.class);
        // En cero no despierta a nadie. Si está en cualquier otro nivel, se respeta
        if (audio.getStreamVolume(AudioManager.STREAM_ALARM) == 0) try { audio.setStreamVolume(AudioManager.STREAM_ALARM, audio.getStreamMaxVolume(AudioManager.STREAM_ALARM) / 2, 0); } catch (SecurityException e) { /* no molestar */ }
        if (!tocar(RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM)) && !tocar(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)) && !tocar(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))) pitar();
        getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(new long[]{ 0, 600, 500 }, 0), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build());
        reloj.postDelayed(this::rendirse, RENDIRSE);
    }

    private boolean tocar(Uri u) {
        if (u == null) return false;
        MediaPlayer m = new MediaPlayer();
        try {
            m.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            m.setDataSource(this, u);
            m.setLooping(true);
            m.setOnErrorListener((x, a, b) -> { if (tono == null) pitar(); return true; });
            m.prepare();
            m.setVolume(volumen, volumen);
            m.start();
        } catch (Exception e) { m.release(); return false; } // el sonido elegido se borró, o el teléfono sigue bloqueado
        musica = m;
        reloj.postDelayed(this::subir, 1500);
        return true;
    }
    /** Empieza bajo y llega al volumen elegido en medio minuto. */
    private void subir() {
        if (musica == null || volumen >= 1) return;
        volumen = Math.min(1, volumen + 0.05f);
        musica.setVolume(volumen, volumen);
        reloj.postDelayed(this::subir, 1500);
    }
    private void pitar() {
        if (tono == null) try { tono = new ToneGenerator(AudioManager.STREAM_ALARM, 100); } catch (RuntimeException e) { return; }
        tono.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 900);
        reloj.postDelayed(this::pitar, 1600);
    }
    private void rendirse() {
        Avisos.notificar(this, "alarma-perdida", "La alarma sonó y nadie la apagó", "Sonó quince minutos.");
        stopSelf();
    }

    @Override public void onDestroy() {
        reloj.removeCallbacksAndMessages(null);
        if (musica != null) { musica.release(); musica = null; }
        if (tono != null) { tono.release(); tono = null; }
        getSystemService(Vibrator.class).cancel();
        if (despierto != null && despierto.isHeld()) despierto.release();
        sonando = false;
        if (alTerminar != null) alTerminar.run();
        super.onDestroy();
    }
}
