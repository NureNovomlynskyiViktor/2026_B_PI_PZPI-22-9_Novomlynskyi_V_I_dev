package ua.autonexis.mobile.ui.telemetry

import ua.autonexis.mobile.AlertLifecyclePresentation
import ua.autonexis.mobile.TelemetryRecord
import ua.autonexis.mobile.ui.vehicle.VehicleDetailsPresentation

internal object RecentTelemetryPresentation {
    fun newestFirst(records: List<TelemetryRecord>): List<TelemetryRecord> {
        return records.sortedByDescending { it.measuredAt }
    }

    fun measuredAtLabel(record: TelemetryRecord): String {
        return AlertLifecyclePresentation.displayTimestamp(record.measuredAt)
    }

    fun metrics(record: TelemetryRecord): List<Pair<String, String>> {
        return VehicleDetailsPresentation.telemetryMetrics(record)
    }
}
