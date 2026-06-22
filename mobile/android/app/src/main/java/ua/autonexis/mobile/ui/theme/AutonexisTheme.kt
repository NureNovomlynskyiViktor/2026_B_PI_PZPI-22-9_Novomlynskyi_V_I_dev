package ua.autonexis.mobile.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object AutonexisColors {
    val DeepNavy = Color(0xFF0B132B)
    val ElectricBlue = Color(0xFF2563EB)
    val LightBlue = Color(0xFF38BDF8)
    val EmeraldGreen = Color(0xFF10B981)
    val Amber = Color(0xFFF59E0B)
    val CriticalRed = Color(0xFFEF4444)
    val LightGray = Color(0xFFF2F4F7)
    val White = Color(0xFFFFFFFF)
    val TextSecondary = Color(0xFF5B6475)
    val Border = Color(0xFFD6DCE8)
}

object AutonexisSpacing {
    val xs = 4.dp
    val sm = 8.dp
    val md = 12.dp
    val lg = 16.dp
    val xl = 24.dp
    val xxl = 32.dp
}

private val AutonexisLightColorScheme = lightColorScheme(
    primary = AutonexisColors.ElectricBlue,
    onPrimary = AutonexisColors.White,
    secondary = AutonexisColors.DeepNavy,
    onSecondary = AutonexisColors.White,
    tertiary = AutonexisColors.LightBlue,
    background = AutonexisColors.LightGray,
    onBackground = AutonexisColors.DeepNavy,
    surface = AutonexisColors.White,
    onSurface = AutonexisColors.DeepNavy,
    surfaceVariant = Color(0xFFE8EEF8),
    onSurfaceVariant = AutonexisColors.TextSecondary,
    outline = AutonexisColors.Border,
    error = AutonexisColors.CriticalRed,
    onError = AutonexisColors.White,
)

private val AutonexisTypography = Typography(
    headlineLarge = Typography().headlineLarge.copy(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 30.sp,
        lineHeight = 36.sp,
    ),
    headlineMedium = Typography().headlineMedium.copy(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 30.sp,
    ),
    titleLarge = Typography().titleLarge.copy(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
    ),
    bodyLarge = Typography().bodyLarge.copy(fontFamily = FontFamily.SansSerif),
    bodyMedium = Typography().bodyMedium.copy(fontFamily = FontFamily.SansSerif),
    labelLarge = Typography().labelLarge.copy(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
    ),
)

private val AutonexisShapes = Shapes(
    small = androidx.compose.foundation.shape.RoundedCornerShape(8.dp),
    medium = androidx.compose.foundation.shape.RoundedCornerShape(14.dp),
    large = androidx.compose.foundation.shape.RoundedCornerShape(22.dp),
)

@Composable
fun AutonexisTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = AutonexisLightColorScheme,
        typography = AutonexisTypography,
        shapes = AutonexisShapes,
        content = content,
    )
}
