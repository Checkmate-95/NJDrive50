package com.njdrive50.app

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Test

class DriveRouteReaderTest {

    @Test
    fun emptySingleAndShortRoutesKeepAllAvailablePoints() {
        assertArrayEquals(
            intArrayOf(),
            DriveRouteReader.sampleIndices(0, 10)
        )

        assertArrayEquals(
            intArrayOf(0),
            DriveRouteReader.sampleIndices(1, 10)
        )

        assertArrayEquals(
            intArrayOf(0, 1, 2, 3, 4),
            DriveRouteReader.sampleIndices(5, 5)
        )
    }

    @Test
    fun sampledRoutePreservesEndpointsAndRequestedLimit() {
        assertArrayEquals(
            intArrayOf(0, 3, 6, 9),
            DriveRouteReader.sampleIndices(10, 4)
        )

        assertArrayEquals(
            intArrayOf(0, 9),
            DriveRouteReader.sampleIndices(10, 2)
        )
    }

    @Test
    fun everySampledRouteIsStrictlyIncreasingWithEndpointsAndExactSize() {
        // Every limit below the count takes the sampling branch.
        for (count in 3..300) {
            for (limit in 2 until minOf(count, 60)) {
                val indices = DriveRouteReader.sampleIndices(count, limit)

                assertEquals(limit, indices.size)
                assertEquals(0, indices.first())
                assertEquals(count - 1, indices.last())

                for (index in 1 until indices.size) {
                    assertTrue(indices[index] > indices[index - 1])
                }
            }
        }
    }

    @Test
    fun veryLargeRoutesRemainBoundedOrderedAndOverflowSafe() {
        val count = Int.MAX_VALUE
        val limit = DriveRouteReader.HARD_MAX_POINTS
        val indices = DriveRouteReader.sampleIndices(count, limit)

        assertEquals(limit, indices.size)
        assertEquals(0, indices.first())
        assertEquals(count - 1, indices.last())

        for (index in 1 until indices.size) {
            assertTrue(indices[index] > indices[index - 1])
            assertTrue(indices[index] < count)
        }
    }

    @Test
    fun invalidCountsAndLimitsAreRejected() {
        val invalidInputs = listOf(
            -1 to 2,
            10 to 0,
            10 to 1,
            10 to (DriveRouteReader.HARD_MAX_POINTS + 1)
        )

        for ((count, limit) in invalidInputs) {
            try {
                DriveRouteReader.sampleIndices(count, limit)

                fail("Expected invalid sampling input to be rejected.")
            } catch (ignored: IllegalArgumentException) {
                // Invalid requests must not produce a route preview.
            }
        }
    }
}