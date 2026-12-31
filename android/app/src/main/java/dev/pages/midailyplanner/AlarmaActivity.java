package dev.pages.midailyplanner;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;

/** Lo que se ve mientras suena, también con el teléfono bloqueado. */
public class AlarmaActivity extends Activity {
    private final Runnable cerrar = this::finish;

    @SuppressWarnings("deprecation")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (!AlarmaService.sonando) { finish(); return; }
        AlarmaService.alTerminar = cerrar;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT < 27) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setGravity(Gravity.CENTER);
        l.setPadding(px(28), px(28), px(28), px(28));
        TextClock hora = new TextClock(this);
        hora.setFormat12Hour("HH:mm");
        hora.setFormat24Hour("HH:mm");
        hora.setTextSize(84);
        hora.setTypeface(Typeface.DEFAULT_BOLD);
        hora.setTextColor(getColor(R.color.texto));
        l.addView(hora);
        TextView t = new TextView(this);
        t.setText("Hora de levantarte");
        t.setTextSize(20);
        t.setTextColor(getColor(R.color.suave));
        t.setPadding(0, 0, 0, px(56));
        l.addView(t);
        l.addView(boton("Apagar", R.color.marca, AlarmaService.APAGAR));
        l.addView(boton(AlarmaService.MINUTOS + " minutos más", R.color.panel, AlarmaService.POSPONER));
        setContentView(l);
    }

    private View boton(String texto, int color, String que) {
        Button b = new Button(this);
        b.setText(texto);
        b.setAllCaps(false);
        b.setTextSize(20);
        b.setTextColor(getColor(R.color.texto));
        b.setStateListAnimator(null);
        GradientDrawable fondo = new GradientDrawable();
        fondo.setColor(getColor(color));
        fondo.setCornerRadius(px(22));
        b.setBackground(fondo);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, px(72));
        p.topMargin = px(14);
        b.setLayoutParams(p);
        b.setOnClickListener(v -> startService(new Intent(this, AlarmaService.class).setAction(que)));
        return b;
    }
    private int px(int dp) { return Math.round(dp * getResources().getDisplayMetrics().density); }

    @Override protected void onDestroy() {
        if (AlarmaService.alTerminar == cerrar) AlarmaService.alTerminar = null;
        super.onDestroy();
    }
}
