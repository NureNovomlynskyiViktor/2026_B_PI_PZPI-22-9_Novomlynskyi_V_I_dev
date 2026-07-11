package ua.autonexis.mobile

internal class OwnerDashboardLoadGuard {
    private var version: Long = 0L

    fun startLoad(): Long {
        version += 1L
        return version
    }

    fun invalidateNavigation() {
        version += 1L
    }

    fun isCurrent(loadToken: Long): Boolean = loadToken == version
}
