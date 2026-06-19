package ua.autonexis.mobile

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class AlertLifecyclePresentationTest {
    @Test
    fun groupsAlertsByLifecycleStatusAndKeepsUnknownStatuses() {
        val groups = AlertLifecyclePresentation.group(
            listOf(
                alert("active-1", "active"),
                alert("cleared-1", "cleared"),
                alert("resolved-1", "resolved"),
                alert("future-1", "archived"),
            ),
        )

        assertEquals(listOf("active-1"), groups.active.map { it.id })
        assertEquals(listOf("cleared-1"), groups.cleared.map { it.id })
        assertEquals(listOf("resolved-1"), groups.resolved.map { it.id })
        assertEquals(listOf("future-1"), groups.historicalOther.map { it.id })
    }

    @Test
    fun recommendsInspectionForNormalTelemetryWithClearedCriticalIncident() {
        val older = alert(
            id = "older",
            status = "cleared",
            severity = "critical",
            clearedAt = "2026-06-18T10:00:00Z",
        )
        val newer = alert(
            id = "newer",
            status = "cleared",
            severity = "critical",
            clearedAt = "2026-06-18T11:00:00Z",
        )

        val selected = AlertLifecyclePresentation
            .latestClearedCriticalWhenInspectionRecommended("normal", listOf(older, newer))

        assertEquals("newer", selected?.id)
    }

    @Test
    fun doesNotRecommendInspectionWhenAnActiveConditionExists() {
        val selected = AlertLifecyclePresentation
            .latestClearedCriticalWhenInspectionRecommended(
                "normal",
                listOf(
                    alert("active-1", "active", severity = "warning"),
                    alert("cleared-1", "cleared", severity = "critical"),
                ),
            )

        assertNull(selected)
    }

    @Test
    fun formatsReadableParameterAndTimestamp() {
        assertEquals(
            "Engine temperature",
            AlertLifecyclePresentation.readableParameter("engine_temperature"),
        )
        assertEquals(
            "2026-06-18 10:15:30",
            AlertLifecyclePresentation.displayTimestamp("2026-06-18T10:15:30Z"),
        )
        assertEquals("n/a", AlertLifecyclePresentation.displayTimestamp(null))
    }

    @Test
    fun warningOrCriticalUsesMaximumOrCurrentSeverity() {
        assertEquals(
            true,
            AlertLifecyclePresentation.isWarningOrCritical(
                alert("cleared-critical", "cleared", severity = "critical", currentSeverity = null),
            ),
        )
        assertEquals(
            true,
            AlertLifecyclePresentation.isWarningOrCritical(
                alert("active-warning", "active", severity = "critical", currentSeverity = "warning"),
            ),
        )
        assertEquals(
            false,
            AlertLifecyclePresentation.isWarningOrCritical(
                alert("other", "resolved", severity = "info", currentSeverity = null),
            ),
        )
    }

    private fun alert(
        id: String,
        status: String,
        severity: String = "warning",
        currentSeverity: String? = severity,
        clearedAt: String? = null,
    ): Alert {
        return Alert(
            id = id,
            type = "engine_temperature",
            severity = severity,
            currentSeverity = currentSeverity,
            status = status,
            occurrenceCount = 2,
            recoveryStreak = 0,
            lastTriggeredAt = "2026-06-18T09:00:00Z",
            message = "Engine temperature exceeded a threshold.",
            recommendation = "Inspect the cooling system.",
            createdAt = "2026-06-18T08:00:00Z",
            clearedAt = clearedAt,
            resolvedAt = null,
        )
    }
}
