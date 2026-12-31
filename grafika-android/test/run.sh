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

# 給手機用的版本會精簡程式，可能刪掉不該刪的，所以另外打開每一頁看看
adb uninstall $P
cp app/build/outputs/apk/release/app-release-unsigned.apk /tmp/r.apk
B=$(ls -d $ANDROID_HOME/build-tools/* | tail -1)
$B/zipalign -f -p 4 /tmp/r.apk /tmp/ra.apk
$B/apksigner sign --ks ~/.android/debug.keystore --ks-pass pass:android /tmp/ra.apk
adb install /tmp/ra.apk || exit 1
adb shell pm grant $P android.permission.CAMERA
adb logcat -c
i=0
for y in 836 1105 1370 1614 1873; do
  i=$((i + 1))
  adb shell am start -W -S -n $P/.MainActivity > /dev/null
  sleep 3
  adb shell input tap 540 $y
  sleep 9
  adb exec-out screencap -p > shots/release-$i.png
done
adb logcat -d | grep -E 'FATAL|E Grafika' && exit 1
grep -q '^OK (' result.txt
