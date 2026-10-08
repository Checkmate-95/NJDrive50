package com.njdrive50.app.db

import java.time.Instant
import java.util.Calendar
import java.util.Date
import java.util.TimeZone
import kotlin.math.abs
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test

class SolarEngineTest {

    private lateinit var originalTimeZone: TimeZone

    @Before
    fun setUp() {
        originalTimeZone = TimeZone.getDefault()
        TimeZone.setDefault(TimeZone.getTimeZone("America/New_York"))
    }

    @After
    fun tearDown() {
        TimeZone.setDefault(originalTimeZone)
    }

    private fun date(value: String): Date =
        Date.from(Instant.parse(value))

    private fun window(value: String): SolarWindow =
        SolarEngine.getSolarWindowForDate(40.0, -74.3, date(value))

    private fun assertNear(
        label: String,
        actual: Date?,
        expected: String
    ) {
        assertNotNull("$label must exist", actual)
        val differenceMs = abs(actual!!.time - date(expected).time)

        // The native algorithm and the TypeScript library may differ
        // slightly. A wrong calendar date exceeds this tolerance.
        assertTrue(
            "$label differs from the reference by ${differenceMs} ms",
            differenceMs <= 120_000L
        )
    }

    @Test
    fun summerSunsetUsesTheNextUtcDate() {
        val result = window("2026-06-21T16:00:00Z")

        // Reference values from the TypeScript engine you ran.
        assertNear(
            "June sunrise",
            result.sunrise,
            "2026-06-21T09:28:33.324Z"
        )
        assertNear(
            "June sunset",
            result.sunset,
            "2026-06-22T00:29:21.376Z"
        )
        assertTrue(result.sunset!!.after(result.sunrise!!))
    }

    @Test
    fun octoberWindowStillMatchesTheReference() {
        val result = window("2026-10-05T16:00:00Z")

        assertNear(
            "October sunrise",
            result.sunrise,
            "2026-10-05T10:57:31.029Z"
        )
        assertNear(
            "October sunset",
            result.sunset,
            "2026-10-05T22:32:57.449Z"
        )
    }

    @Test
    fun summerNoonIsCountedAsDaytime() {
        val split = SolarEngine.computeDayNightSplit(
            date("2026-06-21T16:00:00Z"),
            date("2026-06-21T17:00:00Z")
        ) { lookupDate ->
            SolarEngine.getSolarWindowForDate(40.0, -74.3, lookupDate)
        }

        assertEquals("solar", split.mode)
        assertEquals(1.0, split.dayHours, 0.000001)
        assertEquals(0.0, split.nightHours, 0.000001)
    }

    @Test
    fun eventsStayOnTheRequestedLocalDateAcrossBoundaries() {
        val dates = listOf(
            "2026-01-01T17:00:00Z",
            "2026-03-07T17:00:00Z",
            "2026-03-08T16:00:00Z",
            "2026-06-30T16:00:00Z",
            "2026-07-01T16:00:00Z",
            "2026-10-31T16:00:00Z",
            "2026-11-01T17:00:00Z",
            "2026-12-31T17:00:00Z"
        )

        for (value in dates) {
            val requested = Calendar.getInstance().apply {
                time = date(value)
            }
            val result = window(value)

            assertNotNull("$value sunrise", result.sunrise)
            assertNotNull("$value sunset", result.sunset)
            assertTrue(
                "$value sunset must follow sunrise",
                result.sunset!!.after(result.sunrise!!)
            )

            for (event in listOf(result.sunrise!!, result.sunset!!)) {
                val actual = Calendar.getInstance().apply {
                    time = event
                }

                for (field in listOf(
                    Calendar.YEAR,
                    Calendar.MONTH,
                    Calendar.DAY_OF_MONTH
                )) {
                    assertEquals(
                        "$value local calendar field $field",
                        requested.get(field),
                        actual.get(field)
                    )
                }
            }
        }
    }
}