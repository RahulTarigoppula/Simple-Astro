package com.rahul.jyoti.widget;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Lets the web layer say "the snapshot changed, draw the widget again". It carries no data. */
@CapacitorPlugin(name = "VyomWidget")
public class WidgetPlugin extends Plugin {

    @PluginMethod
    public void refresh(PluginCall call) {
        DayWidgetProvider.requestUpdate(getContext());
        call.resolve();
    }
}
