package ua.autonexis.mobile

internal object SessionRecoveryPolicy {
    const val EXPIRED_SESSION_MESSAGE = "Your session has expired. Please sign in again."

    fun isExpiredSession(error: Exception): Boolean {
        return error is ApiException && error.statusCode == 401
    }

    fun messageForAuthenticatedRequest(error: Exception): String {
        return if (isExpiredSession(error)) {
            EXPIRED_SESSION_MESSAGE
        } else {
            UserFacingErrorMapper.messageFor(error)
        }
    }
}
