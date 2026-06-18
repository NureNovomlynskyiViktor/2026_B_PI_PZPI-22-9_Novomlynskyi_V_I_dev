package ua.autonexis.mobile

object ServiceRequestDefaults {
    fun fromAlert(alert: Alert): ServiceRequestDraft {
        val title = "${humanizeAlertType(alert.type)} alert"
        val descriptionParts = mutableListOf<String>()
        if (alert.message.isNotBlank()) {
            descriptionParts += alert.message
        }
        if (!alert.recommendation.isNullOrBlank()) {
            descriptionParts += "Recommendation: ${alert.recommendation}"
        }

        return ServiceRequestDraft(
            title = title,
            description = descriptionParts.joinToString("\n\n"),
            priority = if (alert.severity.equals("critical", ignoreCase = true)) "high" else "normal",
            sourceAlertId = alert.id,
        )
    }

    private fun humanizeAlertType(type: String): String {
        return type
            .replace('_', ' ')
            .trim()
            .replaceFirstChar { char ->
                if (char.isLowerCase()) char.titlecase() else char.toString()
            }
            .ifBlank { "Vehicle" }
    }
}
