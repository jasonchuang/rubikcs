package io.github.jasonchuang.rubikcs;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.LayerDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;
import org.json.JSONTokener;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Map;

/** 顯示 App 內附的網頁（repo 的 docs 資料夾），並替它接上鏡頭、語音、GoCube 和返回鍵。 */
public class MainActivity extends Activity {
    /** Android 保留給 App 內附網頁的網域，不會真的連到網路。用 https 網頁才拿得到鏡頭。 */
    private static final String HOST = "appassets.androidplatform.net";
    private static final String SITE = "https://" + HOST;

    /** 只准用內附的內容。App 也沒有網路權限，所以鏡頭畫面和照片傳不出去。 */
    private static final String POLICY = "default-src 'self' data: blob:; "
            + "script-src 'self' blob: 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; "
            + "connect-src 'self' data: blob:; form-action 'none'";

    private static final int ASK_CAMERA = 1, ASK_PHOTO = 2, ASK_BLUETOOTH = 3, PICK = 4, SHOOT = 5, ENABLE_BLUETOOTH = 6;

    private WebView web;
    private Speaker speaker;
    private GoCubeLink goCube;
    private PermissionRequest cameraRequest;
    private ValueCallback<Uri[]> photo;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        // 兩手拿著方塊時不會碰螢幕，別讓它自動變暗
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        setContentView(root);
        fitScreen(root);

        speaker = new Speaker(this, this::run);
        goCube = new GoCubeLink(this, this::run, ASK_BLUETOOTH, ENABLE_BLUETOOTH);
        setUp(web);
        web.loadUrl(SITE + BuildConfig.START_PAGE);
    }

    /** 網頁避開狀態列、瀏海和按鍵列；空出來的地方上下各塗成和網頁相接的顏色。 */
    private void fitScreen(View root) {
        if (Build.VERSION.SDK_INT < 30) return;   // 舊版系統自己會避開，顏色在 styles.xml
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        LayerDrawable back = new LayerDrawable(new Drawable[]{
                new ColorDrawable(getColor(R.color.bottom)), new ColorDrawable(getColor(R.color.top))});
        root.setBackground(back);
        root.setOnApplyWindowInsetsListener((v, all) -> {
            Insets in = all.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(in.left, in.top, in.right, in.bottom);
            back.setLayerGravity(1, android.view.Gravity.TOP);
            back.setLayerHeight(1, in.top);
            v.invalidate();
            return WindowInsets.CONSUMED;
        });
        boolean night = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        WindowInsetsController bars = getWindow().getInsetsController();
        int light = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        if (bars != null) bars.setSystemBarsAppearance(night ? 0 : light, light | WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void setUp(WebView view) {
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);   // 讀使用者選的照片
        s.setTextZoom(100);
        view.setBackgroundColor(Color.TRANSPARENT);
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.addJavascriptInterface(new Port(), "AppBridge");
        view.setWebViewClient(new Pages());
        view.setWebChromeClient(new Chrome());
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
    }

    private void run(String js) {
        if (web != null) web.evaluateJavascript(js, null);
    }

    /** 網頁 -> App。early.js 把 webkit.messageHandlers 接到這裡。 */
    private final class Port {
        @JavascriptInterface
        public void post(String name, String json) {
            runOnUiThread(() -> {
                if (web == null) return;
                try {
                    Object body = new JSONTokener(json).nextValue();
                    if (name.equals("app") && "settings".equals(body)) openSettings();
                    else if (name.equals("speech")) speaker.receive((JSONObject) body);
                    else if (name.equals("gocube")) goCube.receive((JSONObject) body);
                } catch (org.json.JSONException | ClassCastException ignored) { }
            });
        }
    }

    void openSettings() {
        startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)));
    }

    /** 說明為什麼需要某項權限或開關，並提供前往設定的按鈕。 */
    void explain(String text, Runnable open) {
        if (isFinishing()) return;
        new AlertDialog.Builder(this).setMessage(text)
                .setPositiveButton("打開「設定」", (d, w) -> open.run())
                .setNegativeButton("先不要", null).show();
    }

    // ---- 供應內附的網頁 ----

    private final class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            String scheme = url.getScheme();
            if ("data".equals(scheme) || "blob".equals(scheme) || "content".equals(scheme)) return null;
            String path = url.getPath();
            if (!HOST.equals(url.getHost()) || path == null) return reply(404, "text/plain", new byte[0]);
            if (path.endsWith("/")) path += "index.html";
            try (InputStream in = getAssets().open(path.substring(1))) {
                byte[] body = readAll(in);
                if (path.endsWith(".html")) body = dress(body);
                return reply(200, type(path), body);
            } catch (IOException e) {
                return reply(404, "text/plain", new byte[0]);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (HOST.equals(url.getHost())) return false;
            // App 裡只顯示內附的網頁；其他連結交給瀏覽器
            if (request.hasGesture() && ("https".equals(url.getScheme()) || "http".equals(url.getScheme()))) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, url)); } catch (ActivityNotFoundException ignored) { }
            }
            return true;
        }

        /** 換到別的頁面時，原本的頁面收不到訊息了，先放開方塊、停止唸。 */
        @Override
        public void onPageStarted(WebView view, String url, Bitmap icon) {
            goCube.disconnect();
            speaker.stop();
        }

        /** 記憶體不足時系統會關掉網頁，重新開始就會接回存好的進度。 */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (web != null) {
                goCube.disconnect();
                speaker.stop();
                WebView old = web;
                web = null;
                ((FrameLayout) old.getParent()).removeView(old);
                old.destroy();
                recreate();
            }
            return true;
        }
    }

    /** 網頁自己的程式之前加上 early.js，最後加上 bridge.js。 */
    private static byte[] dress(byte[] html) {
        String page = new String(html, StandardCharsets.UTF_8);
        int at = page.indexOf("<script");
        if (at < 0) return html;
        return (page.substring(0, at) + "<script>window.APP_START='" + BuildConfig.START_PAGE + "'</script><script src=\"/app/early.js\"></script>"
                + page.substring(at) + "<script src=\"/app/bridge.js\"></script>").getBytes(StandardCharsets.UTF_8);
    }

    private static WebResourceResponse reply(int status, String type, byte[] body) {
        boolean text = type.startsWith("text/");
        return new WebResourceResponse(type, text ? "utf-8" : null, status, status == 200 ? "OK" : "Not Found",
                Map.of("Content-Security-Policy", POLICY, "Cache-Control", "no-store"), new ByteArrayInputStream(body));
    }

    private static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "svg": return "image/svg+xml";
            case "png": return "image/png";
            case "jpg": return "image/jpeg";
            case "woff2": return "font/woff2";
            case "txt": return "text/plain";
            default: return "application/octet-stream";
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] part = new byte[16384];
        for (int n; (n = in.read(part)) > 0; ) out.write(part, 0, n);
        return out.toByteArray();
    }

    // ---- 鏡頭和照片 ----

    private final class Chrome extends WebChromeClient {
        /** 只給內附的網頁，而且只給鏡頭。 */
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            boolean camera = false;
            for (String r : request.getResources()) camera |= r.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE);
            if (!camera || !HOST.equals(request.getOrigin().getHost())) { request.deny(); return; }
            if (allowed(Manifest.permission.CAMERA)) { grant(request); return; }
            if (cameraRequest != null) cameraRequest.deny();
            cameraRequest = request;
            requestPermissions(new String[]{Manifest.permission.CAMERA}, ASK_CAMERA);
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (request == cameraRequest) cameraRequest = null;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (photo != null) photo.onReceiveValue(null);
            photo = callback;
            if (!params.isCaptureEnabled()) pick();
            else if (allowed(Manifest.permission.CAMERA)) shoot();
            else requestPermissions(new String[]{Manifest.permission.CAMERA}, ASK_PHOTO);
            return true;
        }

        /** 影片還沒播時，不要顯示 Android 預設的灰色播放圖 */
        @Override
        public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
    }

    private boolean allowed(String permission) { return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED; }

    private static void grant(PermissionRequest request) { request.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); }

    private void pick() {
        try {
            startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE), PICK);
        } catch (ActivityNotFoundException e) { gotPhoto(null); }
    }

    private void shoot() {
        Uri to = PhotoProvider.uri(this);
        File file = PhotoProvider.file(this);
        file.delete();
        Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, to)
                .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        intent.setClipData(ClipData.newRawUri(null, to));
        try { startActivityForResult(intent, SHOOT); } catch (ActivityNotFoundException e) { pick(); }
    }

    private void gotPhoto(Uri uri) {
        if (photo != null) photo.onReceiveValue(uri == null ? null : new Uri[]{uri});
        photo = null;
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PICK) gotPhoto(result == RESULT_OK && data != null ? data.getData() : null);
        else if (code == SHOOT) gotPhoto(result == RESULT_OK && PhotoProvider.file(this).length() > 0 ? PhotoProvider.uri(this) : null);
        else if (code == ENABLE_BLUETOOTH) goCube.enabled(result == RESULT_OK);
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        boolean ok = results.length > 0;
        for (int r : results) ok &= r == PackageManager.PERMISSION_GRANTED;
        if (code == ASK_CAMERA && cameraRequest != null) {
            PermissionRequest request = cameraRequest;
            cameraRequest = null;
            if (ok) grant(request); else request.deny();
        } else if (code == ASK_PHOTO) {
            if (ok) shoot(); else pick();
        } else if (code == ASK_BLUETOOTH) {
            goCube.permitted(ok);
        }
    }

    // ---- 返回鍵和生命週期 ----

    @Override
    @SuppressLint("GestureBackNavigation")
    public void onBackPressed() {
        if (web == null) { moveTaskToBack(true); return; }
        android.util.Log.i("RubikBack", "按下");
        web.evaluateJavascript("!!window.appBack?.()", handled -> {
            android.util.Log.i("RubikBack", "網頁 " + handled + " " + (web == null ? null : web.getUrl()));
            if ("true".equals(handled) || web == null) return;
            String url = web.getUrl();
            // 完整版裡的小學生版、中學生版回到首頁；已經在首頁就離開，進度留著
            if (url == null || BuildConfig.START_PAGE.equals(Uri.parse(url).getPath())) android.util.Log.i("RubikBack", "離開 " + moveTaskToBack(true));
            else web.loadUrl(SITE + BuildConfig.START_PAGE);
        });
    }

    @Override protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

    @Override
    protected void onDestroy() {
        goCube.disconnect();
        speaker.close();
        if (web != null) {
            WebView old = web;
            web = null;
            ((FrameLayout) old.getParent()).removeView(old);
            old.destroy();
        }
        super.onDestroy();
    }
}
