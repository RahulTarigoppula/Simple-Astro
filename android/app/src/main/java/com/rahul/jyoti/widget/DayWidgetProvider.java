package com.rahul.jyoti.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.widget.RemoteViews;
import com.rahul.jyoti.MainActivity;
import com.rahul.jyoti.R;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The home-screen widget: the day's word, its support out of 100, and what holds right now
 * ("Next good hour 8:14 am", "Pause new starts until 4:23 pm").
 *
 * It works nothing out. The app writes a small snapshot of the coming days (see
 * src/platform/notify/plan.ts, WidgetSnapshot) through the Capacitor Preferences plugin, which keeps
 * it in the SharedPreferences file "CapacitorStorage" under the key "vyom-widget". Each day carries
 * its lines ready-made, each with the instant from which it holds; the widget picks the line for the
 * current time. Nothing is fetched and nothing is sent.
 */
public class DayWidgetProvider extends AppWidgetProvider {

    /** The Preferences plugin's own file and our key in it. */
    static final String PREFS = "CapacitorStorage";
    static final String KEY = "vyom-widget";
    /** Our own wake-up, for the moment the line on show is due to change. */
    static final String ACTION_TICK = "com.rahul.jyoti.widget.TICK";
    /** Shorter than this and the widget is a single row. */
    private static final int WIDE_BELOW_HEIGHT_DP = 100;

    /** What the widget shows at one instant. */
    private static final class Now {
        String date = "";
        String word = "";
        int score;
        String line = "";
        String state = "idle";
        /** When the line changes next; 0 when nothing more is known. */
        long nextMs;
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (ACTION_TICK.equals(intent.getAction())) {
            drawAll(context);
            return;
        }
        super.onReceive(context, intent);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        drawAll(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle options) {
        drawAll(context);
    }

    @Override
    public void onDisabled(Context context) {
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms != null) alarms.cancel(tick(context));
    }

    /** Ask every widget on the home screen to draw again (the standard update broadcast). */
    public static void requestUpdate(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName me = new ComponentName(context, DayWidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(me);
        if (ids == null || ids.length == 0) return;
        Intent update = new Intent(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
        update.setComponent(me);
        update.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
        context.sendBroadcast(update);
    }

    private static PendingIntent tick(Context context) {
        Intent intent = new Intent(context, DayWidgetProvider.class).setAction(ACTION_TICK);
        return PendingIntent.getBroadcast(context, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void drawAll(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        int[] ids = manager.getAppWidgetIds(new ComponentName(context, DayWidgetProvider.class));
        if (ids == null || ids.length == 0) return;

        long nowMs = System.currentTimeMillis();
        boolean written = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).contains(KEY);
        Now now = read(context, nowMs);

        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        for (int id : ids) {
            RemoteViews views;
            if (now == null) {
                views = new RemoteViews(context.getPackageName(), R.layout.widget_empty);
                views.setTextViewText(R.id.widget_line, context.getString(written ? R.string.widget_stale : R.string.widget_setup));
                views.setContentDescription(R.id.widget_root, context.getString(R.string.widget_open));
            } else {
                Bundle options = manager.getAppWidgetOptions(id);
                int heightDp = options == null ? 0 : options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
                boolean wide = heightDp > 0 && heightDp < WIDE_BELOW_HEIGHT_DP;
                views = new RemoteViews(context.getPackageName(), wide ? R.layout.widget_day_wide : R.layout.widget_day);
                views.setTextViewText(R.id.widget_date, now.date);
                views.setTextViewText(R.id.widget_word, now.word);
                views.setTextViewText(R.id.widget_score, context.getString(R.string.widget_score, now.score));
                views.setTextViewText(R.id.widget_line, now.line);
                views.setImageViewResource(
                    R.id.widget_dot,
                    "good".equals(now.state)
                        ? R.drawable.widget_dot_good
                        : "pause".equals(now.state) ? R.drawable.widget_dot_pause : R.drawable.widget_dot_idle
                );
                views.setContentDescription(R.id.widget_root, context.getString(R.string.widget_summary, now.word, now.score, now.line));
            }
            views.setOnClickPendingIntent(R.id.widget_root, tap);
            manager.updateAppWidget(id, views);
        }

        // Wake once more when the line is due to change. An ordinary (inexact) alarm: it needs no
        // permission, does not wake a sleeping phone, and the half-hourly update is the fallback.
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarms == null) return;
        PendingIntent tick = tick(context);
        alarms.cancel(tick);
        if (now != null && now.nextMs > nowMs) alarms.set(AlarmManager.RTC, now.nextMs + 1000, tick);
    }

    /** The saved day that holds `nowMs` and its line for that instant; null when there is none. */
    private static Now read(Context context, long nowMs) {
        String raw = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null);
        if (raw == null || raw.isEmpty()) return null;
        try {
            JSONArray days = new JSONObject(raw).getJSONArray("days");
            for (int i = 0; i < days.length(); i++) {
                JSONObject day = days.getJSONObject(i);
                long startMs = (long) day.getDouble("startMs");
                long endMs = (long) day.getDouble("endMs");
                if (nowMs < startMs || nowMs >= endMs) continue;

                Now now = new Now();
                now.date = day.optString("date", "");
                now.word = day.optString("word", "");
                now.score = day.optInt("score", 0);
                now.nextMs = endMs;
                JSONArray moments = day.getJSONArray("moments");
                for (int m = 0; m < moments.length(); m++) {
                    JSONObject moment = moments.getJSONObject(m);
                    long atMs = (long) moment.getDouble("atMs");
                    if (atMs <= nowMs) {
                        now.line = moment.optString("line", "");
                        now.state = moment.optString("state", "idle");
                    } else {
                        now.nextMs = atMs;
                        break;
                    }
                }
                return now;
            }
        } catch (Exception e) {
            return null; // a snapshot that cannot be read is treated as none
        }
        return null;
    }
}
