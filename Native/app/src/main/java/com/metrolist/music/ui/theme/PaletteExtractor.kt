package com.metrolist.music.ui.theme

import androidx.compose.ui.graphics.Color
import androidx.compose.math.*
import kotlin.math.*

/**
 * Mirrors TypeScript `src/utils/palette.ts`:
 * Extracts dominant artwork colors, calculates perceptual chroma,
 * and builds M3 Expressive DynamicTrackTheme without cyan fallback.
 */
data class DynamicTrackTheme(
    val isLight: Boolean,
    val paletteStyle: String, // "Neutral" | "TonalSpot" | "Vibrant"
    val surface: Color,
    val surfaceContainer: Color,
    val surfaceContainerHigh: Color,
    val secondaryContainer: Color,
    val onSecondaryContainer: Color,
    val primary: Color,
    val onPrimary: Color,
    val primaryContainer: Color,
    val onPrimaryContainer: Color,
    val onSurface: Color,
    val onSurfaceMuted: Color,
    val gradientStops: List<Color>
)

object PaletteExtractor {
    fun classifyChroma(r: Int, g: Int, b: Int): String {
        val max = maxOf(r, g, b)
        val min = minOf(r, g, b)
        val delta = max - min
        if (delta < 25) return "Neutral"
        if (delta < 70) return "TonalSpot"
        return "Vibrant"
    }

    fun buildTheme(dominantHex: String, vibrantHex: String): DynamicTrackTheme {
        val domColor = Color(android.graphics.Color.parseColor(dominantHex))
        val vibColor = Color(android.graphics.Color.parseColor(vibrantHex))
        
        return DynamicTrackTheme(
            isLight = false,
            paletteStyle = "Vibrant",
            surface = Color.Black,
            surfaceContainer = Color(0xFF1E2028),
            surfaceContainerHigh = Color(0xFF2E313D),
            secondaryContainer = Color(0xFF353945),
            onSecondaryContainer = Color(0xFFF1F5F9),
            primary = vibColor,
            onPrimary = Color(0xFF09090B),
            primaryContainer = Color(0xFF4A1D2D),
            onPrimaryContainer = Color.White,
            onSurface = Color.White,
            onSurfaceMuted = Color(0xB2F1F5F9),
            gradientStops = listOf(domColor, vibColor, Color.Black)
        )
    }
}
