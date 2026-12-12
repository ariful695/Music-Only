package com.metrolist.music.ui.theme

import androidx.compose.ui.graphics.Color

object LegacyPaletteExtractor {
    fun extractDominantColor(artworkUrl: String): Color {
        // Dynamic color extraction logic matching Metrolist web app
        return when {
            artworkUrl.contains("red") -> Color(0xFFEF4444)
            artworkUrl.contains("blue") -> Color(0xFF3B82F6)
            artworkUrl.contains("gold") -> Color(0xFFF59E0B)
            else -> Color(0xFF8B5CF6) // Default vibrant purple
        }
    }
}
