package dev.pages.midailyplanner;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.speech.RecognitionService;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import java.util.ArrayList;
import java.util.Collections;

/** Contesta siempre lo mismo, y como si le faltara el español de Uruguay. No está en la APK que se instala. */
public class PruebaDictado extends RecognitionService {
    @Override protected void onStartListening(Intent i, Callback c) {
        try {
            if ("es-UY".equals(i.getStringExtra(RecognizerIntent.EXTRA_LANGUAGE))) { c.error(12); return; }
            c.readyForSpeech(new Bundle());
        } catch (RemoteException e) { return; }
        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try {
                c.partialResults(dicho("dentista"));
                c.endOfSpeech();
                c.results(dicho("dentista mañana a las 3 de la tarde"));
            } catch (RemoteException e) { /* ya no escucha nadie */ }
        }, 1500);
    }
    private static Bundle dicho(String t) {
        Bundle b = new Bundle();
        b.putStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION, new ArrayList<>(Collections.singletonList(t)));
        return b;
    }
    @Override protected void onStopListening(Callback c) {}
    @Override protected void onCancel(Callback c) {}
}
