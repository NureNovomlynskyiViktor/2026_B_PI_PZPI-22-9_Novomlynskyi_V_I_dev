package ua.autonexis.mobile

import java.time.Instant
import java.time.LocalDateTime
import java.time.OffsetDateTime
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter

data class AlertLifecycleGroups(
    val active: List<Alert>,
    val cleared: List<Alert>,
    val resolved: List<Alert>,
    val historicalOther: List<Alert>,
)

object AlertLifecyclePresentation {
    private val openServiceRequestStatuses = setOf("pending", "assigned", "in_progress")
    private val timestampFormatter = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss")

    fun group(alerts: List<Alert>): AlertLifecycleGroups {
        return AlertLifecycleGroups(
            active = alerts.filter { it.status.equals("active", ignoreCase = true) },
            cleared = alerts.filter { it.status.equals("cleared", ignoreCase = true) },
            resolved = alerts.filter { it.status.equals("resolved", ignoreCase = true) },
            historicalOther = alerts.filterNot { alert ->
                alert.status.equals("active", ignoreCase = true) ||
                    alert.status.equals("cleared", ignoreCase = true) ||
                    alert.status.equals("resolved", ignoreCase = true)
            },
        )
    }

    fun readableParameter(type: String): String {
        return when (type) {
            "engine_temperature" -> "Engine temperature"
            "battery_voltage" -> "Battery voltage"
            "vibration_level" -> "Vibration level"
            "rpm" -> "RPM"
            "speed" -> "Speed"
            "fuel_level" -> "Fuel level"
            else -> type
                .replace('_', ' ')
                .trim()
                .replaceFirstChar { char ->
                    if (char.isLowerCase()) char.titlecase() else char.toString()
                }
                .ifBlank { "Vehicle condition" }
        }
    }

    fun displayTimestamp(value: String?): String {
        if (value.isNullOrBlank()) {
            return "n/a"
        }

        val trimmed = value.trim()
        return runCatching {
            Instant.parse(trimmed).atOffset(ZoneOffset.UTC).format(timestampFormatter)
        }.getOrNull()
            ?: runCatching {
                OffsetDateTime.parse(trimmed).toInstant().atOffset(ZoneOffset.UTC).format(timestampFormatter)
            }.getOrNull()
            ?: runCatching {
                LocalDateTime.parse(trimmed).format(timestampFormatter)
            }.getOrNull()
            ?: trimmed
                .replace('T', ' ')
                .removeSuffix("Z")
                .substringBeforeLast('.', trimmed.replace('T', ' ').removeSuffix("Z"))
    }

    fun isWarningOrCritical(alert: Alert): Boolean {
        return alert.severity.equals("warning", ignoreCase = true) ||
            alert.severity.equals("critical", ignoreCase = true) ||
            alert.currentSeverity.equals("warning", ignoreCase = true) ||
            alert.currentSeverity.equals("critical", ignoreCase = true)
    }

    fun ownerCanResolveAlert(alert: Alert): Boolean {
        return false
    }

    fun openLinkedServiceRequest(alert: Alert, requests: List<ServiceRequest>): ServiceRequest? {
        return requests.firstOrNull { request ->
            request.sourceAlertId == alert.id &&
                openServiceRequestStatuses.any { status ->
                    request.status.equals(status, ignoreCase = true)
                }
        }
    }

    fun linkedResolutionServiceRequest(
        alert: Alert,
        requests: List<ServiceRequest>,
    ): ServiceRequest? {
        val requestId = alert.resolutionServiceRequestId ?: return null
        return requests.firstOrNull { request -> request.id == requestId }
    }

    fun resolvedHistoryLabel(alert: Alert): String {
        return if (alert.resolvedByUserId.isNullOrBlank()) {
            "Legacy/manual incident history"
        } else {
            "Resolved by technical specialist"
        }
    }

    fun latestClearedCriticalWhenInspectionRecommended(
        overallStatus: String,
        alerts: List<Alert>,
    ): Alert? {
        val groups = group(alerts)
        if (!overallStatus.equals("normal", ignoreCase = true) || groups.active.isNotEmpty()) {
            return null
        }

        return groups.cleared
            .filter { it.severity.equals("critical", ignoreCase = true) }
            .maxByOrNull { it.clearedAt ?: it.lastTriggeredAt ?: it.createdAt }
    }
}
