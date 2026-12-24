package com.apex.tablet

data class DeviceProfile(
    val androidApi: Int,
    val supportedAbis: Set<String>,
    val totalRamMb: Long,
    /** Android GLES encoding, for example 0x00030002 for OpenGL ES 3.2. */
    val openGlesVersion: Int,
    /** Null means Vulkan capability has not yet been reliably probed. */
    val vulkanVersion: Int?,
    val features: Set<String>
)

data class AppRequirements(
    val acceptedAbis: Set<String> = emptySet(),
    val minAndroidApi: Int = 1,
    val minRamMb: Long = 0,
    val minOpenGlesVersion: Int = 0,
    val minVulkanVersion: Int = 0,
    val requiredFeatures: Set<String> = emptySet(),
    val runtimeVerdict: RuntimeVerdict = RuntimeVerdict.UNVERIFIED
)

enum class RuntimeVerdict {
    VERIFIED_COMPATIBLE,
    VERIFIED_INCOMPATIBLE,
    UNVERIFIED
}

enum class CompatibilityStatus {
    COMPATIBLE,
    INCOMPATIBLE,
    UNKNOWN
}

data class CompatibilityResult(
    val status: CompatibilityStatus,
    val reasons: List<String>
)

/**
 * Conservative app/device compatibility evaluation.
 * Unknown Vulkan or runtime results are never silently treated as compatible.
 */
fun evaluateCompatibility(
    device: DeviceProfile,
    requirements: AppRequirements
): CompatibilityResult {
    val failures = mutableListOf<String>()
    val unknowns = mutableListOf<String>()

    if (requirements.acceptedAbis.isNotEmpty() &&
        device.supportedAbis.none { it in requirements.acceptedAbis }
    ) {
        failures += "Desteklenen işlemci mimarisi bulunamadı."
    }
    if (device.androidApi < requirements.minAndroidApi) {
        failures += "Uygulama daha yeni bir Android sürümü gerektiriyor."
    }
    if (device.totalRamMb < requirements.minRamMb) {
        failures += "Yeterli RAM bulunmuyor."
    }
    if (device.openGlesVersion < requirements.minOpenGlesVersion) {
        failures += "Gerekli OpenGL ES sürümü desteklenmiyor."
    }
    if (requirements.minVulkanVersion > 0) {
        when (val installed = device.vulkanVersion) {
            null -> unknowns += "Vulkan desteği henüz doğrulanmadı."
            else -> if (installed < requirements.minVulkanVersion) {
                failures += "Gerekli Vulkan sürümü desteklenmiyor."
            }
        }
    }

    val missingFeatures = requirements.requiredFeatures - device.features
    if (missingFeatures.isNotEmpty()) {
        failures += "Gerekli cihaz özellikleri eksik: " + missingFeatures.sorted().joinToString()
    }

    when (requirements.runtimeVerdict) {
        RuntimeVerdict.VERIFIED_COMPATIBLE -> Unit
        RuntimeVerdict.VERIFIED_INCOMPATIBLE ->
            failures += "Uygulamanın bu çalışma zamanında çalışmadığı doğrulandı."
        RuntimeVerdict.UNVERIFIED ->
            unknowns += "Uygulamanın gerçek çalışma zamanı uyumluluğu henüz test edilmedi."
    }

    return when {
        failures.isNotEmpty() ->
            CompatibilityResult(CompatibilityStatus.INCOMPATIBLE, failures + unknowns)
        unknowns.isNotEmpty() ->
            CompatibilityResult(CompatibilityStatus.UNKNOWN, unknowns)
        else ->
            CompatibilityResult(CompatibilityStatus.COMPATIBLE, listOf("Gereksinimler karşılandı."))
    }
}
