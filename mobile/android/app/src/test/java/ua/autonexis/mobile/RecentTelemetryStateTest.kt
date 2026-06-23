package ua.autonexis.mobile

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue
import ua.autonexis.mobile.ui.telemetry.RecentTelemetryPresentation
import ua.autonexis.mobile.ui.telemetry.RecentTelemetryViewModel

class RecentTelemetryStateTest {
    @Test
    fun initialLoadingSuccessAndErrorStatesAreExplicit() {
        val viewModel = RecentTelemetryViewModel()

        viewModel.showInitialLoading("vehicle-1", "Toyota Corolla")
        assertTrue(viewModel.uiState.isLoading)
        assertEquals("vehicle-1", viewModel.uiState.vehicleId)
        assertEquals("Toyota Corolla", viewModel.uiState.vehicleLabel)
        assertEquals("Loading recent telemetry...", viewModel.uiState.message)

        viewModel.showTelemetry(records = listOf(record(measuredAt = "2026-06-18T10:00:00Z")))
        assertFalse(viewModel.uiState.isLoading)
        assertFalse(viewModel.uiState.isError)
        assertEquals(1, viewModel.uiState.records.size)

        viewModel.failInitialLoad("vehicle-2", "Honda Civic", "Could not load telemetry.")
        assertFalse(viewModel.uiState.isLoading)
        assertTrue(viewModel.uiState.isError)
        assertEquals("vehicle-2", viewModel.uiState.vehicleId)
        assertEquals("Honda Civic", viewModel.uiState.vehicleLabel)
        assertTrue(viewModel.uiState.records.isEmpty())
    }

    @Test
    fun telemetryRecordsAreSortedNewestFirst() {
        val ordered = RecentTelemetryPresentation.newestFirst(
            listOf(
                record(measuredAt = "2026-06-18T09:00:00Z", rpm = 900),
                record(measuredAt = "2026-06-18T11:00:00Z", rpm = 1100),
                record(measuredAt = "2026-06-18T10:00:00Z", rpm = 1000),
            ),
        )

        assertEquals(listOf(1100, 1000, 900), ordered.map { it.rpm })
    }

    @Test
    fun refreshLocksWhileInProgress() {
        val viewModel = RecentTelemetryViewModel()
        viewModel.showTelemetry(
            vehicleId = "vehicle-1",
            vehicleLabel = "Toyota Corolla",
            records = listOf(record()),
        )

        assertTrue(viewModel.startRefresh())
        assertFalse(viewModel.startRefresh())
        assertTrue(viewModel.uiState.isRefreshing)
    }

    @Test
    fun refreshSuccessReplacesRecordsAndSortsThem() {
        val viewModel = RecentTelemetryViewModel()
        viewModel.showTelemetry(records = listOf(record(measuredAt = "2026-06-18T09:00:00Z", rpm = 900)))

        assertTrue(viewModel.startRefresh())
        viewModel.finishRefresh(
            listOf(
                record(measuredAt = "2026-06-18T10:00:00Z", rpm = 1000),
                record(measuredAt = "2026-06-18T12:00:00Z", rpm = 1200),
            ),
        )

        assertFalse(viewModel.uiState.isRefreshing)
        assertEquals(listOf(1200, 1000), viewModel.uiState.records.map { it.rpm })
    }

    @Test
    fun refreshFailurePreservesExistingRecords() {
        val viewModel = RecentTelemetryViewModel()
        val existing = record(measuredAt = "2026-06-18T09:00:00Z", rpm = 900)
        viewModel.showTelemetry(records = listOf(existing))

        assertTrue(viewModel.startRefresh())
        viewModel.failRefresh("Network unavailable.")

        assertFalse(viewModel.uiState.isRefreshing)
        assertTrue(viewModel.uiState.isError)
        assertEquals("Network unavailable.", viewModel.uiState.message)
        assertEquals(listOf(existing), viewModel.uiState.records)
    }

    @Test
    fun emptyRecordsAreRepresentedAsSuccessfulEmptyState() {
        val viewModel = RecentTelemetryViewModel()

        viewModel.showTelemetry(vehicleId = "vehicle-1", vehicleLabel = "Toyota Corolla", records = emptyList())

        assertFalse(viewModel.uiState.isLoading)
        assertFalse(viewModel.uiState.isError)
        assertTrue(viewModel.uiState.records.isEmpty())
    }

    @Test
    fun metricFormattingReusesVehicleDetailsFormatting() {
        val metrics = RecentTelemetryPresentation.metrics(
            record(
                engineTemperature = 81.24,
                batteryVoltage = 13.65,
                vibrationLevel = 1.35,
                rpm = 2080,
                speed = 58,
                fuelLevel = 69.44,
            ),
        )

        assertEquals("81.2 \u00B0C", metrics.first { it.first == "Engine temperature" }.second)
        assertEquals("13.7 V", metrics.first { it.first == "Battery voltage" }.second)
        assertEquals("1.4", metrics.first { it.first == "Vibration level" }.second)
        assertEquals("2080", metrics.first { it.first == "RPM" }.second)
        assertEquals("58 km/h", metrics.first { it.first == "Speed" }.second)
        assertEquals("69.4 %", metrics.first { it.first == "Fuel level" }.second)
    }

    @Test
    fun stateRecoversAfterFailedRefresh() {
        val viewModel = RecentTelemetryViewModel()
        viewModel.showTelemetry(records = listOf(record(measuredAt = "2026-06-18T09:00:00Z", rpm = 900)))

        assertTrue(viewModel.startRefresh())
        viewModel.failRefresh("Temporary failure.")
        assertTrue(viewModel.uiState.isError)

        assertTrue(viewModel.startRefresh())
        viewModel.finishRefresh(listOf(record(measuredAt = "2026-06-18T12:00:00Z", rpm = 1200)))

        assertFalse(viewModel.uiState.isError)
        assertEquals(listOf(1200), viewModel.uiState.records.map { it.rpm })
    }

    private fun record(
        measuredAt: String = "2026-06-18T10:00:00Z",
        engineTemperature: Double = 89.9,
        batteryVoltage: Double = 13.7,
        vibrationLevel: Double = 1.4,
        rpm: Int = 2280,
        speed: Int = 58,
        fuelLevel: Double = 69.4,
    ): TelemetryRecord {
        return TelemetryRecord(
            measuredAt = measuredAt,
            engineTemperature = engineTemperature,
            batteryVoltage = batteryVoltage,
            vibrationLevel = vibrationLevel,
            rpm = rpm,
            speed = speed,
            fuelLevel = fuelLevel,
        )
    }
}
