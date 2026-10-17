package com.njdrive50.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class DriveGpsHealthTest {
    @Test
    fun inactiveSubscriptionsDoNotWarnOrAcceptFixes() {
        val health = DriveGpsHealth()
        assertEquals(DriveGpsHealthStatus.INACTIVE, health.statusAt(100_000L))
        assertFalse(health.observeFix(99_000L, 100_000L))
        assertEquals(DriveGpsHealthStatus.INACTIVE, health.statusAt(200_000L))
    }

    @Test
    fun firstFixWarningBeginsAtTheGraceBoundary() {
        val health = DriveGpsHealth()
        health.start(1_000L)
        assertEquals(DriveGpsHealthStatus.WAITING, health.statusAt(60_999L))
        assertEquals(DriveGpsHealthStatus.FIRST_FIX_TIMEOUT, health.statusAt(61_000L))
    }

    @Test
    fun aFreshFixClearsTheFirstFixWarning() {
        val health = DriveGpsHealth()
        health.start(1_000L)
        assertEquals(DriveGpsHealthStatus.FIRST_FIX_TIMEOUT, health.statusAt(70_000L))
        assertTrue(health.observeFix(69_000L, 70_000L))
        assertEquals(DriveGpsHealthStatus.HEALTHY, health.statusAt(70_000L))
    }

    @Test
    fun staleWarningUsesMeasurementTimeAndClearsOnNewFreshEvidence() {
        val health = DriveGpsHealth()
        health.start(1_000L)
        health.observeFix(10_000L, 12_000L)
        assertEquals(DriveGpsHealthStatus.HEALTHY, health.statusAt(39_999L))
        assertEquals(DriveGpsHealthStatus.STALE, health.statusAt(40_000L))
        assertTrue(health.observeFix(40_000L, 40_000L))
        assertEquals(DriveGpsHealthStatus.HEALTHY, health.statusAt(40_000L))
    }

    @Test
    fun duplicateAndOlderCallbacksDoNotExtendFreshness() {
        val health = DriveGpsHealth()
        health.start(1_000L)
        health.observeFix(10_000L, 10_000L)
        assertFalse(health.observeFix(10_000L, 20_000L))
        assertFalse(health.observeFix(9_000L, 25_000L))
        assertEquals(DriveGpsHealthStatus.STALE, health.statusAt(40_000L))
    }

    @Test
    fun repeatedlyDeliveredOldFixesCannotSatisfyTheFirstFixWatchdog() {
        val health = DriveGpsHealth()
        health.start(100_000L)
        assertFalse(health.observeFix(1_000L, 110_000L))
        assertFalse(health.observeFix(2_000L, 130_000L))
        assertFalse(health.observeFix(130_000L, 160_000L))
        assertEquals(DriveGpsHealthStatus.FIRST_FIX_TIMEOUT, health.statusAt(160_000L))
    }

    @Test
    fun aRecentCachedFixAgesFromItsMeasurementRatherThanArrival() {
        val health = DriveGpsHealth()
        health.start(100_000L)
        assertTrue(health.observeFix(90_000L, 100_000L))
        assertEquals(DriveGpsHealthStatus.HEALTHY, health.statusAt(119_999L))
        assertEquals(DriveGpsHealthStatus.STALE, health.statusAt(120_000L))
    }

    @Test
    fun unknownAndFutureMeasurementTimesCannotClearAWarning() {
        val health = DriveGpsHealth()
        health.start(1_000L)
        health.observeFix(2_000L, 2_000L)
        for (fix in listOf(-1L, 0L, 40_001L, Long.MAX_VALUE)) {
            assertFalse(health.observeFix(fix, 40_000L))
        }
        assertEquals(DriveGpsHealthStatus.STALE, health.statusAt(40_000L))
    }

    @Test
    fun stoppingOrReplacingASubscriptionClearsItsEvidenceAndRestartsTheGracePeriod() {
        val health = DriveGpsHealth()
        health.start(1_000L)
        health.observeFix(2_000L, 2_000L)
        assertEquals(DriveGpsHealthStatus.STALE, health.statusAt(40_000L))
        health.clear()
        assertEquals(DriveGpsHealthStatus.INACTIVE, health.statusAt(100_000L))
        assertFalse(health.observeFix(100_000L, 100_000L))
        health.start(100_000L)
        assertEquals(DriveGpsHealthStatus.WAITING, health.statusAt(159_999L))
        assertEquals(DriveGpsHealthStatus.FIRST_FIX_TIMEOUT, health.statusAt(160_000L))
        health.start(200_000L)
        assertEquals(DriveGpsHealthStatus.WAITING, health.statusAt(200_000L))
    }

    @Test
    fun invalidWatchdogThresholdsAreRejected() {
        for ((first, stale) in listOf(0L to 1L, 1L to 0L, -1L to 1L, 1L to -1L)) {
            try {
                DriveGpsHealth(first, stale)
                fail("Expected invalid watchdog thresholds to be rejected.")
            } catch (_: IllegalArgumentException) {
                // Timing limits must be strictly positive.
            }
        }
    }
}
