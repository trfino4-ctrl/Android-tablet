package com.apex.tablet

import android.app.ActivityManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private data class TabletApp(
    val packageName: String,
    val label: String,
    val icon: ImageBitmap
)

private enum class ShellSection(val label: String, val symbol: String) {
    HOME("Ana sayfa", "⌂"),
    APPS("Uygulamalar", "▦"),
    SETTINGS("Ayarlar", "⚙")
}

class TabletHomeActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val installedApps = packageManager.readLaunchableApps()
        val memory = ActivityManager.MemoryInfo()
        (getSystemService(ACTIVITY_SERVICE) as ActivityManager).getMemoryInfo(memory)
        val gles = packageManager.systemAvailableFeatures
            .firstOrNull { it.name == null }?.reqGlEsVersion ?: 0x00020000

        val profile = DeviceProfile(
            androidApi = Build.VERSION.SDK_INT,
            supportedAbis = Build.SUPPORTED_ABIS.toSet(),
            totalRamMb = memory.totalMem / (1024L * 1024L),
            openGlesVersion = gles,
            // A real Vulkan loader probe is still required; do not guess a version.
            vulkanVersion = null,
            features = packageManager.systemAvailableFeatures.mapNotNull { it.name }.toSet()
        )

        setContent {
            MaterialTheme(colorScheme = darkColorScheme(
                primary = Color(0xFF8BE9D3),
                secondary = Color(0xFFB8C6FF),
                background = Color(0xFF090D16),
                surface = Color(0xFF141B28),
                onPrimary = Color(0xFF07130F),
                onBackground = Color(0xFFF3F5FA),
                onSurface = Color(0xFFF3F5FA)
            )) {
                TabletShell(
                    apps = installedApps,
                    profile = profile,
                    onLaunchApp = { name ->
                        packageManager.getLaunchIntentForPackage(name)?.let(::startActivity)
                    },
                    onOpenWifi = {
                        openPanel(Settings.Panel.ACTION_INTERNET_CONNECTIVITY, Settings.ACTION_WIFI_SETTINGS)
                    },
                    onOpenBluetooth = {
                        openPanel(Settings.Panel.ACTION_BLUETOOTH, Settings.ACTION_BLUETOOTH_SETTINGS)
                    },
                    onOpenSettings = { startActivity(Intent(Settings.ACTION_SETTINGS)) }
                )
            }
        }
    }

    private fun openPanel(action: String, fallbackAction: String) {
        try {
            startActivity(Intent(action))
        } catch (_: ActivityNotFoundException) {
            try {
                startActivity(Intent(fallbackAction))
            } catch (_: ActivityNotFoundException) {
                startActivity(Intent(Settings.ACTION_SETTINGS))
            }
        }
    }
}

@Suppress("DEPRECATION")
private fun PackageManager.readLaunchableApps(): List<TabletApp> {
    val intent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    return queryIntentActivities(intent, 0).mapNotNull { result ->
        val info = result.activityInfo ?: return@mapNotNull null
        if (info.packageName == "com.apex.tablet") return@mapNotNull null
        val bitmap = Bitmap.createBitmap(112, 112, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        result.loadIcon(this).apply {
            setBounds(0, 0, canvas.width, canvas.height)
            draw(canvas)
        }
        TabletApp(
            packageName = info.packageName,
            label = result.loadLabel(this)?.toString() ?: info.packageName,
            icon = bitmap.asImageBitmap()
        )
    }.distinctBy { it.packageName }.sortedBy { it.label.lowercase() }
}

@Composable
private fun TabletShell(
    apps: List<TabletApp>,
    profile: DeviceProfile,
    onLaunchApp: (String) -> Unit,
    onOpenWifi: () -> Unit,
    onOpenBluetooth: () -> Unit,
    onOpenSettings: () -> Unit
) {
    var section by remember { mutableStateOf(ShellSection.HOME) }
    var search by remember { mutableStateOf("") }
    BackHandler(enabled = section != ShellSection.HOME) { section = ShellSection.HOME }
    val visibleApps = remember(apps, search) {
        apps.filter { it.label.contains(search, ignoreCase = true) }
    }

    Surface(Modifier.fillMaxSize(), color = Color(0xFF090D16)) {
        Row(
            Modifier.fillMaxSize().padding(horizontal = 28.dp, vertical = 22.dp),
            horizontalArrangement = Arrangement.spacedBy(24.dp)
        ) {
            Column(Modifier.width(205.dp).fillMaxHeight()) {
                Text("APEX", color = Color(0xFF8BE9D3), fontSize = 34.sp, fontWeight = FontWeight.Black)
                Text("TABLET", color = Color(0xFF9AA8BC), fontSize = 12.sp, letterSpacing = 3.sp)
                Spacer(Modifier.height(34.dp))
                ShellSection.entries.forEach { item ->
                    Surface(
                        Modifier.fillMaxWidth().padding(vertical = 5.dp).clickable { section = item }.focusable(),
                        color = if (section == item) Color(0xFF1E3540) else Color.Transparent,
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Row(
                            Modifier.padding(horizontal = 15.dp, vertical = 13.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(13.dp)
                        ) {
                            Text(item.symbol, color = Color(0xFF8BE9D3), fontSize = 22.sp)
                            Text(item.label, color = Color.White, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
                Spacer(Modifier.weight(1f))
                Surface(Modifier.fillMaxWidth(), color = Color(0xFF141B28), shape = RoundedCornerShape(18.dp)) {
                    Column(Modifier.padding(14.dp)) {
                        Text("PS4 SYSTEM", color = Color(0xFF8BE9D3), fontSize = 11.sp)
                        Text("Android API " + profile.androidApi, color = Color.White, fontSize = 14.sp)
                        Text(apps.size.toString() + " uygulama bulundu", color = Color(0xFF9AA8BC), fontSize = 12.sp)
                    }
                }
            }

            Column(Modifier.weight(1f).fillMaxHeight()) {
                Row(Modifier.fillMaxWidth().height(52.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(section.label, color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.weight(1f))
                    TextButton(onClick = onOpenSettings) { Text("Sistem ayarları") }
                }
                Spacer(Modifier.height(18.dp))
                when (section) {
                    ShellSection.HOME -> {
                        Column(Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(18.dp)) {
                            Card(
                                Modifier.fillMaxWidth().height(190.dp),
                                colors = CardDefaults.cardColors(containerColor = Color(0xFF172A35)),
                                shape = RoundedCornerShape(26.dp)
                            ) {
                                Row(
                                    Modifier.fillMaxSize().padding(26.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(Modifier.weight(1f)) {
                                        Text("Büyük ekran. Tablet özgürlüğü.", color = Color.White, fontSize = 29.sp, fontWeight = FontWeight.Bold)
                                        Spacer(Modifier.height(8.dp))
                                        Text("DualShock 4, klavye ve fare ile kullanıma göre tasarlandı.", color = Color(0xFFB9C9D0), fontSize = 15.sp)
                                        Spacer(Modifier.height(17.dp))
                                        Button(onClick = { section = ShellSection.APPS }) { Text("Uygulamaları aç") }
                                    }
                                    Box(
                                        Modifier.size(116.dp).background(Color(0xFF244C55), RoundedCornerShape(34.dp)),
                                        contentAlignment = Alignment.Center
                                    ) {
                                        Text("A", color = Color(0xFF8BE9D3), fontSize = 68.sp, fontWeight = FontWeight.Black)
                                    }
                                }
                            }
                            Text("Hızlı erişim", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.SemiBold)
                            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                                QuickCard(Modifier.weight(1f), "◉", "Wi-Fi ve ağ", "Bağlantı seçenekleri", onOpenWifi)
                                QuickCard(Modifier.weight(1f), "ᛒ", "Bluetooth", "Cihaz eşleştir", onOpenBluetooth)
                                QuickCard(Modifier.weight(1f), "⚙", "Ayarlar", "Android sistem ayarları", onOpenSettings)
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("Uygulamalar", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.SemiBold)
                                Spacer(Modifier.weight(1f))
                                TextButton(onClick = { section = ShellSection.APPS }) { Text("Tümünü gör") }
                            }
                            if (apps.isEmpty()) {
                                Text("Başlatılabilir uygulama bulunamadı.", color = Color(0xFFB7C0D0))
                            } else {
                                LazyRow(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                                    items(apps.take(7), key = { it.packageName }) { app ->
                                        AppCard(app, true) { onLaunchApp(app.packageName) }
                                    }
                                }
                            }
                        }
                    }
                    ShellSection.APPS -> {
                        Column(Modifier.fillMaxSize()) {
                            OutlinedTextField(
                                value = search,
                                onValueChange = { search = it },
                                modifier = Modifier.fillMaxWidth(0.55f).padding(bottom = 16.dp),
                                singleLine = true,
                                label = { Text("Uygulama ara") },
                                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search)
                            )
                            if (visibleApps.isEmpty()) {
                                Text("Aramana uygun uygulama bulunamadı.", color = Color(0xFFB7C0D0))
                            } else {
                                LazyVerticalGrid(
                                    columns = GridCells.Adaptive(minSize = 142.dp),
                                    contentPadding = PaddingValues(bottom = 28.dp),
                                    horizontalArrangement = Arrangement.spacedBy(14.dp),
                                    verticalArrangement = Arrangement.spacedBy(14.dp)
                                ) {
                                    items(visibleApps, key = { it.packageName }) { app ->
                                        AppCard(app, false) { onLaunchApp(app.packageName) }
                                    }
                                }
                            }
                        }
                    }
                    ShellSection.SETTINGS -> {
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            Text("Bağlantı ve sistem kontrolleri", color = Color(0xFFB7C0D0))
                            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                                QuickCard(Modifier.weight(1f), "◉", "İnternet", "Wi-Fi ve ağ paneli", onOpenWifi)
                                QuickCard(Modifier.weight(1f), "ᛒ", "Bluetooth", "Bluetooth paneli", onOpenBluetooth)
                                QuickCard(Modifier.weight(1f), "⚙", "Tüm ayarlar", "Android ayarlarını aç", onOpenSettings)
                            }
                            Text(
                                "Bu ilk katman mevcut Android ayar panellerini açar. Bildirim merkezi, hızlı ayarlar ve dosya yöneticisi henüz sistem düzeyinde değiştirilmedi.",
                                color = Color(0xFF9AA8BC)
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun QuickCard(
    modifier: Modifier,
    symbol: String,
    title: String,
    detail: String,
    onClick: () -> Unit
) {
    Card(
        modifier.height(112.dp).clickable(onClick = onClick).focusable(),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF141B28)),
        shape = RoundedCornerShape(20.dp)
    ) {
        Column(Modifier.fillMaxSize().padding(16.dp), verticalArrangement = Arrangement.Center) {
            Text(symbol, color = Color(0xFF8BE9D3), fontSize = 22.sp)
            Spacer(Modifier.height(5.dp))
            Text(title, color = Color.White, fontWeight = FontWeight.SemiBold)
            Text(detail, color = Color(0xFF9AA8BC), fontSize = 12.sp)
        }
    }
}

@Composable
private fun AppCard(app: TabletApp, compact: Boolean, onClick: () -> Unit) {
    Card(
        Modifier.width(if (compact) 126.dp else 150.dp)
            .height(if (compact) 116.dp else 142.dp)
            .clickable(onClick = onClick).focusable(),
        colors = CardDefaults.cardColors(containerColor = Color(0xFF141B28)),
        shape = RoundedCornerShape(20.dp)
    ) {
        Column(
            Modifier.fillMaxSize().padding(12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Image(app.icon, contentDescription = app.label, Modifier.size(if (compact) 46.dp else 54.dp))
            Spacer(Modifier.height(9.dp))
            Text(app.label, color = Color(0xFFE8ECF4), fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}
