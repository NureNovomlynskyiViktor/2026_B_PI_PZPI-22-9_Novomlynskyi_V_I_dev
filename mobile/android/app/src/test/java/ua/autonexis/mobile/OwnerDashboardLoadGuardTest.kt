package ua.autonexis.mobile

import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class OwnerDashboardLoadGuardTest {
    @Test
    fun newLoadTokenIsCurrentUntilInvalidated() {
        val guard = OwnerDashboardLoadGuard()

        val token = guard.startLoad()

        assertTrue(guard.isCurrent(token))
        guard.invalidateNavigation()
        assertFalse(guard.isCurrent(token))
    }

    @Test
    fun newerDashboardLoadInvalidatesOlderLoad() {
        val guard = OwnerDashboardLoadGuard()

        val first = guard.startLoad()
        val second = guard.startLoad()

        assertFalse(guard.isCurrent(first))
        assertTrue(guard.isCurrent(second))
    }
}
