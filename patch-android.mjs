// Run after `npx cap add android`: adds permissions (mic, wifi), cleartext ws://, landscape + fullscreen
import fs from 'node:fs';

const f = 'android/app/src/main/AndroidManifest.xml';
let x = fs.readFileSync(f, 'utf8');

const perms = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.ACCESS_WIFI_STATE',
  'android.permission.CHANGE_WIFI_MULTICAST_STATE',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
];
for (const p of perms) {
  if (!x.includes(p)) x = x.replace('<application', `<uses-permission android:name="${p}" />\n    <application`);
}
if (!x.includes('usesCleartextTraffic')) x = x.replace('<application', '<application android:usesCleartextTraffic="true"');
if (!x.includes('screenOrientation')) x = x.replace('<activity', '<activity android:screenOrientation="sensorLandscape"');
fs.writeFileSync(f, x);

// full-screen immersive theme
const st = 'android/app/src/main/res/values/styles.xml';
if (fs.existsSync(st)) {
  let s = fs.readFileSync(st, 'utf8');
  if (!s.includes('windowFullscreen')) {
    s = s.replace('<style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">', '<style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">\n        <item name="android:windowFullscreen">true</item>');
    fs.writeFileSync(st, s);
  }
}
console.log('Android manifest patched');

// ---- app icon: copy prepared mipmaps, drop adaptive-icon xml so the PNGs are used
const res = 'android/app/src/main/res';
if (fs.existsSync('assets/android-res')) {
  for (const d of fs.readdirSync('assets/android-res')) {
    fs.mkdirSync(`${res}/${d}`, { recursive: true });
    for (const f of fs.readdirSync(`assets/android-res/${d}`)) fs.copyFileSync(`assets/android-res/${d}/${f}`, `${res}/${d}/${f}`);
  }
  fs.rmSync(`${res}/mipmap-anydpi-v26`, { recursive: true, force: true });
}

// ---- MainActivity: ask microphone permission at start, keep screen on, immersive fullscreen landscape
const javaDir = 'android/app/src/main/java/com/salyh/hassahana13';
fs.mkdirSync(javaDir, { recursive: true });
fs.writeFileSync(
  `${javaDir}/MainActivity.java`,
  `package com.salyh.hassahana13;

import android.Manifest;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import androidx.core.app.ActivityCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    ActivityCompat.requestPermissions(this, new String[] {Manifest.permission.RECORD_AUDIO, Manifest.permission.MODIFY_AUDIO_SETTINGS}, 1);
    hideBars();
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hideBars();
  }

  private void hideBars() {
    getWindow().getDecorView().setSystemUiVisibility(
        View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
  }
}
`
);
console.log('Icon + MainActivity done');
