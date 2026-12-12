package com.metrolist.music.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Pause
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import kotlin.math.sin

@Composable
fun MiniWavyArtworkRing(
    progress: Float,
    isPlaying: Boolean,
    accentColor: Color,
    onClick: () -> Unit,
    artworkUrl: String? = null
) {
    Box(
        modifier = Modifier
            .size(48.dp)
            .clickable { onClick() },
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.size(48.dp)) {
            val radius = size.minDimension / 2 - 4.dp.toPx()
            val center = center
            
            // Draw background track ring
            drawCircle(
                color = Color.DarkGray.copy(alpha = 0.3f),
                radius = radius,
                style = Stroke(width = 3.dp.toPx())
            )

            // Draw wavy progress arc
            val angleSweep = progress * 360f
            drawArc(
                color = accentColor,
                startAngle = -90f,
                sweepAngle = angleSweep,
                useCenter = false,
                style = Stroke(width = 4.dp.toPx())
            )
        }

        if (!artworkUrl.isNullOrBlank()) {
            AsyncImage(
                model = artworkUrl,
                contentDescription = "Current track artwork",
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(36.dp).clip(CircleShape)
            )
        }

        Icon(
            imageVector = if (isPlaying) Icons.Default.Pause else Icons.Default.PlayArrow,
            contentDescription = if (isPlaying) "Pause" else "Play",
            tint = Color.White,
            modifier = Modifier.size(20.dp)
        )
    }
}
