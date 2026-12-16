package com.smartmartvendor

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    createNotificationChannels()
    loadReactNative(this)
  }

  private fun createNotificationChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(NotificationManager::class.java) ?: return

    val ringtoneUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    val ringtoneAttrs = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()

    val summonChannel = NotificationChannel(
      "staff_summon",
      "Staff Summons",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "High-priority ringing floor summons for store staff"
      enableVibration(true)
      setSound(ringtoneUri, ringtoneAttrs)
    }

    val ordersChannel = NotificationChannel(
      "vendor_orders",
      "Store Orders",
      NotificationManager.IMPORTANCE_HIGH,
    ).apply {
      description = "Incoming store order and status alerts"
      enableVibration(true)
    }

    manager.createNotificationChannel(summonChannel)
    manager.createNotificationChannel(ordersChannel)
  }
}
