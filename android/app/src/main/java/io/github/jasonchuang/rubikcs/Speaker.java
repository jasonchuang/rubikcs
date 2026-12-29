package io.github.jasonchuang.rubikcs;

import android.content.Context;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import org.json.JSONObject;

import java.util.Locale;
import java.util.function.Consumer;

/** 替網頁唸出說明。WebView 沒有 speechSynthesis，所以由手機內建的語音唸。除了回報以外都在主執行緒。 */
final class Speaker {
    private final Consumer<String> page;
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech tts;
    private boolean ready, none, closed;
    /** 語音引擎還在準備時，只留最後一句 */
    private JSONObject waiting;

    Speaker(Context context, Consumer<String> page) {
        this.page = page;
        tts = new TextToSpeech(context.getApplicationContext(), status -> main.post(() -> start(status)));
    }

    private void start(int status) {
        if (closed) return;
        none = status != TextToSpeech.SUCCESS || !speaks(Locale.TAIWAN) && !speaks(Locale.CHINA);
        if (none) { waiting = null; page.accept("window.speechNone?.()"); return; }
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { done(id); }
            @Override public void onError(String id) { done(id); }
        });
        ready = true;
        if (waiting != null) say(waiting);
        waiting = null;
    }

    private boolean speaks(Locale locale) { return tts.setLanguage(locale) >= TextToSpeech.LANG_AVAILABLE; }

    private void done(String id) { main.post(() -> page.accept("window.speechDone?.(" + id + ")")); }

    void receive(JSONObject m) {
        if (!m.has("say")) stop();
        else if (none) page.accept("window.speechNone?.()");
        else if (ready) say(m);
        else waiting = m;
    }

    private void say(JSONObject m) {
        tts.setSpeechRate((float) m.optDouble("rate", 1));
        tts.setPitch((float) m.optDouble("pitch", 1));
        String id = String.valueOf(m.optInt("id"));
        if (tts.speak(m.optString("say"), TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) done(id);
    }

    void stop() {
        waiting = null;
        if (ready) tts.stop();
    }

    void close() {
        closed = true;
        ready = false;
        tts.shutdown();
    }
}
