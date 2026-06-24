package ua.autonexis.mobile.ui.account

import ua.autonexis.mobile.AppearanceMode
import ua.autonexis.mobile.AuthMethods
import ua.autonexis.mobile.User
import java.util.Locale

internal object AccountPresentation {
    fun roleLabel(user: User?): String {
        return when (user?.role?.trim()?.lowercase(Locale.US)) {
            "vehicle_owner" -> "Vehicle owner"
            "technical_specialist" -> "Technical specialist"
            "administrator" -> "Administrator"
            else -> "Account"
        }
    }

    fun passwordMethodLabel(methods: AuthMethods?): String {
        return if (methods?.passwordEnabled == true) "Enabled" else "Not enabled"
    }

    fun googleMethodLabel(methods: AuthMethods?): String {
        return if (methods?.googleLinked == true) "Connected" else "Not connected"
    }

    fun appearanceModeLabel(mode: AppearanceMode): String {
        return when (mode) {
            AppearanceMode.SYSTEM -> "System default"
            AppearanceMode.LIGHT -> "Light"
            AppearanceMode.DARK -> "Dark"
        }
    }

    fun appearanceModeDescription(mode: AppearanceMode): String {
        return when (mode) {
            AppearanceMode.SYSTEM -> "Follow this device setting"
            AppearanceMode.LIGHT -> "Use the bright Autonexis theme"
            AppearanceMode.DARK -> "Use the dark Autonexis theme"
        }
    }

    fun canConnectGoogle(state: AccountUiState): Boolean {
        return state.googleConfigured && state.methods?.googleLinked == false && !state.isLinkingGoogle
    }
}
