package ua.autonexis.mobile.ui.account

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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.selection.selectable
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import ua.autonexis.mobile.AppearanceMode
import ua.autonexis.mobile.R
import ua.autonexis.mobile.ui.owner.OwnerNavigationBar
import ua.autonexis.mobile.ui.owner.OwnerNavigationTab
import ua.autonexis.mobile.ui.theme.AutonexisColors
import ua.autonexis.mobile.ui.theme.AutonexisSpacing
import ua.autonexis.mobile.ui.theme.autonexisTopBarInsets

@Composable
internal fun AccountRoot(
    state: AccountUiState,
    appearanceMode: AppearanceMode,
    notificationUnreadCount: Int,
    onVehicles: () -> Unit,
    onRequests: () -> Unit,
    onNotifications: () -> Unit,
    onRefresh: () -> Unit,
    onRetry: () -> Unit,
    onConnectGoogle: () -> Unit,
    onAppearanceModeSelected: (AppearanceMode) -> Unit,
    onLogout: () -> Unit,
) {
    Scaffold(
        topBar = {
            AccountTopBar(
                isBusy = state.isLoading || state.isRefreshing || state.isLinkingGoogle,
                onRefresh = onRefresh,
            )
        },
        bottomBar = {
            OwnerNavigationBar(
                selected = OwnerNavigationTab.ACCOUNT,
                notificationUnreadCount = notificationUnreadCount,
                onVehicles = onVehicles,
                onRequests = onRequests,
                onNotifications = onNotifications,
                onAccount = {},
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding),
        ) {
            when {
                state.isLoading && state.methods == null -> AccountLoadingState(state.message ?: "Loading account...")
                state.isError && state.methods == null -> AccountInitialErrorState(
                    message = state.message ?: "Could not load account.",
                    onRetry = onRetry,
                    onVehicles = onVehicles,
                )
                else -> AccountContent(
                    state = state,
                    appearanceMode = appearanceMode,
                    onConnectGoogle = onConnectGoogle,
                    onAppearanceModeSelected = onAppearanceModeSelected,
                    onLogout = onLogout,
                )
            }
        }
    }
}

@Composable
private fun AccountTopBar(isBusy: Boolean, onRefresh: () -> Unit) {
    Surface(modifier = Modifier.autonexisTopBarInsets(), color = MaterialTheme.colorScheme.surface, shadowElevation = 3.dp) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = AutonexisSpacing.lg, vertical = AutonexisSpacing.md),
            horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Account",
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = "Profile and sign-in methods",
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            TextButton(onClick = onRefresh, enabled = !isBusy) { Text("Refresh") }
        }
    }
}

@Composable
private fun AccountContent(
    state: AccountUiState,
    appearanceMode: AppearanceMode,
    onConnectGoogle: () -> Unit,
    onAppearanceModeSelected: (AppearanceMode) -> Unit,
    onLogout: () -> Unit,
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
        if (!state.message.isNullOrBlank()) {
            item { StateMessage(state.message, state.isError) }
        }
        if (state.isRefreshing) {
            item { InlineProgress("Refreshing account...") }
        }
        item { ProfileCard(state) }
        item { AuthenticationMethodsCard(state, onConnectGoogle) }
        item { AppearanceCard(appearanceMode, onAppearanceModeSelected) }
        item { SessionCard(onLogout) }
    }
}

@Composable
private fun ProfileCard(state: AccountUiState) {
    val fullName = state.user?.fullName?.takeIf { it.isNotBlank() } ?: "Vehicle owner"
    val initials = fullName
        .split(" ")
        .filter { it.isNotBlank() }
        .take(2)
        .joinToString("") { it.first().uppercaseChar().toString() }
        .ifBlank { "A" }
    Card(
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        elevation = CardDefaults.cardElevation(defaultElevation = 1.dp),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(AutonexisSpacing.lg),
            horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.md),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .size(58.dp)
                    .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.16f), RoundedCornerShape(18.dp)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = initials,
                    color = MaterialTheme.colorScheme.primary,
                    style = MaterialTheme.typography.titleLarge,
                    fontWeight = FontWeight.Bold,
                )
            }
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs),
            ) {
                Text(fullName, style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                Text(
                    text = state.user?.email.orEmpty().ifBlank { "Not available" },
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(
                    text = AccountPresentation.roleLabel(state.user),
                    color = MaterialTheme.colorScheme.primary,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .background(MaterialTheme.colorScheme.primary.copy(alpha = 0.16f), RoundedCornerShape(999.dp))
                        .padding(horizontal = AutonexisSpacing.sm, vertical = AutonexisSpacing.xs),
                )
            }
        }
    }
}

@Composable
private fun AuthenticationMethodsCard(state: AccountUiState, onConnectGoogle: () -> Unit) {
    InfoCard {
        SectionHeader("Sign-in methods")
        MethodRow("Password", AccountPresentation.passwordMethodLabel(state.methods))
        MethodRow("Google", AccountPresentation.googleMethodLabel(state.methods))
        when {
            state.methods?.googleLinked == true -> InfoText("Google is connected to this Autonexis account.")
            !state.googleConfigured -> InfoText("Google account linking is not configured on this device.")
            else -> {
                Button(
                    onClick = onConnectGoogle,
                    enabled = AccountPresentation.canConnectGoogle(state),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Icon(
                            painter = painterResource(R.drawable.ic_owner_account),
                            contentDescription = null,
                            modifier = Modifier.size(20.dp),
                        )
                        Text(if (state.isLinkingGoogle) "Connecting..." else "Connect Google account")
                    }
                }
            }
        }
        if (!state.googleLinkMessage.isNullOrBlank()) {
            StateMessage(state.googleLinkMessage, state.googleLinkIsError)
        }
    }
}

@Composable
private fun AppearanceCard(selectedMode: AppearanceMode, onModeSelected: (AppearanceMode) -> Unit) {
    InfoCard {
        SectionHeader("Appearance")
        Text(
            text = "Choose how Autonexis looks on this device. The setting is saved locally and applies immediately.",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        AppearanceMode.entries.forEach { mode ->
            AppearanceOptionRow(
                mode = mode,
                selected = mode == selectedMode,
                onSelected = { onModeSelected(mode) },
            )
        }
    }
}

@Composable
private fun AppearanceOptionRow(mode: AppearanceMode, selected: Boolean, onSelected: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 56.dp)
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
            .selectable(
                selected = selected,
                onClick = onSelected,
                role = Role.RadioButton,
            )
            .padding(horizontal = AutonexisSpacing.md, vertical = AutonexisSpacing.sm),
        horizontalArrangement = Arrangement.spacedBy(AutonexisSpacing.sm),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        RadioButton(selected = selected, onClick = onSelected)
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text(AccountPresentation.appearanceModeLabel(mode), fontWeight = FontWeight.Bold)
            Text(
                AccountPresentation.appearanceModeDescription(mode),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                style = MaterialTheme.typography.bodyMedium,
            )
        }
    }
}
@Composable
private fun SessionCard(onLogout: () -> Unit) {
    InfoCard {
        SectionHeader("Session")
        Text(
            text = "Sign out on this device when you are done.",
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        OutlinedButton(
            onClick = onLogout,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
        ) {
            Text("Log out")
        }
    }
}

@Composable
private fun MethodRow(label: String, value: String) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
            .padding(AutonexisSpacing.md),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun AccountLoadingState(message: String) {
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
private fun AccountInitialErrorState(message: String, onRetry: () -> Unit, onVehicles: () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(AutonexisSpacing.xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Text("Could not load account", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        Spacer(modifier = Modifier.height(AutonexisSpacing.sm))
        Text(message, color = MaterialTheme.colorScheme.error)
        Spacer(modifier = Modifier.height(AutonexisSpacing.lg))
        Button(onClick = onRetry, modifier = Modifier.fillMaxWidth()) { Text("Retry") }
        TextButton(onClick = onVehicles) { Text("Back to vehicles") }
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
private fun DetailBlock(label: String, value: String) {
    Column(verticalArrangement = Arrangement.spacedBy(AutonexisSpacing.xs)) {
        Text(label, style = MaterialTheme.typography.labelLarge)
        Text(value, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun InfoText(message: String) {
    Text(message, color = MaterialTheme.colorScheme.onSurfaceVariant)
}

@Composable
private fun StateMessage(message: String, isError: Boolean) {
    Text(
        text = message,
        color = if (isError) MaterialTheme.colorScheme.error else AutonexisColors.EmeraldGreen,
        style = MaterialTheme.typography.bodyMedium,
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
