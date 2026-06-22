package ua.autonexis.mobile.ui.owner

import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import ua.autonexis.mobile.R
import ua.autonexis.mobile.Vehicle
import ua.autonexis.mobile.ui.theme.AutonexisColors
import ua.autonexis.mobile.ui.theme.AutonexisSpacing

@Composable
internal fun OwnerRoot(
    state: OwnerUiState,
    onRefresh: () -> Unit,
    onVehicleSelected: (String) -> Unit,
    onConnectVehicle: () -> Unit,
    onNotifications: () -> Unit,
    onLogout: () -> Unit,
    onBackToVehicles: () -> Unit,
    onActivationCodeChange: (String) -> Unit,
    onScanQr: () -> Unit,
    onClaimVehicle: () -> Unit,
) {
    when (state.destination) {
        OwnerDestination.VEHICLES -> OwnerVehiclesScreen(
            state = state,
            onRefresh = onRefresh,
            onVehicleSelected = onVehicleSelected,
            onConnectVehicle = onConnectVehicle,
            onNotifications = onNotifications,
            onLogout = onLogout,
        )
        OwnerDestination.CONNECT_VEHICLE -> ConnectVehicleScreen(
            state = state,
            onBackToVehicles = onBackToVehicles,
            onNotifications = onNotifications,
            onActivationCodeChange = onActivationCodeChange,
            onScanQr = onScanQr,
            onClaimVehicle = onClaimVehicle,
        )
    }
}

@Composable
private fun OwnerVehiclesScreen(
    state: OwnerUiState,
    onRefresh: () -> Unit,
    onVehicleSelected: (String) -> Unit,
    onConnectVehicle: () -> Unit,
    onNotifications: () -> Unit,
    onLogout: () -> Unit,
) {
    Scaffold(
        topBar = {
            OwnerTopBar(
                title = "My vehicles",
                subtitle = state.user?.email.orEmpty(),
                isBusy = state.isLoading || state.isRefreshing,
                onRefresh = onRefresh,
                onLogout = onLogout,
            )
        },
        bottomBar = {
            OwnerNavigationBar(
                selected = OwnerDestination.VEHICLES,
                notificationUnreadCount = state.notificationUnreadCount,
                onVehicles = {},
                onNotifications = onNotifications,
            )
        },
        floatingActionButton = {
            if (state.vehicles.isNotEmpty()) {
                ExtendedFloatingActionButton(
                    onClick = onConnectVehicle,
                    modifier = Modifier.semantics { contentDescription = "Connect vehicle with activation code" },
                ) {
                    Text("Connect vehicle")
                }
            }
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            when {
                state.isLoading && state.vehicles.isEmpty() -> BrandedLoadingState(
                    message = state.message ?: "Loading owner dashboard...",
                )
                state.isError && state.vehicles.isEmpty() -> FullErrorState(
                    message = state.message ?: "Could not load vehicles.",
                    onRetry = onRefresh,
                    onLogout = onLogout,
                )
                else -> VehicleListContent(
                    state = state,
                    onVehicleSelected = onVehicleSelected,
                    onConnectVehicle = onConnectVehicle,
                )
            }
        }
    }
}

@Composable
private fun VehicleListContent(
    state: OwnerUiState,
    onVehicleSelected: (String) -> Unit,
    onConnectVehicle: () -> Unit,
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = AutonexisSpacing.lg,
            top = AutonexisSpacing.lg,
            end = AutonexisSpacing.lg,
            bottom = 112.dp,
        ),
        verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
    ) {
        item {
            OwnerSummaryCard(state)
        }
        if (!state.message.isNullOrBlank()) {
            item { StateMessage(state.message, state.isError) }
        }
        if (state.isRefreshing) {
            item { InlineProgress("Refreshing vehicles...") }
        }
        if (state.vehicles.isEmpty()) {
            item {
                EmptyVehiclesState(onConnectVehicle)
            }
        } else {
            items(state.vehicles, key = { it.id }) { vehicle ->
                VehicleCard(vehicle = vehicle, onClick = { onVehicleSelected(vehicle.id) })
            }
        }
    }
}

@Composable
private fun ConnectVehicleScreen(
    state: OwnerUiState,
    onBackToVehicles: () -> Unit,
    onNotifications: () -> Unit,
    onActivationCodeChange: (String) -> Unit,
    onScanQr: () -> Unit,
    onClaimVehicle: () -> Unit,
) {
    Scaffold(
        topBar = {
            OwnerTopBar(
                title = "Connect vehicle",
                subtitle = "One-time activation",
                isBusy = state.isConnecting,
                onRefresh = null,
                onLogout = null,
                navigationLabel = "Back",
                onNavigation = onBackToVehicles,
            )
        },
        bottomBar = {
            Column {
                Surface(shadowElevation = 8.dp) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(AutonexisSpacing.lg),
                        verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm),
                    ) {
                        Button(
                            onClick = onClaimVehicle,
                            enabled = !state.isConnecting,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(52.dp),
                        ) {
                            Text(if (state.isConnecting) "Connecting..." else "Connect vehicle")
                        }
                    }
                }
                OwnerNavigationBar(
                    selected = OwnerDestination.CONNECT_VEHICLE,
                    notificationUnreadCount = state.notificationUnreadCount,
                    onVehicles = onBackToVehicles,
                    onNotifications = onNotifications,
                )
            }
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .verticalScroll(rememberScrollState())
                .padding(AutonexisSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.lg),
        ) {
            Card(
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
            ) {
                Column(
                    modifier = Modifier.padding(AutonexisSpacing.lg),
                    verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
                ) {
                    Text(
                        text = "Enter the one-time activation code provided by your administrator, or scan the activation QR code.",
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    OutlinedTextField(
                        value = state.activationCode,
                        onValueChange = onActivationCodeChange,
                        enabled = !state.isConnecting,
                        label = { Text("Activation code") },
                        supportingText = { Text("Format: AX7K-29QP") },
                        keyboardOptions = KeyboardOptions(
                            capitalization = KeyboardCapitalization.Characters,
                            keyboardType = KeyboardType.Ascii,
                        ),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                    OutlinedButton(
                        onClick = onScanQr,
                        enabled = !state.isConnecting,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(52.dp),
                    ) {
                        Text("Scan QR code")
                    }
                    if (state.isConnecting) {
                        InlineProgress("Connecting vehicle...")
                    }
                    if (!state.message.isNullOrBlank()) {
                        StateMessage(state.message, state.isError)
                    }
                }
            }
        }
    }
}

@Composable
private fun OwnerTopBar(
    title: String,
    subtitle: String,
    isBusy: Boolean,
    onRefresh: (() -> Unit)?,
    onLogout: (() -> Unit)?,
    navigationLabel: String? = null,
    onNavigation: (() -> Unit)? = null,
) {
    Surface(color = MaterialTheme.colorScheme.surface, shadowElevation = 3.dp) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = AutonexisSpacing.lg, vertical = AutonexisSpacing.md),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
        ) {
            if (onNavigation != null && navigationLabel != null) {
                TextButton(onClick = onNavigation, enabled = !isBusy) { Text(navigationLabel) }
            } else {
                Image(
                    painter = painterResource(R.drawable.autonexis_emblem),
                    contentDescription = "Autonexis",
                    modifier = Modifier.size(40.dp),
                )
            }
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (subtitle.isNotBlank()) {
                    Text(
                        text = subtitle,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            onRefresh?.let {
                TextButton(onClick = it, enabled = !isBusy) { Text("Refresh") }
            }
            onLogout?.let {
                TextButton(onClick = it, enabled = !isBusy) { Text("Log out") }
            }
        }
    }
}

@Composable
private fun OwnerNavigationBar(
    selected: OwnerDestination,
    notificationUnreadCount: Int,
    onVehicles: () -> Unit,
    onNotifications: () -> Unit,
) {
    NavigationBar {
        NavigationBarItem(
            selected = selected == OwnerDestination.VEHICLES,
            onClick = onVehicles,
            icon = { Text("V") },
            label = { Text("Vehicles") },
        )
        NavigationBarItem(
            selected = false,
            onClick = onNotifications,
            icon = { Text("N") },
            label = {
                Text(
                    if (notificationUnreadCount > 0) "Notifications ($notificationUnreadCount)" else "Notifications",
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            },
        )
    }
}

@Composable
private fun OwnerSummaryCard(state: OwnerUiState) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(
            modifier = Modifier.padding(AutonexisSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs),
        ) {
            Text(
                text = state.user?.fullName?.takeIf { it.isNotBlank() } ?: "Vehicle owner",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = "Monitor your connected vehicles and open diagnostics when needed.",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium,
            )
        }
    }
}

@Composable
private fun VehicleCard(vehicle: Vehicle, onClick: () -> Unit) {
    Card(
        modifier = Modifier
            .fillMaxWidth()
            .semantics { contentDescription = "Open details for ${vehicle.brand} ${vehicle.model}" }
            .clickable(role = Role.Button, onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Column(
            modifier = Modifier.padding(AutonexisSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm),
        ) {
            Text(
                text = "${vehicle.brand} ${vehicle.model}".trim(),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
            val details = listOfNotNull(
                vehicle.year?.toString(),
                vehicle.licensePlate?.takeIf { it.isNotBlank() },
            ).joinToString(" • ")
            if (details.isNotBlank()) {
                Text(
                    text = details,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    style = MaterialTheme.typography.bodyMedium,
                )
            }
            Text(
                text = "Open vehicle details",
                color = MaterialTheme.colorScheme.primary,
                style = MaterialTheme.typography.labelLarge,
            )
        }
    }
}

@Composable
private fun EmptyVehiclesState(onConnectVehicle: () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)) {
        Column(
            modifier = Modifier.padding(AutonexisSpacing.lg),
            verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
        ) {
            Text(
                text = "No vehicles connected yet.",
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = "Use an activation code from your administrator to connect your vehicle.",
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium,
            )
            Button(
                onClick = onConnectVehicle,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(52.dp),
            ) {
                Text("Connect vehicle")
            }
        }
    }
}

@Composable
private fun BrandedLoadingState(message: String) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(AutonexisSpacing.xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Image(
            painter = painterResource(R.drawable.autonexis_emblem),
            contentDescription = "Autonexis",
            modifier = Modifier.size(72.dp),
        )
        Spacer(modifier = Modifier.height(AutonexisSpacing.lg))
        CircularProgressIndicator()
        Spacer(modifier = Modifier.height(AutonexisSpacing.md))
        Text(message, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun FullErrorState(message: String, onRetry: () -> Unit, onLogout: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(AutonexisSpacing.xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text(
            text = "Could not load vehicles",
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
        )
        Spacer(modifier = Modifier.height(AutonexisSpacing.sm))
        Text(
            text = message,
            color = MaterialTheme.colorScheme.error,
            style = MaterialTheme.typography.bodyMedium,
        )
        Spacer(modifier = Modifier.height(AutonexisSpacing.lg))
        Button(onClick = onRetry, modifier = Modifier.fillMaxWidth()) { Text("Retry") }
        TextButton(onClick = onLogout) { Text("Log out") }
    }
}

@Composable
private fun InlineProgress(message: String) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm),
    ) {
        CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
        Text(message, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun StateMessage(message: String, isError: Boolean) {
    Text(
        text = message,
        color = if (isError) MaterialTheme.colorScheme.error else AutonexisColors.EmeraldGreen,
        style = MaterialTheme.typography.bodyMedium,
    )
}