package ua.autonexis.mobile

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.view.Gravity
import android.widget.Button
import android.widget.EditText
import android.widget.ArrayAdapter
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import com.google.zxing.integration.android.IntentIntegrator
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.Executors

private const val CAMERA_PERMISSION_REQUEST_CODE = 5401

private data class VehicleDetailData(
    val status: VehicleStatus,
    val thresholds: List<ThresholdRule>,
    val alerts: List<Alert>,
    val serviceRequests: List<ServiceRequest>,
)

private enum class AlertIncidentSection {
    ACTIVE,
    CLEARED,
    RESOLVED,
    OTHER,
}

class MainActivity : Activity() {
    private val executor = Executors.newSingleThreadExecutor()
    private val mainHandler = Handler(Looper.getMainLooper())
    private val activityJob = SupervisorJob()
    private val activityScope = CoroutineScope(Dispatchers.Main + activityJob)

    private lateinit var sessionStore: SessionStore
    private lateinit var apiClient: ApiClient
    private lateinit var googleSignInManager: GoogleSignInManager

    private var currentUser: User? = null
    private var vehicles: List<Vehicle> = emptyList()
    private var notificationUnreadCount: Int = 0
    private var pendingActivationCode: String = ""
    private var isScannerLaunching: Boolean = false
    private var isAuthInFlight: Boolean = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        sessionStore = SessionStore(this)
        apiClient = ApiClient(sessionStore.baseUrl)
        googleSignInManager = GoogleSignInManager(this)

        val token = sessionStore.token
        if (token.isNullOrBlank()) {
            showLoginScreen()
        } else {
            loadOwnerDashboard(token)
        }
    }

    override fun onDestroy() {
        activityScope.cancel()
        executor.shutdown()
        super.onDestroy()
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        val result = IntentIntegrator.parseActivityResult(requestCode, resultCode, data)
        if (result != null) {
            isScannerLaunching = false
            if (result.contents.isNullOrBlank()) {
                showConnectVehicleScreen("QR scanning was cancelled.", pendingActivationCode, true)
                return
            }

            when (val parsed = ActivationCodeParser.parseScannedValue(result.contents)) {
                is ParseResult.Success -> {
                    pendingActivationCode = parsed.activationCode
                    showConnectVehicleScreen(
                        "Review the scanned activation code, then press Connect.",
                        parsed.activationCode,
                    )
                }
                is ParseResult.Invalid -> {
                    showConnectVehicleScreen(parsed.message, pendingActivationCode, true)
                }
            }
            return
        }

        super.onActivityResult(requestCode, resultCode, data)
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray,
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != CAMERA_PERMISSION_REQUEST_CODE) {
            return
        }

        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            launchActivationQrScanner()
        } else {
            isScannerLaunching = false
            showConnectVehicleScreen("Camera permission is required to scan a QR code.", pendingActivationCode, true)
        }
    }

    private fun showLoginScreen(message: String? = null) {
        val content = verticalLayout()
        content.addView(title("Autonexis"))
        content.addView(subtitle("Vehicle owner mobile app foundation"))

        val googleClientId = BuildConfig.GOOGLE_WEB_CLIENT_ID.trim()
        val googleConfigured = googleClientId.isNotBlank()
        val baseUrlInput = input("Backend base URL", sessionStore.baseUrl)
        val emailInput = input("Email", "owner@example.com")
        val passwordInput = input("Password", "DemoPass123!")
        passwordInput.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD

        val statusView = text(message.orEmpty(), muted = message.isNullOrBlank())
        val loginButton = button("Log in")
        val createAccountButton = button("Create account")
        val googleButton = if (googleConfigured) button("Continue with Google") else null

        if (googleConfigured) {
            googleButton?.let { content.addView(it) }
            content.addView(info("New Google accounts are created as vehicle-owner accounts."))
            content.addView(info("or continue with email"))
        } else {
            content.addView(info("Google sign-in is not configured for this local Android build."))
        }
        content.addView(label("Backend URL"))
        content.addView(baseUrlInput)
        content.addView(label("Email"))
        content.addView(emailInput)
        content.addView(label("Password"))
        content.addView(passwordInput)
        content.addView(loginButton)
        content.addView(createAccountButton)
        content.addView(statusView)
        content.addView(info("Emulator: http://10.0.2.2:8080. USB phone with adb reverse tcp:8080 tcp:8080: http://127.0.0.1:8080."))

        fun setAuthButtonsEnabled(enabled: Boolean) {
            loginButton.isEnabled = enabled
            createAccountButton.isEnabled = enabled
            googleButton?.isEnabled = enabled
        }

        googleButton?.setOnClickListener {
            val baseUrl = baseUrlInput.text.toString().trim()
            if (baseUrl.isBlank()) {
                statusView.text = "Backend URL is required."
                statusView.setTextColor(Color.rgb(180, 35, 24))
                return@setOnClickListener
            }
            if (!tryStartAuthentication()) {
                return@setOnClickListener
            }

            setAuthButtonsEnabled(false)
            statusView.text = "Opening Google sign-in..."
            statusView.setTextColor(Color.rgb(80, 80, 80))

            activityScope.launch {
                var idToken: String? = null
                try {
                    idToken = googleSignInManager.signIn(this@MainActivity, googleClientId)
                    statusView.text = "Signing in with Google..."
                    val result = withContext(Dispatchers.IO) {
                        apiClient.baseUrl = baseUrl
                        apiClient.googleLogin(idToken.orEmpty())
                    }
                    handleAuthenticationSuccess(baseUrl, result)
                } catch (error: Exception) {
                    finishAuthentication()
                    setAuthButtonsEnabled(true)
                    statusView.text = error.userMessage()
                    statusView.setTextColor(Color.rgb(180, 35, 24))
                } finally {
                    idToken = null
                }
            }
        }

        loginButton.setOnClickListener {
            val baseUrl = baseUrlInput.text.toString().trim()
            val email = emailInput.text.toString().trim()
            val password = passwordInput.text.toString()

            if (baseUrl.isBlank() || email.isBlank() || password.isBlank()) {
                statusView.text = "Backend URL, email, and password are required."
                statusView.setTextColor(Color.rgb(180, 35, 24))
                return@setOnClickListener
            }
            if (!tryStartAuthentication()) {
                return@setOnClickListener
            }

            setAuthButtonsEnabled(false)
            statusView.text = "Logging in..."
            statusView.setTextColor(Color.rgb(80, 80, 80))

            runAsync(
                task = {
                    apiClient.baseUrl = baseUrl
                    apiClient.login(email, password)
                },
                onSuccess = { result ->
                    handleAuthenticationSuccess(baseUrl, result)
                },
                onError = { error ->
                    finishAuthentication()
                    setAuthButtonsEnabled(true)
                    statusView.text = error.userMessage()
                    statusView.setTextColor(Color.rgb(180, 35, 24))
                },
            )
        }

        createAccountButton.setOnClickListener {
            if (isAuthInFlight) {
                return@setOnClickListener
            }
            showRegisterScreen(baseUrlInput.text.toString().trim().ifBlank { sessionStore.baseUrl })
        }

        setContentView(scroll(content))
    }

    private fun showRegisterScreen(baseUrl: String = sessionStore.baseUrl, message: String? = null) {
        val content = verticalLayout()
        content.addView(title("Create Account"))
        content.addView(subtitle("Vehicle owner registration"))

        val baseUrlInput = input("Backend base URL", baseUrl)
        val fullNameInput = input("Full name", "")
        val emailInput = input("Email", "")
        val passwordInput = input("Password", "")
        val confirmPasswordInput = input("Confirm password", "")
        passwordInput.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
        confirmPasswordInput.inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD

        val statusView = text(message.orEmpty(), muted = message.isNullOrBlank())
        val submitButton = button("Register")
        val backButton = button("Back to login")

        content.addView(label("Backend URL"))
        content.addView(baseUrlInput)
        content.addView(label("Full name"))
        content.addView(fullNameInput)
        content.addView(label("Email"))
        content.addView(emailInput)
        content.addView(label("Password"))
        content.addView(passwordInput)
        content.addView(label("Confirm password"))
        content.addView(confirmPasswordInput)
        content.addView(submitButton)
        content.addView(backButton)
        content.addView(statusView)

        backButton.setOnClickListener {
            if (isAuthInFlight) {
                return@setOnClickListener
            }
            showLoginScreen()
        }

        submitButton.setOnClickListener {
            val selectedBaseUrl = baseUrlInput.text.toString().trim()
            val fullName = fullNameInput.text.toString().trim()
            val email = emailInput.text.toString().trim()
            val password = passwordInput.text.toString()
            val confirmPassword = confirmPasswordInput.text.toString()

            val validationError = registrationValidationError(
                selectedBaseUrl,
                fullName,
                email,
                password,
                confirmPassword,
            )
            if (validationError != null) {
                statusView.text = validationError
                statusView.setTextColor(Color.rgb(180, 35, 24))
                return@setOnClickListener
            }
            if (!tryStartAuthentication()) {
                return@setOnClickListener
            }

            submitButton.isEnabled = false
            backButton.isEnabled = false
            statusView.text = "Creating account..."
            statusView.setTextColor(Color.rgb(80, 80, 80))

            runAsync(
                task = {
                    apiClient.baseUrl = selectedBaseUrl
                    apiClient.register(fullName, email, password)
                },
                onSuccess = { result ->
                    handleAuthenticationSuccess(selectedBaseUrl, result)
                },
                onError = { error ->
                    finishAuthentication()
                    submitButton.isEnabled = true
                    backButton.isEnabled = true
                    statusView.text = error.userMessage()
                    statusView.setTextColor(Color.rgb(180, 35, 24))
                },
            )
        }

        setContentView(scroll(content))
    }

    private fun tryStartAuthentication(): Boolean {
        if (isAuthInFlight) {
            return false
        }
        isAuthInFlight = true
        return true
    }

    private fun finishAuthentication() {
        isAuthInFlight = false
    }

    private fun handleAuthenticationSuccess(baseUrl: String, result: AuthResult) {
        val success = authenticationSuccess(baseUrl, result)
        sessionStore.baseUrl = success.baseUrl
        sessionStore.token = success.accessToken
        currentUser = success.user
        finishAuthentication()
        if (!success.opensOwnerDashboard) {
            showUnsupportedRoleScreen(success.user)
        } else {
            loadOwnerDashboard(success.accessToken)
        }
    }

    private fun logOutToLogin() {
        sessionStore.clearToken()
        activityScope.launch {
            try {
                googleSignInManager.clearCredentialState()
            } catch (_: Exception) {
                // Local logout should always return the user to the login screen.
            }
            showLoginScreen()
        }
    }
    private fun loadOwnerDashboard(token: String) {
        showLoading("Loading owner dashboard...")
        runAsync(
            task = {
                val user = apiClient.currentUser(token)
                val ownerVehicles = apiClient.listOwnerVehicles(token)
                Pair(user, ownerVehicles)
            },
            onSuccess = { result ->
                val user = result.first
                currentUser = user
                if (user.role != "vehicle_owner") {
                    showUnsupportedRoleScreen(user)
                    return@runAsync
                }

                vehicles = result.second
                showVehiclesScreen(user, vehicles)
            },
            onError = { error ->
                sessionStore.clearToken()
                showLoginScreen(error.userMessage())
            },
        )
    }

    private fun showUnsupportedRoleScreen(user: User) {
        val content = verticalLayout()
        content.addView(title("Autonexis"))
        content.addView(subtitle("Signed in as ${user.email}"))
        content.addView(text("Role: ${user.role}"))
        content.addView(info("This mobile app foundation is intended for vehicle owners. Specialist and administrator workflows are available in the web dashboard."))
        content.addView(button("Log out").apply {
            setOnClickListener { logOutToLogin() }
        })

        setContentView(scroll(content))
    }

    private fun showVehiclesScreen(user: User, ownerVehicles: List<Vehicle>) {
        val content = verticalLayout()
        content.addView(title("Owner Vehicles"))
        content.addView(text(user.email))
        content.addView(text("Role: ${user.role}"))
        content.addView(button("Refresh").apply {
            setOnClickListener { sessionStore.token?.let(::loadOwnerDashboard) }
        })
        content.addView(button("Connect vehicle").apply {
            setOnClickListener { showConnectVehicleScreen() }
        })
        content.addView(button(notificationButtonLabel()).apply {
            setOnClickListener { showNotifications() }
        })
        content.addView(button("Log out").apply {
            setOnClickListener { logOutToLogin() }
        })

        if (ownerVehicles.isEmpty()) {
            content.addView(info("No vehicles connected yet. Use Connect vehicle and enter the activation code from an administrator."))
        } else {
            ownerVehicles.forEach { vehicle ->
                content.addView(card {
                    addView(subtitle("${vehicle.brand} ${vehicle.model}"))
                    addView(text("Year: ${vehicle.year ?: "n/a"}"))
                    addView(text("Plate: ${vehicle.licensePlate ?: "n/a"}"))
                    addView(text("ID: ${vehicle.id}", small = true))
                    addView(button("Open status").apply {
                        setOnClickListener { showVehicleDetails(vehicle.id) }
                    })
                })
            }
        }

        setContentView(scroll(content))
    }

    private fun showConnectVehicleScreen(
        message: String? = null,
        activationCode: String = pendingActivationCode,
        isError: Boolean = false,
    ) {
        val content = verticalLayout()
        content.addView(title("Connect Vehicle"))
        content.addView(subtitle("Enter your one-time activation code or scan a QR code"))

        val codeInput = input("Activation code", activationCode)
        val statusView = text(message.orEmpty(), muted = message.isNullOrBlank())
        val connectButton = button("Connect")
        val scanButton = button("Scan QR code")

        if (!message.isNullOrBlank()) {
            statusView.setTextColor(
                if (isError) Color.rgb(180, 35, 24) else Color.rgb(34, 139, 92),
            )
        }

        content.addView(label("Activation code"))
        content.addView(codeInput)
        content.addView(connectButton)
        content.addView(scanButton)
        content.addView(button("Back to vehicles").apply {
            setOnClickListener {
                currentUser?.let { showVehiclesScreen(it, vehicles) } ?: showLoginScreen()
            }
        })
        content.addView(statusView)

        scanButton.setOnClickListener {
            pendingActivationCode = codeInput.text.toString()
            startActivationQrScan()
        }

        connectButton.setOnClickListener {
            val activationCode = codeInput.text.toString().trim()
            val normalizedCode = ActivationCodeParser.normalizeManualCode(activationCode)
            if (normalizedCode == null) {
                statusView.text = "Enter an activation code like AX7K-29QP."
                statusView.setTextColor(Color.rgb(180, 35, 24))
                return@setOnClickListener
            }

            pendingActivationCode = normalizedCode
            val token = sessionStore.token ?: return@setOnClickListener showLoginScreen()
            connectButton.isEnabled = false
            scanButton.isEnabled = false
            statusView.text = "Connecting vehicle..."
            statusView.setTextColor(Color.rgb(80, 80, 80))

            runAsync(
                task = {
                    apiClient.claimVehicleActivation(token, normalizedCode)
                },
                onSuccess = {
                    pendingActivationCode = ""
                    loadOwnerDashboard(token)
                },
                onError = { error ->
                    connectButton.isEnabled = true
                    scanButton.isEnabled = true
                    statusView.text = error.userMessage()
                    statusView.setTextColor(Color.rgb(180, 35, 24))
                },
            )
        }

        setContentView(scroll(content))
    }

    private fun startActivationQrScan() {
        if (isScannerLaunching) {
            return
        }

        isScannerLaunching = true
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            launchActivationQrScanner()
        } else {
            requestPermissions(
                arrayOf(Manifest.permission.CAMERA),
                CAMERA_PERMISSION_REQUEST_CODE,
            )
        }
    }

    private fun launchActivationQrScanner() {
        try {
            IntentIntegrator(this).apply {
                setDesiredBarcodeFormats(IntentIntegrator.QR_CODE)
                setPrompt("Scan Autonexis activation QR code")
                setBeepEnabled(false)
                setOrientationLocked(false)
                initiateScan()
            }
        } catch (_: Exception) {
            isScannerLaunching = false
            showConnectVehicleScreen("Could not start the QR scanner.", pendingActivationCode, true)
        }
    }

    private fun showNotifications(successMessage: String? = null) {
        val token = sessionStore.token ?: return showLoginScreen()
        showLoading("Loading notifications...")

        runAsync(
            task = {
                apiClient.listNotifications(token)
            },
            onSuccess = { items ->
                notificationUnreadCount = items.count { !it.isRead }
                showNotificationsScreen(items, successMessage)
            },
            onError = { error ->
                showErrorScreen("Could not load notifications: ${error.userMessage()}") {
                    currentUser?.let { showVehiclesScreen(it, vehicles) } ?: showLoginScreen()
                }
            },
        )
    }

    private fun showNotificationsScreen(
        items: List<OwnerNotification>,
        successMessage: String? = null,
    ) {
        val content = verticalLayout()
        content.addView(title("Notifications"))
        content.addView(button("Back to vehicles").apply {
            setOnClickListener {
                currentUser?.let { showVehiclesScreen(it, vehicles) } ?: showLoginScreen()
            }
        })
        content.addView(button("Refresh notifications").apply {
            setOnClickListener { showNotifications() }
        })

        if (!successMessage.isNullOrBlank()) {
            content.addView(info(successMessage).apply {
                setTextColor(Color.rgb(34, 139, 92))
            })
        }

        if (items.isEmpty()) {
            content.addView(emptyState("No notifications yet. Vehicle alerts and service-request updates will appear here."))
        } else {
            items.forEach { item ->
                content.addView(card {
                    addView(text(if (item.isRead) "Read" else "Unread").apply {
                        setTextColor(if (item.isRead) Color.rgb(92, 104, 120) else Color.rgb(180, 35, 24))
                    })
                    addView(subtitle(item.title.ifBlank { "Notification" }))
                    addView(text("Type: ${NotificationPresentation.typeLabel(item.notificationType)}", small = true))
                    NotificationPresentation.severityLabel(item)?.let { severity ->
                        addView(text("Severity: $severity", small = true))
                    }
                    addView(text(item.message))
                    addView(text("Created: ${item.createdAt}", small = true))
                    item.alertId?.let { alertId ->
                        addView(text("Alert ID: $alertId", small = true))
                    }
                    if (NotificationPresentation.canViewServiceRequest(item)) {
                        addView(button("View service request").apply {
                            setOnClickListener {
                                showNotificationServiceRequest(item.serviceRequestId.orEmpty())
                            }
                        })
                    }
                    if (!item.isRead) {
                        addView(button("Mark as read").apply {
                            setOnClickListener { markNotificationRead(item.id) }
                        })
                    }
                })
            }
        }

        setContentView(scroll(content))
    }

    private fun markNotificationRead(notificationId: String) {
        val token = sessionStore.token ?: return showLoginScreen()
        showLoading("Marking notification as read...")

        runAsync(
            task = {
                apiClient.markNotificationRead(token, notificationId)
            },
            onSuccess = {
                showNotifications("Notification marked as read.")
            },
            onError = { error ->
                showErrorScreen("Could not update notification: ${error.userMessage()}") {
                    showNotifications()
                }
            },
        )
    }

    private fun showNotificationServiceRequest(requestId: String) {
        val token = sessionStore.token ?: return showLoginScreen()
        if (requestId.isBlank()) {
            showErrorScreen("This notification does not reference a service request.") {
                showNotifications()
            }
            return
        }

        showLoading("Loading service request...")
        runAsync(
            task = {
                apiClient.listServiceRequests(token)
                    .firstOrNull { request -> request.id == requestId }
            },
            onSuccess = { request ->
                if (request == null) {
                    showErrorScreen("The referenced service request is no longer available.") {
                        showNotifications()
                    }
                } else {
                    showNotificationServiceRequestScreen(request)
                }
            },
            onError = { error ->
                showErrorScreen("Could not load service request: ${error.userMessage()}") {
                    showNotifications()
                }
            },
        )
    }

    private fun showNotificationServiceRequestScreen(request: ServiceRequest) {
        val content = verticalLayout()
        content.addView(title("Service Request"))
        content.addView(button("Back to notifications").apply {
            setOnClickListener { showNotifications() }
        })
        content.addView(button("Open vehicle status").apply {
            setOnClickListener { showVehicleDetails(request.vehicleId) }
        })
        content.addView(card {
            addView(subtitle(request.title))
            addView(text("Priority: ${request.priority.uppercase()}"))
            addView(text("Status: ${request.status.replace('_', ' ').uppercase()}"))
            addView(text(request.description))
            if (request.sourceAlertId != null) {
                addView(info("Created from vehicle alert"))
            }
            if (request.assignedSpecialistId != null) {
                addView(info("Technical specialist assigned"))
            } else {
                addView(info("No specialist assigned yet"))
            }
            request.resultSummary?.let { result ->
                addView(info("Result: $result"))
            }
            addServiceRequestTimestamps(request)
        })

        setContentView(scroll(content))
    }

    private fun showVehicleDetails(vehicleId: String) {
        val token = sessionStore.token ?: return showLoginScreen()
        showLoading("Loading vehicle status...")

        runAsync(
            task = {
                val status = apiClient.getVehicleStatus(token, vehicleId)
                val thresholds = apiClient.listVehicleThresholds(token, vehicleId)
                val alerts = apiClient.listVehicleAlerts(token, vehicleId, 50)
                val serviceRequests = apiClient.listServiceRequests(token)
                    .filter { request -> request.vehicleId == vehicleId }
                VehicleDetailData(status, thresholds, alerts, serviceRequests)
            },
            onSuccess = { result ->
                showVehicleStatusScreen(
                    result.status,
                    result.thresholds,
                    result.alerts,
                    result.serviceRequests,
                )
            },
            onError = { error ->
                showErrorScreen(error.userMessage()) {
                    val user = currentUser
                    if (user == null) {
                        showLoginScreen()
                    } else {
                        showVehiclesScreen(user, vehicles)
                    }
                }
            },
        )
    }

    private fun showTelemetryHistory(vehicleId: String) {
        val token = sessionStore.token ?: return showLoginScreen()
        showLoading("Loading recent telemetry...")

        runAsync(
            task = {
                apiClient.listVehicleTelemetry(token, vehicleId)
            },
            onSuccess = { records ->
                showTelemetryHistoryScreen(vehicleId, records)
            },
            onError = { error ->
                showErrorScreen("Could not load recent telemetry: ${error.userMessage()}") {
                    showVehicleDetails(vehicleId)
                }
            },
        )
    }

    private fun showTelemetryHistoryScreen(vehicleId: String, records: List<TelemetryRecord>) {
        val content = verticalLayout()
        content.addView(title("Recent Telemetry"))
        content.addView(button("Back to status").apply {
            setOnClickListener { showVehicleDetails(vehicleId) }
        })
        content.addView(button("Refresh telemetry").apply {
            setOnClickListener { showTelemetryHistory(vehicleId) }
        })

        if (records.isEmpty()) {
            content.addView(emptyState("No telemetry history yet. New records will appear here after the vehicle device sends data."))
        } else {
            records.forEach { telemetry ->
                content.addView(card {
                    addView(text("Measured at: ${telemetry.measuredAt}", small = true))
                    addTelemetryMetrics(telemetry)
                })
            }
        }

        setContentView(scroll(content))
    }

    private fun showMaintenanceHistory(vehicleId: String) {
        val token = sessionStore.token ?: return showLoginScreen()
        showLoading("Loading maintenance history...")

        runAsync(
            task = {
                apiClient.listMaintenanceRecords(token, vehicleId)
            },
            onSuccess = { records ->
                showMaintenanceHistoryScreen(vehicleId, records)
            },
            onError = { error ->
                showErrorScreen("Could not load maintenance history: ${error.userMessage()}") {
                    showVehicleDetails(vehicleId)
                }
            },
        )
    }

    private fun showMaintenanceHistoryScreen(vehicleId: String, records: List<MaintenanceRecord>) {
        val content = verticalLayout()
        content.addView(title("Maintenance History"))
        content.addView(button("Back to status").apply {
            setOnClickListener { showVehicleDetails(vehicleId) }
        })
        content.addView(button("Refresh maintenance").apply {
            setOnClickListener { showMaintenanceHistory(vehicleId) }
        })

        if (records.isEmpty()) {
            content.addView(emptyState("No maintenance records found for this vehicle yet."))
        } else {
            records.forEach { record ->
                content.addView(card {
                    addView(subtitle(record.title))
                    addView(text("Service date: ${record.serviceDate}", small = true))
                    addView(text(record.description))
                    addView(text("Created: ${record.createdAt}", small = true))
                })
            }
        }

        setContentView(scroll(content))
    }

    private fun showServiceRequests(vehicleId: String, successMessage: String? = null) {
        val token = sessionStore.token ?: return showLoginScreen()
        showLoading("Loading service requests...")

        runAsync(
            task = {
                apiClient.listServiceRequests(token)
                    .filter { request -> request.vehicleId == vehicleId }
            },
            onSuccess = { requests ->
                showServiceRequestsScreen(vehicleId, requests, successMessage)
            },
            onError = { error ->
                showErrorScreen("Could not load service requests: ${error.userMessage()}") {
                    showVehicleDetails(vehicleId)
                }
            },
        )
    }

    private fun showServiceRequestsScreen(
        vehicleId: String,
        requests: List<ServiceRequest>,
        successMessage: String? = null,
    ) {
        val content = verticalLayout()
        content.addView(title("Service Requests"))
        content.addView(button("Back to status").apply {
            setOnClickListener { showVehicleDetails(vehicleId) }
        })
        content.addView(button("Refresh requests").apply {
            setOnClickListener { showServiceRequests(vehicleId) }
        })
        content.addView(button("Create manual request").apply {
            setOnClickListener {
                showServiceRequestForm(
                    vehicleId,
                    ServiceRequestDraft(
                        title = "",
                        description = "",
                        priority = "normal",
                    ),
                )
            }
        })

        if (!successMessage.isNullOrBlank()) {
            content.addView(info(successMessage).apply {
                setTextColor(Color.rgb(34, 139, 92))
            })
        }

        if (requests.isEmpty()) {
            content.addView(emptyState("No service requests for this vehicle yet."))
        } else {
            requests.forEach { request ->
                content.addView(card {
                    addView(subtitle(request.title))
                    addView(text("Priority: ${request.priority.uppercase()}"))
                    addView(text("Status: ${request.status.replace('_', ' ').uppercase()}"))
                    addView(text(request.description))
                    if (request.sourceAlertId != null) {
                        addView(info("Created from vehicle alert"))
                    }
                    if (request.assignedSpecialistId != null) {
                        addView(info("Technical specialist assigned"))
                    }
                    request.resultSummary?.let { result ->
                        addView(info("Result: $result"))
                    }
                    addServiceRequestTimestamps(request)
                    if (request.status == "pending") {
                        addView(button("Cancel request").apply {
                            setOnClickListener { cancelServiceRequest(vehicleId, request.id) }
                        })
                    }
                })
            }
        }

        setContentView(scroll(content))
    }

    private fun showServiceRequestForm(
        vehicleId: String,
        draft: ServiceRequestDraft,
        message: String? = null,
        isError: Boolean = false,
    ) {
        val content = verticalLayout()
        content.addView(title("Create Service Request"))
        content.addView(subtitle("Describe what should be checked by a technical specialist."))

        val titleInput = input("Title", draft.title)
        val descriptionInput = multilineInput("Description", draft.description)
        val priorityInput = prioritySpinner(draft.priority)
        val statusView = text(message.orEmpty(), muted = message.isNullOrBlank())
        val createButton = button("Create request")

        if (!message.isNullOrBlank()) {
            statusView.setTextColor(
                if (isError) Color.rgb(180, 35, 24) else Color.rgb(34, 139, 92),
            )
        }

        if (draft.sourceAlertId != null) {
            content.addView(info("Linked to vehicle alert: ${draft.sourceAlertId}"))
            content.addView(info("Creating this request will not resolve the alert automatically."))
        } else {
            content.addView(info("Manual request. It is not linked to an alert."))
        }

        content.addView(label("Title"))
        content.addView(titleInput)
        content.addView(label("Description"))
        content.addView(descriptionInput)
        content.addView(label("Priority"))
        content.addView(priorityInput)
        content.addView(createButton)
        content.addView(button("Back to status").apply {
            setOnClickListener { showVehicleDetails(vehicleId) }
        })
        content.addView(button("View requests").apply {
            setOnClickListener { showServiceRequests(vehicleId) }
        })
        content.addView(statusView)

        createButton.setOnClickListener {
            val title = titleInput.text.toString().trim()
            val description = descriptionInput.text.toString().trim()
            val priority = priorityInput.selectedItem?.toString() ?: "normal"

            if (title.isBlank() || description.isBlank()) {
                statusView.text = "Title and description are required."
                statusView.setTextColor(Color.rgb(180, 35, 24))
                return@setOnClickListener
            }

            val token = sessionStore.token ?: return@setOnClickListener showLoginScreen()
            val request = ServiceRequestDraft(
                title = title,
                description = description,
                priority = priority,
                sourceAlertId = draft.sourceAlertId,
            )
            createButton.isEnabled = false
            statusView.text = "Creating service request..."
            statusView.setTextColor(Color.rgb(80, 80, 80))

            runAsync(
                task = {
                    apiClient.createServiceRequest(token, vehicleId, request)
                },
                onSuccess = {
                    showServiceRequests(vehicleId, "Service request created.")
                },
                onError = { error ->
                    createButton.isEnabled = true
                    val duplicateHint = if (error is ApiException && error.statusCode == 409) {
                        " An open service request already exists for this alert."
                    } else {
                        ""
                    }
                    statusView.text = error.userMessage() + duplicateHint
                    statusView.setTextColor(Color.rgb(180, 35, 24))
                },
            )
        }

        setContentView(scroll(content))
    }

    private fun cancelServiceRequest(vehicleId: String, requestId: String) {
        val token = sessionStore.token ?: return showLoginScreen()
        showLoading("Cancelling service request...")

        runAsync(
            task = {
                apiClient.cancelServiceRequest(token, requestId)
            },
            onSuccess = {
                showServiceRequests(vehicleId, "Service request cancelled.")
            },
            onError = { error ->
                showErrorScreen("Could not cancel service request: ${error.userMessage()}") {
                    showServiceRequests(vehicleId)
                }
            },
        )
    }

    private fun showVehicleStatusScreen(
        status: VehicleStatus,
        thresholds: List<ThresholdRule>,
        alerts: List<Alert>,
        serviceRequests: List<ServiceRequest>,
    ) {
        val vehicle = status.vehicle
        val alertGroups = AlertLifecyclePresentation.group(alerts)
        val inspectionAlert =
            AlertLifecyclePresentation.latestClearedCriticalWhenInspectionRecommended(
                status.overallStatus,
                alerts,
            )
        val content = verticalLayout()
        content.addView(title("${vehicle.brand} ${vehicle.model}"))
        content.addView(text("Vehicle ID: ${vehicle.id}", small = true))
        content.addView(statusBlock(status.overallStatus))
        inspectionAlert?.let { alert ->
            content.addInspectionRecommendedBanner(alert)
        }
        content.addView(button("Back to vehicles").apply {
            setOnClickListener { currentUser?.let { showVehiclesScreen(it, vehicles) } }
        })
        content.addView(button("Refresh status").apply {
            setOnClickListener { showVehicleDetails(vehicle.id) }
        })
        content.addView(button(notificationButtonLabel()).apply {
            setOnClickListener { showNotifications() }
        })

        content.addView(card {
            addView(subtitle("Assigned Device"))
            val device = status.device
            if (device == null) {
                addView(info("No assigned device found."))
            } else {
                addView(text(device.name ?: "Unnamed device"))
                addView(text("UID: ${device.deviceUid}"))
                addView(text("Status: ${device.status}"))
                addView(text("Last seen: ${device.lastSeenAt ?: "n/a"}"))
            }
        })

        content.addView(card {
            addView(subtitle("Latest Telemetry"))
            val telemetry = status.latestTelemetry
            if (telemetry == null) {
                addView(emptyState("No latest telemetry yet. Start the simulator or wait for the device to send its first record."))
            } else {
                addView(text("Measured at: ${telemetry.measuredAt}", small = true))
                addTelemetryMetrics(telemetry)
            }
        })

        content.addView(card {
            addView(subtitle("Recent Telemetry"))
            addView(info("View the latest telemetry records received for this vehicle."))
            addView(button("Load recent telemetry").apply {
                setOnClickListener { showTelemetryHistory(vehicle.id) }
            })
        })

        content.addView(card {
            addView(subtitle("Maintenance History"))
            addView(info("View service and inspection records for this vehicle."))
            addView(button("Load maintenance history").apply {
                setOnClickListener { showMaintenanceHistory(vehicle.id) }
            })
        })

        content.addView(card {
            addView(subtitle("Service Requests"))
            addView(info("Create diagnostic requests for this vehicle and track current work status."))
            addView(button("View requests").apply {
                setOnClickListener { showServiceRequests(vehicle.id) }
            })
            addView(button("Create manual request").apply {
                setOnClickListener {
                    showServiceRequestForm(
                        vehicle.id,
                        ServiceRequestDraft(
                            title = "",
                            description = "",
                            priority = "normal",
                        ),
                    )
                }
            })
        })

        content.addAlertIncidentSection(
            vehicle.id,
            "Active conditions",
            "Condition is currently detected.",
            alertGroups.active,
            "No active conditions. The vehicle is currently within configured monitoring limits.",
            AlertIncidentSection.ACTIVE,
            serviceRequests,
        )
        content.addAlertIncidentSection(
            vehicle.id,
            "Cleared - awaiting inspection",
            "Telemetry has stabilized, but the root cause is not confirmed repaired. Technical specialist confirmation is required.",
            alertGroups.cleared,
            "No cleared incidents are awaiting inspection.",
            AlertIncidentSection.CLEARED,
            serviceRequests,
        )
        content.addAlertIncidentSection(
            vehicle.id,
            "Resolved incidents",
            "Specialist-confirmed incident history.",
            alertGroups.resolved,
            "No resolved incidents are recorded for this vehicle.",
            AlertIncidentSection.RESOLVED,
            serviceRequests,
        )
        if (alertGroups.historicalOther.isNotEmpty()) {
            content.addAlertIncidentSection(
                vehicle.id,
                "Other incidents",
                "Historical incidents with a newer lifecycle status.",
                alertGroups.historicalOther,
                "No other incidents are recorded for this vehicle.",
                AlertIncidentSection.OTHER,
                serviceRequests,
            )
        }

        content.addView(card {
            addView(subtitle("Read-only Thresholds"))
            if (thresholds.isEmpty()) {
                addView(emptyState("No thresholds configured for this vehicle yet."))
            } else {
                thresholds.forEach { threshold ->
                    addView(text("${threshold.metric} / ${threshold.severity}: ${threshold.value} ${threshold.unit}"))
                    if (threshold.description.isNotBlank()) {
                        addView(text(threshold.description, small = true))
                    }
                }
            }
            addView(info("Threshold values are technical monitoring limits and are not editable in the owner mobile app."))
        })

        setContentView(scroll(content))
    }

    private fun LinearLayout.addInspectionRecommendedBanner(alert: Alert) {
        addView(card {
            setBackgroundColor(Color.rgb(255, 247, 237))
            addView(subtitle("Current telemetry is normal, but inspection is still recommended.").apply {
                setTextColor(Color.rgb(154, 52, 18))
            })
            addView(text("Incident: ${AlertLifecyclePresentation.readableParameter(alert.type)}"))
            addView(text("Occurrences: ${alert.occurrenceCount}", small = true))
            addView(text("Last triggered: ${AlertLifecyclePresentation.displayTimestamp(alert.lastTriggeredAt)}", small = true))
            addView(text("Cleared: ${AlertLifecyclePresentation.displayTimestamp(alert.clearedAt)}", small = true))
        })
    }

    private fun LinearLayout.addAlertIncidentSection(
        vehicleId: String,
        title: String,
        description: String,
        alerts: List<Alert>,
        emptyMessage: String,
        section: AlertIncidentSection,
        serviceRequests: List<ServiceRequest>,
    ) {
        addView(card {
            addView(subtitle(title))
            addView(info(description))

            if (alerts.isEmpty()) {
                addView(emptyState(emptyMessage))
            } else {
                alerts.forEach { alert ->
                    addIncidentBlock(vehicleId, alert, section, serviceRequests)
                }
            }
        })
    }

    private fun LinearLayout.addIncidentBlock(
        vehicleId: String,
        alert: Alert,
        section: AlertIncidentSection,
        serviceRequests: List<ServiceRequest>,
    ) {
        val block = verticalLayout().apply {
            setBackgroundColor(Color.rgb(248, 251, 255))
            val margin = 6.dp()
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                setMargins(0, margin, 0, margin)
            }
            setPadding(12.dp(), 10.dp(), 12.dp(), 10.dp())

            addView(subtitle(AlertLifecyclePresentation.readableParameter(alert.type)))
            addView(text("Status: ${alert.status.replace('_', ' ').uppercase()}"))
            addView(text("Maximum severity: ${alert.severity.uppercase()}"))
            if (section == AlertIncidentSection.ACTIVE) {
                addView(text("Current severity: ${(alert.currentSeverity ?: "n/a").uppercase()}"))
            }
            addView(text("Occurrence count: ${alert.occurrenceCount}"))
            addView(text(alert.message))
            alert.recommendation?.let { addView(info("Recommendation: $it")) }
            addView(text("Created: ${AlertLifecyclePresentation.displayTimestamp(alert.createdAt)}", small = true))
            addView(text("Last triggered: ${AlertLifecyclePresentation.displayTimestamp(alert.lastTriggeredAt)}", small = true))

            if (section == AlertIncidentSection.CLEARED || section == AlertIncidentSection.RESOLVED) {
                addView(text("Cleared: ${AlertLifecyclePresentation.displayTimestamp(alert.clearedAt)}", small = true))
            }
            if (section == AlertIncidentSection.RESOLVED) {
                addView(text("Resolved: ${AlertLifecyclePresentation.displayTimestamp(alert.resolvedAt)}", small = true))
            }
            if (section == AlertIncidentSection.OTHER) {
                alert.clearedAt?.let {
                    addView(text("Cleared: ${AlertLifecyclePresentation.displayTimestamp(it)}", small = true))
                }
                alert.resolvedAt?.let {
                    addView(text("Resolved: ${AlertLifecyclePresentation.displayTimestamp(it)}", small = true))
                }
            }

            if (alert.recoveryStreak > 0) {
                addView(info("Stabilization progress: ${alert.recoveryStreak} recovery sample${if (alert.recoveryStreak == 1) "" else "s"} in a row."))
            }

            if (section == AlertIncidentSection.CLEARED) {
                addView(info("Telemetry has stabilized, but the root cause is not confirmed repaired. Technical specialist confirmation is required."))
            }

            if (section == AlertIncidentSection.ACTIVE || section == AlertIncidentSection.CLEARED) {
                if (alert.isServiceRequestEligible()) {
                    val openLinkedRequest =
                        AlertLifecyclePresentation.openLinkedServiceRequest(
                            alert,
                            serviceRequests,
                        )
                    if (openLinkedRequest == null) {
                        addView(button("Create service request").apply {
                            setOnClickListener {
                                showServiceRequestForm(
                                    vehicleId,
                                    ServiceRequestDefaults.fromAlert(alert),
                                )
                            }
                        })
                    } else {
                        addView(info("Open linked service request: ${openLinkedRequest.status.replace('_', ' ').uppercase()}"))
                    }
                }
            }

            if (section == AlertIncidentSection.RESOLVED) {
                addView(info(AlertLifecyclePresentation.resolvedHistoryLabel(alert)))
                alert.resolutionNote?.let { note ->
                    addView(info("Resolution note: $note"))
                }
                AlertLifecyclePresentation
                    .linkedResolutionServiceRequest(alert, serviceRequests)
                    ?.let { request ->
                        addView(info("Linked request: ${request.title}"))
                        addView(info("Request status: ${request.status.replace('_', ' ').uppercase()}"))
                        request.resultSummary?.let { result ->
                            addView(info("Result: $result"))
                        }
                    }
            }
        }

        addView(block)
    }

    private fun showLoading(message: String) {
        val content = verticalLayout()
        content.gravity = android.view.Gravity.CENTER
        content.addView(ProgressBar(this))
        content.addView(text(message))
        setContentView(content)
    }

    private fun showErrorScreen(message: String, onBack: () -> Unit) {
        val content = verticalLayout()
        content.addView(title("Something went wrong"))
        content.addView(text(message))
        content.addView(button("Back").apply { setOnClickListener { onBack() } })
        setContentView(scroll(content))
    }

    private fun <T> runAsync(task: () -> T, onSuccess: (T) -> Unit, onError: (Exception) -> Unit) {
        executor.execute {
            try {
                val result = task()
                mainHandler.post { onSuccess(result) }
            } catch (error: Exception) {
                mainHandler.post { onError(error) }
            }
        }
    }

    private fun Exception.userMessage(): String {
        return message ?: "Unexpected error"
    }

    private fun scroll(content: LinearLayout): ScrollView {
        return ScrollView(this).apply {
            setBackgroundColor(Color.rgb(245, 247, 250))
            addView(content)
        }
    }

    private fun verticalLayout(): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(20.dp(), 24.dp(), 20.dp(), 24.dp())
        }
    }

    private fun statusBlock(status: String): LinearLayout {
        val normalizedStatus = when (status.lowercase()) {
            "critical" -> "CRITICAL"
            "warning" -> "WARNING"
            "unknown" -> "UNKNOWN"
            else -> "NORMAL"
        }

        return verticalLayout().apply {
            setBackgroundColor(statusColor(normalizedStatus))
            val margin = 8.dp()
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                setMargins(0, margin, 0, margin)
            }
            setPadding(16.dp(), 14.dp(), 16.dp(), 14.dp())
            addView(text("Overall status", small = true).apply {
                setTextColor(Color.WHITE)
            })
            addView(text(normalizedStatus).apply {
                textSize = 24f
                setTextColor(Color.WHITE)
            })
            if (normalizedStatus == "UNKNOWN") {
                addView(text("Waiting for the first telemetry reading", small = true).apply {
                    setTextColor(Color.WHITE)
                })
            }
        }
    }

    private fun statusColor(status: String): Int {
        return when (status) {
            "CRITICAL" -> Color.rgb(180, 35, 24)
            "WARNING" -> Color.rgb(181, 118, 20)
            "UNKNOWN" -> Color.rgb(92, 104, 120)
            else -> Color.rgb(34, 139, 92)
        }
    }

    private fun notificationButtonLabel(): String {
        return if (notificationUnreadCount > 0) {
            "Notifications ($notificationUnreadCount unread)"
        } else {
            "Notifications"
        }
    }

    private fun registrationValidationError(
        baseUrl: String,
        fullName: String,
        email: String,
        password: String,
        confirmPassword: String,
    ): String? {
        if (baseUrl.isBlank() || fullName.isBlank() || email.isBlank() || password.isBlank() || confirmPassword.isBlank()) {
            return "Backend URL, full name, email, password, and confirmation are required."
        }
        if (!looksLikeEmail(email)) {
            return "Enter a valid email address."
        }
        if (!isStrongPassword(password)) {
            return "Password must be at least 8 characters and include uppercase, lowercase, number, and symbol."
        }
        if (password != confirmPassword) {
            return "Password confirmation does not match."
        }
        return null
    }

    private fun looksLikeEmail(value: String): Boolean {
        val atIndex = value.indexOf('@')
        val dotIndex = value.lastIndexOf('.')
        return atIndex > 0 && dotIndex > atIndex + 1 && dotIndex < value.length - 1
    }

    private fun isStrongPassword(value: String): Boolean {
        return value.length >= 8 &&
            value.any { it.isUpperCase() } &&
            value.any { it.isLowerCase() } &&
            value.any { it.isDigit() } &&
            value.any { !it.isLetterOrDigit() && !it.isWhitespace() }
    }

    private fun isValidActivationCode(value: String): Boolean {
        val normalized = value.trim().uppercase().replace(" ", "")
        return Regex("^[A-HJ-NP-Z2-9]{4}-?[A-HJ-NP-Z2-9]{4}$").matches(normalized)
    }

    private fun Alert.isServiceRequestEligible(): Boolean {
        return AlertLifecyclePresentation.isWarningOrCritical(this)
    }

    private fun LinearLayout.addServiceRequestTimestamps(request: ServiceRequest) {
        addView(text("Created: ${request.createdAt}", small = true))
        request.assignedAt?.let { addView(text("Assigned: $it", small = true)) }
        request.startedAt?.let { addView(text("Started: $it", small = true)) }
        request.completedAt?.let { addView(text("Completed: $it", small = true)) }
        request.cancelledAt?.let { addView(text("Cancelled: $it", small = true)) }
    }

    private fun LinearLayout.addTelemetryMetrics(telemetry: TelemetryRecord) {
        addView(metricRow("Engine temperature", "${telemetry.engineTemperature} C"))
        addView(metricRow("Battery voltage", "${telemetry.batteryVoltage} V"))
        addView(metricRow("Vibration level", telemetry.vibrationLevel.toString()))
        addView(metricRow("RPM", telemetry.rpm.toString()))
        addView(metricRow("Speed", "${telemetry.speed} km/h"))
        addView(metricRow("Fuel level", "${telemetry.fuelLevel}%"))
    }

    private fun metricRow(name: String, value: String): LinearLayout {
        return LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, 6.dp(), 0, 6.dp())

            addView(text(name, small = true).apply {
                setTextColor(Color.rgb(92, 104, 120))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
            addView(text(value).apply {
                gravity = Gravity.END
                setTextColor(Color.rgb(23, 32, 51))
                layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            })
        }
    }

    private fun emptyState(message: String): TextView {
        return info(message).apply {
            setBackgroundColor(Color.rgb(239, 243, 248))
            setPadding(12.dp(), 10.dp(), 12.dp(), 10.dp())
        }
    }

    private fun card(builder: LinearLayout.() -> Unit): LinearLayout {
        return verticalLayout().apply {
            setBackgroundColor(Color.WHITE)
            val margin = 8.dp()
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).apply {
                setMargins(0, margin, 0, margin)
            }
            setPadding(16.dp(), 16.dp(), 16.dp(), 16.dp())
            builder()
        }
    }

    private fun title(value: String): TextView {
        return text(value).apply {
            textSize = 26f
            setTextColor(Color.rgb(30, 58, 138))
        }
    }

    private fun subtitle(value: String): TextView {
        return text(value).apply {
            textSize = 19f
            setTextColor(Color.rgb(23, 32, 51))
        }
    }

    private fun label(value: String): TextView {
        return text(value, small = true).apply {
            setTextColor(Color.rgb(80, 80, 80))
        }
    }

    private fun info(value: String): TextView {
        return text(value, small = true).apply {
            setTextColor(Color.rgb(92, 104, 120))
        }
    }

    private fun text(value: String, small: Boolean = false, muted: Boolean = false): TextView {
        return TextView(this).apply {
            text = value
            textSize = if (small) 13f else 16f
            setTextColor(if (muted) Color.rgb(92, 104, 120) else Color.rgb(23, 32, 51))
            setPadding(0, 4.dp(), 0, 4.dp())
        }
    }

    private fun input(hint: String, value: String = ""): EditText {
        return EditText(this).apply {
            this.hint = hint
            setText(value)
            setSingleLine()
        }
    }

    private fun multilineInput(hint: String, value: String = ""): EditText {
        return EditText(this).apply {
            this.hint = hint
            setText(value)
            minLines = 4
            inputType = InputType.TYPE_CLASS_TEXT or
                InputType.TYPE_TEXT_FLAG_MULTI_LINE or
                InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
            gravity = Gravity.TOP
        }
    }

    private fun prioritySpinner(priority: String): Spinner {
        val options = listOf("low", "normal", "high")
        return Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity,
                android.R.layout.simple_spinner_dropdown_item,
                options,
            )
            setSelection(options.indexOf(priority).takeIf { it >= 0 } ?: 1)
        }
    }

    private fun button(label: String): Button {
        return Button(this).apply {
            text = label
            isAllCaps = false
        }
    }

    private fun Int.dp(): Int {
        return (this * resources.displayMetrics.density).toInt()
    }
}
