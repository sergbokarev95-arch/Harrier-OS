package ru.harrier.shell;
import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.os.*;
import android.view.*;
import android.webkit.*;
import android.media.*;
import android.media.session.*;
import android.location.*;
import android.provider.Settings;
import android.graphics.*;
import java.util.*;
import org.json.*;

public class Main extends Activity implements LocationListener {
    WebView web;
    final Map<String,ComponentName> targets = new HashMap<>();
    final JSONArray apps = new JSONArray();
    volatile Location last;
    float meters;
    long start;
    volatile String gps="{}";
    boolean active;
    LocationManager locations;
    MediaSessionManager media;
    final String fine="android.permission.ACCESS_FINE_LOCATION";
    void scan() {
        PackageManager pm=getPackageManager();
        Intent q=new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        for(ResolveInfo r:pm.queryIntentActivities(q,0)) try {
            ActivityInfo a=r.activityInfo;
            if(!a.exported || a.packageName.equals(getPackageName())) continue;
            ComponentName name=new ComponentName(a.packageName,a.name);
            String key=name.flattenToString();
            if(targets.containsKey(key)) continue;
            targets.put(key,name);
            apps.put(new JSONObject().put("id",key).put("name",r.loadLabel(pm).toString()));
        }catch(Exception ignored){}
    }
    public void onCreate(Bundle b){
        super.onCreate(b);
        scan();
        locations=getSystemService(LocationManager.class);
        media=getSystemService(MediaSessionManager.class);
        web=new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        WebSettings s=web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false);
        s.setBlockNetworkLoads(true);
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
        });
        web.addJavascriptInterface(new Bridge(),"Device");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }
    public void onWindowFocusChanged(boolean f){
        super.onWindowFocusChanged(f);
        if(f) getWindow().getDecorView().setSystemUiVisibility(5894);
    }
    public void onBackPressed(){ web.evaluateJavascript("window.goBack && goBack()",null); }
    void locate(){
        if(!active || !getPreferences(0).getBoolean("gps",false) || checkSelfPermission(fine)!=0)return;
        try{locations.requestLocationUpdates(LocationManager.GPS_PROVIDER,1000,0,this);}catch(Exception ignored){}
    }
    protected void onResume(){super.onResume();active=true;web.onResume();locate();}
    protected void onPause(){
        active=false;locations.removeUpdates(this);last=null;gps="{}";web.onPause();super.onPause();
    }
    protected void onDestroy(){web.destroy();super.onDestroy();}
    public void onRequestPermissionsResult(int n,String[] p,int[] g){locate();}
    public void onLocationChanged(Location l){
        if(!l.hasAccuracy()||l.getAccuracy()>40)return;
        long now=SystemClock.elapsedRealtime();
        if(start==0)start=now;
        if(last!=null){
            float d=last.distanceTo(l);
            long dt=(l.getElapsedRealtimeNanos()-last.getElapsedRealtimeNanos())/1000000;
            if(dt>0 && dt<6000 && d/dt<0.09 && l.hasSpeed() && l.getSpeed()>0.8)meters+=d;
        }
        last=l;
        gps="{\"speed\":"+(l.hasSpeed()?Math.round(l.getSpeed()*3.6):"null")+",\"km\":"+meters/1000+",\"min\":"+(now-start)/60000+"}";
    }
    public void onStatusChanged(String s,int i,Bundle b){}
    public void onProviderEnabled(String s){}
    public void onProviderDisabled(String s){gps="{}";}
    MediaController current(){
        try{
            List<MediaController> all=media.getActiveSessions(new ComponentName(this,Music.class));
            for(MediaController c:all)if(c.getPlaybackState()!=null && c.getPlaybackState().getState()==3)return c;
            return all.isEmpty()?null:all.get(0);
        }catch(Exception e){return null;}
    }
    void open(Intent intent){
        try{startActivity(intent);}catch(Exception e){android.widget.Toast.makeText(this,"Не удалось открыть",0).show();}
    }
    public class Bridge{
        @JavascriptInterface public String icon(String id){
            try{
                android.graphics.drawable.Drawable d=getPackageManager().getActivityIcon(targets.get(id));
                Bitmap b=Bitmap.createBitmap(112,112,Bitmap.Config.ARGB_8888);
                d.setBounds(0,0,112,112);d.draw(new Canvas(b));
                java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream();
                b.compress(Bitmap.CompressFormat.PNG,100,out);
                return "data:image/png;base64,"+android.util.Base64.encodeToString(out.toByteArray(),2);
            }catch(Exception e){return "";}
        }
        @JavascriptInterface public String list(){return apps.toString();}
        @JavascriptInterface public String info(){
            return Build.MANUFACTURER+" "+Build.MODEL+" · Android "+Build.VERSION.RELEASE+" · API "+Build.VERSION.SDK_INT+" · "+getResources().getDisplayMetrics().widthPixels+" × "+getResources().getDisplayMetrics().heightPixels;
        }
        @JavascriptInterface public void launch(String id){
            ComponentName c=targets.get(id);
            if(c!=null)runOnUiThread(()->open(Intent.makeMainActivity(c)));
        }
        @JavascriptInterface public void action(String a){
            runOnUiThread(()->{
                switch(a){
                    case "settings":open(new Intent(Settings.ACTION_SETTINGS));break;
                    case "media":open(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));break;
                    case "exit":finish();break;
                    case "gps":
                        boolean on=!enabled();
                        getPreferences(0).edit().putBoolean("gps",on).apply();
                        if(!on){locations.removeUpdates(Main.this);last=null;gps="{}";}
                        else if(checkSelfPermission(fine)!=0)requestPermissions(new String[]{"android.permission.ACCESS_COARSE_LOCATION",fine},1);
                        else locate();
                        break;
                }
            });
        }
        @JavascriptInterface public boolean enabled(){return getPreferences(0).getBoolean("gps",false)&&checkSelfPermission(fine)==0;}
        @JavascriptInterface public String trip(){
            Location l=last;
            return l!=null && SystemClock.elapsedRealtimeNanos()-l.getElapsedRealtimeNanos()<6000000000L?gps:"{}";
        }
        @JavascriptInterface public String track(){
            JSONObject o=new JSONObject();
            try{
                o.put("access",getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(new ComponentName(Main.this,Music.class)));
                MediaController c=current();
                if(c!=null){
                    o.put("pkg",c.getPackageName());
                    PlaybackState state=c.getPlaybackState();
                    o.put("playing",state!=null && state.getState()==3);
                    MediaMetadata data=c.getMetadata();
                    if(data!=null)o.put("title",data.getString(MediaMetadata.METADATA_KEY_TITLE)).put("artist",data.getString(MediaMetadata.METADATA_KEY_ARTIST));
                }
            }catch(Exception ignored){}
            return o.toString();
        }
        @JavascriptInterface public void control(String what){
            try{
                MediaController c=current();if(c==null)return;
                MediaController.TransportControls t=c.getTransportControls();
                switch(what){case "next":t.skipToNext();break;case "prev":t.skipToPrevious();break;case "play":t.play();break;case "pause":t.pause();break;}
            }catch(Exception ignored){}
        }
    }
}
