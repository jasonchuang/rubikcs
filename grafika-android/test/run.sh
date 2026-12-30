#!/bin/sh
# 模擬器開好之後：安裝、跑全部範例、把截圖拿出來
P=io.github.jasonchuang.grafika
adb install -r app/build/outputs/apk/debug/app-debug.apk || exit 1
adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk || exit 1
adb shell settings put global hide_error_dialogs 1 # 模擬器的桌面偶爾會沒回應，別讓它的視窗擋住
adb shell am force-stop com.google.android.apps.nexuslauncher
sleep 10
adb logcat -c
adb shell am instrument -w -r $P.test/androidx.test.runner.AndroidJUnitRunner > result.txt
grep -v '^INSTRUMENTATION_STATUS: \(id\|numtests\|current\|class\|stream\)' result.txt
adb pull /sdcard/Android/data/$P/files/shots shots
adb logcat -d | grep -v UiDevice | grep -iE 'grafika|AndroidRuntime|Media3|CameraX|SurfaceProcessor|Camera3|CameraDevice|CCodec|MediaCodec|MPEG4Writer' > logcat.txt
grep -E ' (E|W|F) |Grafika' logcat.txt | cut -c1-260 | tail -400
grep -q '^OK (' result.txt
