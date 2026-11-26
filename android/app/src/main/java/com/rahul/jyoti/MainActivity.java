package com.rahul.jyoti;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.rahul.jyoti.speech.SpeechPlugin;
import com.rahul.jyoti.widget.WidgetPlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own small plugin: tells the home-screen widget to draw again.
        registerPlugin(WidgetPlugin.class);
        // Read aloud: the phone's own voice, since the WebView has none.
        registerPlugin(SpeechPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
