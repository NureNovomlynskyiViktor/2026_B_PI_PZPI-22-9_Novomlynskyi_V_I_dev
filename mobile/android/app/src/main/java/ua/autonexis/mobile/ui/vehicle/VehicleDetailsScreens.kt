package ua.autonexis.mobile.ui.vehicle

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import ua.autonexis.mobile.Alert
import ua.autonexis.mobile.R
import ua.autonexis.mobile.AlertLifecyclePresentation
import ua.autonexis.mobile.AlertLifecycleGroups
import ua.autonexis.mobile.ServiceRequest
import ua.autonexis.mobile.ServiceRequestDefaults
import ua.autonexis.mobile.ServiceRequestDraft
import ua.autonexis.mobile.TelemetryRecord
import ua.autonexis.mobile.ThresholdRule
import ua.autonexis.mobile.VehicleStatus
import ua.autonexis.mobile.ui.owner.OwnerNavigationBar
import ua.autonexis.mobile.ui.owner.OwnerNavigationTab
import ua.autonexis.mobile.ui.theme.AutonexisColors
import ua.autonexis.mobile.ui.theme.AutonexisSpacing
import ua.autonexis.mobile.ui.theme.autonexisTopBarInsets

private enum class VehicleAlertSection {
    ACTIVE,
    CLEARED,
    RESOLVED,
    OTHER,
}

@Composable
internal fun VehicleDetailsRoot(
    state: VehicleDetailsUiState,
    notificationUnreadCount: Int,
    onBackToVehicles: () -> Unit,
    onRefresh: () -> Unit,
    onRequests: () -> Unit,
    onNotifications: () -> Unit,
    onAccount: () -> Unit,
    onRecentTelemetry: (String) -> Unit,
    onMaintenanceHistory: (String) -> Unit,
    onServiceRequests: (String) -> Unit,
    onCreateManualServiceRequest: (String, ServiceRequestDraft) -> Unit,
    onCreateServiceRequestForAlert: (String, ServiceRequestDraft) -> Unit,
    onShowResolvedHistory: () -> Unit,
    onBackToOverview: () -> Unit,
) {
    val data = state.data
    Scaffold(
        topBar = {
            VehicleTopBar(
                title = if (state.destination == VehicleDetailsDestination.RESOLVED_HISTORY) {
                    "Resolved incidents"
                } else {
                    data?.status?.vehicle?.let { "${it.brand} ${it.model}".trim() } ?: "Vehicle details"
                },
                isBusy = state.isLoading || state.isRefreshing,
                onBack = if (state.destination == VehicleDetailsDestination.RESOLVED_HISTORY) onBackToOverview else onBackToVehicles,
                onRefresh = onRefresh,
            )
        },
        bottomBar = {
            OwnerNavigationBar(
                selected = OwnerNavigationTab.VEHICLES,
                notificationUnreadCount = notificationUnreadCount,
                onVehicles = onBackToVehicles,
                onRequests = onRequests,
                onNotifications = onNotifications,
            onAccount = onAccount,
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            when {
                state.isLoading && data == null -> VehicleLoadingState(state.message ?: "Loading vehicle status...")
                state.isError && data == null -> VehicleInitialErrorState(
                    message = state.message ?: "Could not load vehicle details.",
                    onRetry = onRefresh,
                    onBack = onBackToVehicles,
                )
                data != null -> {
                    if (state.destination == VehicleDetailsDestination.RESOLVED_HISTORY) {
                        ResolvedHistoryContent(
                            data = data,
                            onBackToOverview = onBackToOverview,
                        )
                    } else {
                        VehicleDetailsContent(
                            state = state,
                            data = data,
                            onRecentTelemetry = onRecentTelemetry,
                            onMaintenanceHistory = onMaintenanceHistory,
                            onServiceRequests = onServiceRequests,
                            onCreateManualServiceRequest = onCreateManualServiceRequest,
                            onCreateServiceRequestForAlert = onCreateServiceRequestForAlert,
                            onShowResolvedHistory = onShowResolvedHistory,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun VehicleDetailsContent(
    state: VehicleDetailsUiState,
    data: VehicleDetailsData,
    onRecentTelemetry: (String) -> Unit,
    onMaintenanceHistory: (String) -> Unit,
    onServiceRequests: (String) -> Unit,
    onCreateManualServiceRequest: (String, ServiceRequestDraft) -> Unit,
    onCreateServiceRequestForAlert: (String, ServiceRequestDraft) -> Unit,
    onShowResolvedHistory: () -> Unit,
) {
    val status = data.status
    val vehicleId = status.vehicle.id
    val groups = AlertLifecyclePresentation.group(data.alerts)
    val inspectionAlert = AlertLifecyclePresentation.latestClearedCriticalWhenInspectionRecommended(
        status.overallStatus,
        data.alerts,
    )

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = AutonexisSpacing.lg,
            top = AutonexisSpacing.lg,
            end = AutonexisSpacing.lg,
            bottom = 96.dp,
        ),
        verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
    ) {
        item { VehicleSummaryHeroCard(status) }
        if (!state.message.isNullOrBlank()) {
            item { StateMessage(state.message, state.isError) }
        }
        if (state.isRefreshing) {
            item { InlineProgress("Refreshing status...") }
        }
        inspectionAlert?.let { alert ->
            item { InspectionRecommendedBanner(alert) }
        }
        item { LatestTelemetryCard(status.latestTelemetry, onRecentTelemetry = { onRecentTelemetry(vehicleId) }) }
        item { AssignedDeviceCard(status) }
        item {
            LegacyActionsCard(
                onRecentTelemetry = { onRecentTelemetry(vehicleId) },
                onMaintenanceHistory = { onMaintenanceHistory(vehicleId) },
                onServiceRequests = { onServiceRequests(vehicleId) },
                onCreateManualServiceRequest = {
                    onCreateManualServiceRequest(
                        vehicleId,
                        ServiceRequestDraft(title = "", description = "", priority = "normal"),
                    )
                },
            )
        }
        item {
            AlertSectionCard(
                title = "Active conditions",
                description = "Condition is currently detected.",
                alerts = groups.active,
                emptyMessage = "No active conditions. The vehicle is currently within configured monitoring limits.",
                section = VehicleAlertSection.ACTIVE,
                serviceRequests = data.serviceRequests,
                vehicleId = vehicleId,
                onCreateServiceRequestForAlert = onCreateServiceRequestForAlert,
            )
        }
        item {
            AlertSectionCard(
                title = "Cleared - awaiting inspection",
                description = "Telemetry has stabilized, but the root cause is not confirmed repaired. Technical specialist confirmation is required.",
                alerts = groups.cleared,
                emptyMessage = "No cleared incidents are awaiting inspection.",
                section = VehicleAlertSection.CLEARED,
                serviceRequests = data.serviceRequests,
                vehicleId = vehicleId,
                onCreateServiceRequestForAlert = onCreateServiceRequestForAlert,
            )
        }
        item {
            ResolvedOverviewCard(
                resolvedAlerts = groups.resolved,
                onShowResolvedHistory = onShowResolvedHistory,
            )
        }
        if (groups.historicalOther.isNotEmpty()) {
            item {
                AlertSectionCard(
                    title = "Other incidents",
                    description = "Historical incidents with a newer lifecycle status.",
                    alerts = groups.historicalOther,
                    emptyMessage = "No other incidents are recorded for this vehicle.",
                    section = VehicleAlertSection.OTHER,
                    serviceRequests = data.serviceRequests,
                    vehicleId = vehicleId,
                    onCreateServiceRequestForAlert = onCreateServiceRequestForAlert,
                )
            }
        }
        item { ThresholdsCard(data.thresholds) }
    }
}

@Composable
private fun VehicleTopBar(title: String, isBusy: Boolean, onBack: () -> Unit, onRefresh: () -> Unit) {
    Surface(modifier = Modifier.autonexisTopBarInsets(), color = MaterialTheme.colorScheme.surface, shadowElevation = 3.dp) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = AutonexisSpacing.lg, vertical = AutonexisSpacing.md),
            horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TextButton(onClick = onBack, enabled = !isBusy) { Text("Back") }
            Text(
                text = title,
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            TextButton(onClick = onRefresh, enabled = !isBusy) { Text("Refresh") }
        }
    }
}

@Composable
private fun VehicleSummaryHeroCard(status: VehicleStatus) {
    val vehicle = status.vehicle
    val label = VehicleDetailsPresentation.statusLabel(status.overallStatus)
    val tone = statusTone(label)
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Column(
            modifier = Modifier.padding(AutonexisSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .size(52.dp)
                        .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.16f), RoundedCornerShape(16.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_owner_vehicle),
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.size(30.dp),
                    )
                }
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs),
                ) {
                    Text(
                        text = "${vehicle.brand} ${vehicle.model}".trim().ifBlank { "Vehicle" },
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                    VehicleDetailsPresentation.vehicleMetadata(
                        vehicle.year,
                        vehicle.licensePlate,
                    )?.let { details ->
                        Text(details, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(tone.copy(alpha = 0.12f), RoundedCornerShape(14.dp))
                    .padding(AutonexisSpacing.md),
                verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs),
            ) {
                Text("Overall technical status", style = MaterialTheme.typography.labelLarge)
                Text(
                    text = label,
                    color = tone,
                    style = MaterialTheme.typography.headlineSmall,
                    fontWeight = FontWeight.Bold,
                )
                VehicleDetailsPresentation.statusDescription(status.overallStatus)?.let { description ->
                    Text(description, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

@Composable
private fun InspectionRecommendedBanner(alert: Alert) {
    Card(colors = CardDefaults.cardColors(containerColor = AutonexisColors.Amber.copy(alpha = 0.12f))) {
        Column(
            modifier = Modifier.padding(AutonexisSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs),
        ) {
            Text(
                text = "Current telemetry is normal, but inspection is still recommended.",
                color = MaterialTheme.colorScheme.onSurface,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
            Text("Incident: ${AlertLifecyclePresentation.readableParameter(alert.type)}")
            Text("Occurrences: ${alert.occurrenceCount}")
            Text("Last triggered: ${AlertLifecyclePresentation.displayTimestamp(alert.lastTriggeredAt)}")
            Text("Cleared: ${AlertLifecyclePresentation.displayTimestamp(alert.clearedAt)}")
        }
    }
}

@Composable
private fun LatestTelemetryCard(telemetry: TelemetryRecord?, onRecentTelemetry: () -> Unit) {
    InfoCard {
        SectionHeader("Latest telemetry")
        if (telemetry == null) {
            EmptyText("No latest telemetry yet. Start the simulator or wait for the device to send its first record.")
        } else {
            Text(
                text = "Measured at: ${AlertLifecyclePresentation.displayTimestamp(telemetry.measuredAt)}",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            VehicleDetailsPresentation.telemetryMetrics(telemetry).chunked(2).forEach { row ->
                Row(horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm)) {
                    row.forEach { metric ->
                        MetricTile(metric.first, metric.second, modifier = Modifier.weight(1f))
                    }
                    if (row.size == 1) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }
        Button(
            onClick = onRecentTelemetry,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
        ) { Text("View recent telemetry") }
    }
}

@Composable
private fun AssignedDeviceCard(status: VehicleStatus) {
    InfoCard {
        SectionHeader("Assigned device")
        val device = status.device
        if (device == null) {
            EmptyText("No monitoring device is assigned.")
        } else {
            Text(device.name ?: "Unnamed device", fontWeight = FontWeight.Bold)
            DetailLine("Device UID", device.deviceUid)
            DetailLine("Status", device.status)
            DetailLine("Last seen", device.lastSeenAt ?: "n/a")
        }
    }
}

@Composable
private fun LegacyActionsCard(
    onRecentTelemetry: () -> Unit,
    onMaintenanceHistory: () -> Unit,
    onServiceRequests: () -> Unit,
    onCreateManualServiceRequest: () -> Unit,
) {
    InfoCard {
        SectionHeader("Vehicle actions")
        ActionButton("View recent telemetry", onRecentTelemetry)
        ActionButton("Maintenance history", onMaintenanceHistory)
        ActionButton("Service requests", onServiceRequests)
        ActionButton("Create manual service request", onCreateManualServiceRequest)
    }
}

@Composable
private fun ResolvedOverviewCard(
    resolvedAlerts: List<Alert>,
    onShowResolvedHistory: () -> Unit,
) {
    val sorted = VehicleDetailsPresentation.resolvedIncidentsNewestFirst(resolvedAlerts)
    val previews = VehicleDetailsPresentation.resolvedIncidentOverviewItems(sorted)
    InfoCard {
        SectionHeader("Resolved incidents")
        Text(
            text = "${resolvedAlerts.size} resolved incident${if (resolvedAlerts.size == 1) "" else "s"} recorded.",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        if (previews.isEmpty()) {
            EmptyText("No resolved incidents are recorded for this vehicle.")
        } else {
            previews.forEach { preview ->
                ResolvedPreviewCard(preview)
            }
            if (resolvedAlerts.size > previews.size) {
                Button(
                    onClick = onShowResolvedHistory,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                ) { Text("View all resolved incidents") }
            }
        }
    }
}

@Composable
private fun ResolvedPreviewCard(preview: ResolvedIncidentPreview) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f))) {
        Column(
            modifier = Modifier.padding(AutonexisSpacing.md),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs),
        ) {
            Text(preview.parameter, fontWeight = FontWeight.Bold)
            Badge("Max: ${preview.maximumSeverity}", severityTone(preview.maximumSeverity))
            DetailLine("Resolved", preview.resolvedTimestamp)
            DetailLine("Occurrences", preview.occurrenceCount.toString())
            Text(preview.resolutionLabel, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun ResolvedHistoryContent(
    data: VehicleDetailsData,
    onBackToOverview: () -> Unit,
) {
    val resolvedAlerts = VehicleDetailsPresentation.resolvedIncidentsNewestFirst(
        AlertLifecyclePresentation.group(data.alerts).resolved,
    )
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = AutonexisSpacing.lg,
            top = AutonexisSpacing.lg,
            end = AutonexisSpacing.lg,
            bottom = 96.dp,
        ),
        verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
    ) {
        item {
            InfoCard {
                SectionHeader("Resolved incident history")
                Text(
                    text = "Specialist-confirmed and legacy resolved incidents are read-only.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                OutlinedButton(
                    onClick = onBackToOverview,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                ) { Text("Back to vehicle details") }
            }
        }
        if (resolvedAlerts.isEmpty()) {
            item {
                InfoCard { EmptyText("No resolved incidents are recorded for this vehicle.") }
            }
        } else {
            items(resolvedAlerts, key = { it.id }) { alert ->
                IncidentCard(
                    alert = alert,
                    section = VehicleAlertSection.RESOLVED,
                    serviceRequests = data.serviceRequests,
                    onCreateServiceRequest = {},
                )
            }
        }
    }
}
@Composable
private fun AlertSectionCard(
    title: String,
    description: String,
    alerts: List<Alert>,
    emptyMessage: String,
    section: VehicleAlertSection,
    serviceRequests: List<ServiceRequest>,
    vehicleId: String,
    onCreateServiceRequestForAlert: (String, ServiceRequestDraft) -> Unit,
) {
    InfoCard {
        SectionHeader(title)
        Text(description, color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (alerts.isEmpty()) {
            EmptyText(emptyMessage)
        } else {
            alerts.forEach { alert ->
                IncidentCard(
                    alert = alert,
                    section = section,
                    serviceRequests = serviceRequests,
                    onCreateServiceRequest = {
                        onCreateServiceRequestForAlert(vehicleId, ServiceRequestDefaults.fromAlert(alert))
                    },
                )
            }
        }
    }
}

@Composable
private fun IncidentCard(
    alert: Alert,
    section: VehicleAlertSection,
    serviceRequests: List<ServiceRequest>,
    onCreateServiceRequest: () -> Unit,
) {
    val maxSeverity = alert.severity.uppercase()
    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f)),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(AutonexisSpacing.md),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm),
        ) {
            Text(AlertLifecyclePresentation.readableParameter(alert.type), fontWeight = FontWeight.Bold)
            Row(horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm)) {
                Badge("Status: ${alert.status.replace('_', ' ').uppercase()}", MaterialTheme.colorScheme.onSurfaceVariant)
                Badge("Max: $maxSeverity", severityTone(alert.severity))
            }
            if (section == VehicleAlertSection.ACTIVE && VehicleDetailsPresentation.shouldShowCurrentSeverity(alert)) {
                Badge("Current: ${alert.currentSeverity!!.uppercase()}", severityTone(alert.currentSeverity))
            }
            Text("Occurrence count: ${alert.occurrenceCount}")
            Text(alert.message)
            alert.recommendation?.takeIf { it.isNotBlank() }?.let { recommendation ->
                Text("Recommendation: $recommendation", color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            DetailLine("Created", AlertLifecyclePresentation.displayTimestamp(alert.createdAt))
            DetailLine("Last triggered", AlertLifecyclePresentation.displayTimestamp(alert.lastTriggeredAt))
            if (section == VehicleAlertSection.CLEARED || section == VehicleAlertSection.RESOLVED || section == VehicleAlertSection.OTHER) {
                alert.clearedAt?.let { DetailLine("Cleared", AlertLifecyclePresentation.displayTimestamp(it)) }
            }
            if (section == VehicleAlertSection.RESOLVED || section == VehicleAlertSection.OTHER) {
                alert.resolvedAt?.let { DetailLine("Resolved", AlertLifecyclePresentation.displayTimestamp(it)) }
            }
            if (alert.recoveryStreak > 0) {
                Text(
                    text = "Stabilization progress: ${alert.recoveryStreak} recovery sample${if (alert.recoveryStreak == 1) "" else "s"} in a row.",
                    color = AutonexisColors.EmeraldGreen,
                )
            }
            if (section == VehicleAlertSection.CLEARED) {
                Text(
                    text = "Telemetry has stabilized, but the root cause is not confirmed repaired. Technical specialist confirmation is required.",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (section == VehicleAlertSection.ACTIVE || section == VehicleAlertSection.CLEARED) {
                if (AlertLifecyclePresentation.isWarningOrCritical(alert)) {
                    val openRequest = AlertLifecyclePresentation.openLinkedServiceRequest(alert, serviceRequests)
                    if (openRequest == null) {
                        Button(
                            onClick = onCreateServiceRequest,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp),
                        ) { Text("Create service request") }
                    } else {
                        Text("Open linked service request: ${openRequest.status.replace('_', ' ').uppercase()}")
                    }
                }
            }
            if (section == VehicleAlertSection.RESOLVED) {
                Text(AlertLifecyclePresentation.resolvedHistoryLabel(alert), color = MaterialTheme.colorScheme.onSurfaceVariant)
                alert.resolutionNote?.takeIf { it.isNotBlank() }?.let { note ->
                    Text("Resolution note: $note")
                }
                AlertLifecyclePresentation.linkedResolutionServiceRequest(alert, serviceRequests)?.let { request ->
                    Text("Linked request: ${request.title}")
                    Text("Request status: ${request.status.replace('_', ' ').uppercase()}")
                    request.resultSummary?.takeIf { it.isNotBlank() }?.let { result ->
                        Text("Result: $result")
                    }
                }
            }
        }
    }
}

@Composable
private fun ThresholdsCard(thresholds: List<ThresholdRule>) {
    InfoCard {
        SectionHeader("Technical thresholds")
        Text("Thresholds are read-only in the owner mobile app.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        if (thresholds.isEmpty()) {
            EmptyText("No thresholds configured for this vehicle yet.")
        } else {
            thresholds.forEach { threshold ->
                Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.35f))) {
                    Column(
                        modifier = Modifier.padding(AutonexisSpacing.md),
                        verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs),
                    ) {
                        Text(
                            text = "${AlertLifecyclePresentation.readableParameter(threshold.metric)} / ${threshold.severity.uppercase()}",
                            fontWeight = FontWeight.Bold,
                        )
                        Text("${threshold.value} ${threshold.unit}")
                        threshold.description.takeIf { it.isNotBlank() }?.let { Text(it, color = MaterialTheme.colorScheme.onSurfaceVariant) }
                    }
                }
            }
        }
    }
}

@Composable
private fun VehicleLoadingState(message: String) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(AutonexisSpacing.xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        CircularProgressIndicator()
        Spacer(modifier = Modifier.height(AutonexisSpacing.md))
        Text(message, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun VehicleInitialErrorState(message: String, onRetry: () -> Unit, onBack: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(AutonexisSpacing.xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text("Could not load vehicle details", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(AutonexisSpacing.sm))
        Text(message, color = MaterialTheme.colorScheme.error)
        Spacer(modifier = Modifier.height(AutonexisSpacing.lg))
        Button(onClick = onRetry, modifier = Modifier.fillMaxWidth()) { Text("Retry") }
        TextButton(onClick = onBack) { Text("Back to vehicles") }
    }
}

@Composable
private fun InfoCard(content: @Composable ColumnScope.() -> Unit) {
    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Column(
            modifier = Modifier.padding(AutonexisSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
            content = content,
        )
    }
}

@Composable
private fun SectionHeader(title: String) {
    Text(title, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
}

@Composable
private fun MetricTile(label: String, value: String, modifier: Modifier = Modifier) {
    Column(
        modifier = modifier
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
            .padding(AutonexisSpacing.md),
        verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs),
    ) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
        Text(value, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ActionButton(label: String, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        modifier = Modifier
            .fillMaxWidth()
            .height(52.dp),
    ) { Text(label) }
}

@Composable
private fun DetailLine(label: String, value: String) {
    Text("$label: $value", color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
private fun EmptyText(message: String) {
    Text(message, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
private fun StateMessage(message: String, isError: Boolean) {
    Text(
        text = message,
        color = if (isError) MaterialTheme.colorScheme.error else AutonexisColors.EmeraldGreen,
    )
}

@Composable
private fun InlineProgress(message: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
        Text(message, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun Badge(label: String, color: Color) {
    Text(
        text = label,
        color = color,
        fontWeight = FontWeight.Bold,
        modifier = Modifier
            .background(color.copy(alpha = 0.12f), RoundedCornerShape(999.dp))
            .padding(horizontal = AutonexisSpacing.sm, vertical = AutonexisSpacing.xs),
    )
}

@Composable
private fun statusTone(label: String): Color {
    return when (label) {
        "NORMAL" -> AutonexisColors.EmeraldGreen
        "WARNING" -> AutonexisColors.Amber
        "CRITICAL" -> AutonexisColors.CriticalRed
        else -> MaterialTheme.colorScheme.onSurfaceVariant
    }
}

@Composable
private fun severityTone(severity: String?): Color {
    return when (severity?.lowercase()) {
        "warning" -> AutonexisColors.Amber
        "critical" -> AutonexisColors.CriticalRed
        else -> MaterialTheme.colorScheme.onSurfaceVariant
    }
}
