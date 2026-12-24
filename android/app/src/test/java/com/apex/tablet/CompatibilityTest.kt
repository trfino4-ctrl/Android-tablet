package com.apex.tablet

import org.junit.Assert.assertEquals
import org.junit.Test

class CompatibilityTest {
    private val ps4LikeDevice = DeviceProfile(
        androidApi = 33,
        supportedAbis = setOf("x86_64", "x86"),
        totalRamMb = 8192,
        openGlesVersion = 0x00030002,
        vulkanVersion = null,
        features = setOf("android.hardware.wifi", "android.hardware.bluetooth")
    )

    @Test
    fun rejectsAnUnsupportedAbi() {
        val result = evaluateCompatibility(
            ps4LikeDevice,
            AppRequirements(acceptedAbis = setOf("arm64-v8a"), runtimeVerdict = RuntimeVerdict.VERIFIED_COMPATIBLE)
        )
        assertEquals(CompatibilityStatus.INCOMPATIBLE, result.status)
    }

    @Test
    fun rejectsAnAndroidApiThatIsTooOld() {
        val result = evaluateCompatibility(
            ps4LikeDevice,
            AppRequirements(minAndroidApi = 34, runtimeVerdict = RuntimeVerdict.VERIFIED_COMPATIBLE)
        )
        assertEquals(CompatibilityStatus.INCOMPATIBLE, result.status)
    }

    @Test
    fun marksAnUnprobedVulkanRequirementAsUnknown() {
        val result = evaluateCompatibility(
            ps4LikeDevice,
            AppRequirements(minVulkanVersion = 1, runtimeVerdict = RuntimeVerdict.VERIFIED_COMPATIBLE)
        )
        assertEquals(CompatibilityStatus.UNKNOWN, result.status)
        assertEquals(true, result.reasons.any { it.contains("Vulkan") })
    }

    @Test
    fun returnsCompatibleOnlyWhenEveryRequirementIsVerified() {
        val result = evaluateCompatibility(
            ps4LikeDevice,
            AppRequirements(
                acceptedAbis = setOf("x86_64", "arm64-v8a"),
                minAndroidApi = 29,
                minRamMb = 4096,
                minOpenGlesVersion = 0x00030000,
                requiredFeatures = setOf("android.hardware.wifi"),
                runtimeVerdict = RuntimeVerdict.VERIFIED_COMPATIBLE
            )
        )
        assertEquals(CompatibilityStatus.COMPATIBLE, result.status)
    }
}
