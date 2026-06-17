package ua.autonexis.mobile

import android.content.Context

class SessionStore(context: Context) {
    private val prefs = context.getSharedPreferences("autonexis_owner_session", Context.MODE_PRIVATE)

    var baseUrl: String
        get() = prefs.getString(KEY_BASE_URL, DEFAULT_BASE_URL) ?: DEFAULT_BASE_URL
        set(value) = prefs.edit().putString(KEY_BASE_URL, value.trim().trimEnd('/')).apply()

    var token: String?
        get() = prefs.getString(KEY_TOKEN, null)
        set(value) = prefs.edit().putString(KEY_TOKEN, value).apply()

    fun clearToken() {
        prefs.edit().remove(KEY_TOKEN).apply()
    }

    companion object {
        val DEFAULT_BASE_URL: String = BuildConfig.API_BASE_URL
        private const val KEY_BASE_URL = "base_url"
        private const val KEY_TOKEN = "access_token"
    }
}
