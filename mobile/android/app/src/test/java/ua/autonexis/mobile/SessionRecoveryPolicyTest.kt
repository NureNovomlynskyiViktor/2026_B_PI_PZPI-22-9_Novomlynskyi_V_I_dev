package ua.autonexis.mobile

import java.net.ConnectException
import java.net.SocketTimeoutException
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class SessionRecoveryPolicyTest {
    @Test
    fun restoredTokenRejectedWith401ExpiresSession() {
        assertTrue(
            SessionRecoveryPolicy.isExpiredSession(
                ApiException(401, "missing or invalid token"),
            ),
        )
    }

    @Test
    fun restoredTokenAcceptedDoesNotRequireRecovery() {
        assertFalse(SessionRecoveryPolicy.isExpiredSession(ApiException(200, "ok")))
    }

    @Test
    fun expiredSessionMessageDoesNotExposeRawBackendText() {
        val message = SessionRecoveryPolicy.messageForAuthenticatedRequest(
            ApiException(401, "missing or invalid token"),
        )

        assertEquals(SessionRecoveryPolicy.EXPIRED_SESSION_MESSAGE, message)
        assertFalse(message.contains("missing or invalid token"))
    }

    @Test
    fun transientNetworkFailurePreservesRetryFlow() {
        val error = ConnectException("failed to connect to /10.0.2.2 (port 8080)")

        assertFalse(SessionRecoveryPolicy.isExpiredSession(error))
        assertEquals(
            "Cannot reach the Autonexis server. Check the backend connection and try again.",
            SessionRecoveryPolicy.messageForAuthenticatedRequest(error),
        )
    }

    @Test
    fun timeoutPreservesRetryFlow() {
        val error = SocketTimeoutException("timeout")

        assertFalse(SessionRecoveryPolicy.isExpiredSession(error))
        assertEquals(
            "The server is taking too long to respond. Try again.",
            SessionRecoveryPolicy.messageForAuthenticatedRequest(error),
        )
    }

    @Test
    fun http5xxDoesNotForceLogout() {
        val error = ApiException(500, "temporary server error")

        assertFalse(SessionRecoveryPolicy.isExpiredSession(error))
        assertEquals(
            "temporary server error",
            SessionRecoveryPolicy.messageForAuthenticatedRequest(error),
        )
    }
}
