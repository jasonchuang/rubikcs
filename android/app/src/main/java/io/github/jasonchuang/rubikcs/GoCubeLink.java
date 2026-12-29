package io.github.jasonchuang.rubikcs;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.location.LocationManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayDeque;
import java.util.UUID;
import java.util.function.Consumer;

/**
 * 替網頁連接 GoCube（WebView 不能用網頁藍牙）。這裡只管搜尋、連線和收送位元組，訊息的意思由網頁解讀。
 * 藍牙的回報來自別的執行緒，一律先轉到主執行緒，狀態只在那裡改。
 */
@SuppressLint("MissingPermission")   // connect() 一開始就檢查過
final class GoCubeLink {
    private static final UUID SERVICE = UUID.fromString("6e400001-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID TO_CUBE = UUID.fromString("6e400002-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID FROM_CUBE = UUID.fromString("6e400003-b5a3-f393-e0a9-e50e24dcca9e");
    private static final UUID NOTIFY = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");

    private final MainActivity activity;
    private final Consumer<String> page;
    private final int askCode, enableCode;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final BluetoothManager manager;
    private final ArrayDeque<byte[]> queue = new ArrayDeque<>();

    private boolean active, live, writing, exploring, retried;
    private BluetoothLeScanner scanner;
    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic writer;

    GoCubeLink(MainActivity activity, Consumer<String> page, int askCode, int enableCode) {
        this.activity = activity;
        this.page = page;
        this.askCode = askCode;
        this.enableCode = enableCode;
        manager = (BluetoothManager) activity.getSystemService(Context.BLUETOOTH_SERVICE);
    }

    // ---- 網頁 -> 方塊 ----

    void receive(JSONObject m) {
        JSONArray bytes = m.optJSONArray("send");
        if (bytes != null && live) {
            byte[] b = new byte[bytes.length()];
            for (int i = 0; i < b.length; i++) b[i] = (byte) bytes.optInt(i);
            queue.add(b);
            writeNext();
        }
        String cmd = m.optString("cmd");
        if (cmd.equals("connect")) connect();
        else if (cmd.equals("disconnect")) disconnect();
    }

    void disconnect() { finish("user"); }

    private void connect() {
        if (active) return;
        active = true;
        retried = false;
        BluetoothAdapter adapter = manager == null ? null : manager.getAdapter();
        if (adapter == null) { finish("off"); return; }
        String[] need = Build.VERSION.SDK_INT >= 31
                ? new String[]{Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT}
                : new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION};
        for (String p : need) {
            if (activity.checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) { activity.requestPermissions(need, askCode); return; }
        }
        search(adapter, true);
    }

    void permitted(boolean ok) {
        if (!active) return;
        if (ok) { search(manager.getAdapter(), true); return; }
        finish("denied");
        activity.explain(Build.VERSION.SDK_INT >= 31
                ? "連接 GoCube 需要「附近的裝置」權限。請在設定的「權限」裡允許。"
                : "這個版本的 Android 要允許「位置資訊」才能搜尋藍牙方塊。App 不會讀取你的位置。", activity::openSettings);
    }

    void enabled(boolean ok) {
        if (!active) return;
        if (ok) search(manager.getAdapter(), false); else finish("off");
    }

    // ---- 搜尋和連線 ----

    private final Runnable none = () -> finish("none");

    private void search(BluetoothAdapter adapter, boolean ask) {
        if (!adapter.isEnabled()) {
            if (ask) activity.startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), enableCode);
            else finish("off");
            return;
        }
        // Android 11 以前，定位關著就搜尋不到任何藍牙裝置，而且不會報錯
        if (Build.VERSION.SDK_INT >= 28 && Build.VERSION.SDK_INT <= 30
                && !((LocationManager) activity.getSystemService(Context.LOCATION_SERVICE)).isLocationEnabled()) {
            finish("user");
            activity.explain("這個版本的 Android 要先打開定位才能搜尋藍牙方塊。App 不會讀取你的位置。",
                    () -> activity.startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)));
            return;
        }
        main.postDelayed(none, 20000);
        // 已經連著手機的方塊不會再廣播，但可以直接接上
        for (BluetoothDevice d : manager.getConnectedDevices(BluetoothProfile.GATT)) {
            if (isCube(d.getName())) { open(d, d.getName()); return; }
        }
        scanner = adapter.getBluetoothLeScanner();
        if (scanner == null) { finish("off"); return; }
        // 不是每一顆都會在廣播裡帶服務編號，所以全部掃描，再用名稱認
        scanner.startScan(null, new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), found);
    }

    private static boolean isCube(String name) { return name != null && (name.startsWith("GoCube") || name.startsWith("Rubik")); }

    private final ScanCallback found = new ScanCallback() {
        @Override
        public void onScanResult(int type, ScanResult result) {
            String said = result.getScanRecord() == null ? null : result.getScanRecord().getDeviceName();
            String name = said != null ? said : result.getDevice().getName();
            if (isCube(name)) main.post(() -> { if (active && scanner != null) open(result.getDevice(), name); });
        }

        @Override
        public void onScanFailed(int error) { main.post(() -> { if (scanner != null) finish(""); }); }
    };

    private void stopScan() {
        if (scanner == null) return;
        try { scanner.stopScan(found); } catch (IllegalStateException ignored) { }   // 藍牙剛被關掉
        scanner = null;
    }

    private void open(BluetoothDevice device, String name) {
        stopScan();
        tell("name", JSONObject.quote(name));
        exploring = false;
        gatt = device.connectGatt(activity.getApplicationContext(), false, new Events(), BluetoothDevice.TRANSPORT_LE);
        if (gatt == null) finish("");
    }

    /** 結束這次連線並告訴網頁原因。重複呼叫只有第一次有效。 */
    private void finish(String why) {
        if (!active) return;
        active = live = writing = false;
        main.removeCallbacks(none);
        queue.clear();
        writer = null;
        stopScan();
        if (gatt != null) { gatt.disconnect(); gatt.close(); gatt = null; }
        tell("closed", JSONObject.quote(why));
    }

    private void tell(String type, String value) { page.accept("window.goCube?.('" + type + "'," + value + ")"); }

    /** Android 一次只能寫一筆，前一筆完成才能送下一筆，否則會直接被丟掉。 */
    @SuppressWarnings("deprecation")
    private void writeNext() {
        if (writing || writer == null || gatt == null) return;
        byte[] b = queue.poll();
        if (b == null) return;
        boolean answer = (writer.getProperties() & BluetoothGattCharacteristic.PROPERTY_WRITE) != 0;
        writer.setWriteType(answer ? BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT : BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE);
        writer.setValue(b);
        writing = gatt.writeCharacteristic(writer);
        // 藍牙一時忙不過來，稍後再送同一筆
        if (!writing) { queue.addFirst(b); main.postDelayed(this::writeNext, 100); }
    }

    // ---- 方塊 -> 網頁 ----

    private final class Events extends BluetoothGattCallback {
        /** 只處理目前這條連線的回報，舊連線遲到的不理 */
        private void on(BluetoothGatt g, Runnable f) { main.post(() -> { if (active && g == gatt) f.run(); }); }

        @Override
        public void onConnectionStateChange(BluetoothGatt g, int status, int state) {
            on(g, () -> {
                if (state == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                    g.requestConnectionPriority(BluetoothGatt.CONNECTION_PRIORITY_HIGH);
                    // 預設一包只有 20 位元組，方塊的樣子會被切斷，所以先要求加大。沒有回覆就照舊往下做
                    if (!g.requestMtu(247)) explore(g); else main.postDelayed(() -> on(g, () -> explore(g)), 2000);
                } else if (live) {
                    finish("lost");
                } else if (!retried) {
                    // Android 第一次連線偶爾會莫名失敗（狀態 133），再試一次通常就好
                    retried = true;
                    BluetoothDevice device = g.getDevice();
                    g.close();
                    gatt = null;
                    main.postDelayed(() -> {
                        if (!active || gatt != null) return;
                        exploring = false;
                        gatt = device.connectGatt(activity.getApplicationContext(), false, new Events(), BluetoothDevice.TRANSPORT_LE);
                        if (gatt == null) finish("");
                    }, 500);
                } else {
                    finish("");
                }
            });
        }

        private void explore(BluetoothGatt g) {
            if (exploring) return;
            exploring = true;
            if (!g.discoverServices()) finish("");
        }

        @Override public void onMtuChanged(BluetoothGatt g, int mtu, int status) { on(g, () -> explore(g)); }

        @Override
        @SuppressWarnings("deprecation")
        public void onServicesDiscovered(BluetoothGatt g, int status) {
            on(g, () -> {
                BluetoothGattService service = g.getService(SERVICE);
                BluetoothGattCharacteristic reader = service == null ? null : service.getCharacteristic(FROM_CUBE);
                BluetoothGattDescriptor notify = reader == null ? null : reader.getDescriptor(NOTIFY);
                writer = service == null ? null : service.getCharacteristic(TO_CUBE);
                if (notify == null || writer == null || !g.setCharacteristicNotification(reader, true)) { finish(""); return; }
                notify.setValue(BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE);
                if (!g.writeDescriptor(notify)) finish("");
            });
        }

        @Override
        public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {
            on(g, () -> {
                if (status != BluetoothGatt.GATT_SUCCESS) { finish(""); return; }
                main.removeCallbacks(none);
                live = true;
                tell("connected", "null");
            });
        }

        @Override
        public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) {
            on(g, () -> { writing = false; writeNext(); });
        }

        /** Android 12 以前。內容要在這裡馬上複製，下一則進來就會被蓋掉。 */
        @Override
        @SuppressWarnings("deprecation")
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) {
            if (Build.VERSION.SDK_INT < 33) data(g, c.getValue().clone());
        }

        /** Android 13 以後 */
        @Override
        public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value) { data(g, value); }

        private void data(BluetoothGatt g, byte[] value) {
            StringBuilder s = new StringBuilder("[");
            for (byte b : value) s.append(b & 255).append(',');
            on(g, () -> { if (live) tell("data", s.append(']').toString()); });
        }
    }
}
