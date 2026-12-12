@file:JvmName("NativeMiniWavyArtworkRingFile")
package com.metrolist.music.components

import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import kotlin.math.*

/**
 * Mirrors TypeScript `src/utils/miniPlayerRing.ts`:
 * Draws the Metrolist scalloped wavy circular progress ring around mini-player artwork.
 */
@Composable
fun NativeMiniWavyArtworkRing(
    progressPercent: Float,
    isPlaying: Boolean,
    primaryColor: Color,
    trackBgColor: Color,
    modifier: Modifier = Modifier
) {
    val infiniteTransition = rememberInfiniteTransition(label = "wavy")
    val phase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2 * Math.PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(1100, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "phase"
    )

    val amplitude = if (isPlaying) 1.55f else 0f
    val waveCount = 9

    Box(modifier = modifier.size(48.dp), contentAlignment = androidx.compose.ui.Alignment.Center) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val cx = size.width / 2f
            val cy = size.height / 2f
            val radius = minOf(cx, cy) - 4f
            val sweepAngle = (progressPercent / 100f) * 360f

            // Draw remaining background ring
            drawCircle(color = trackBgColor, radius = radius, style = Stroke(width = 2.4f))

            // Draw active wavy progress arc
            val path = Path()
            val steps = 72
            val maxStep = (steps * (progressPercent / 100f)).toInt()

            for (i in 0..maxStep) {
                val angleDeg = (i.toFloat() / steps) * 360f - 90f
                val angleRad = Math.toRadians(angleDeg.toDouble())
                val waveMod = if (amplitude > 0f) {
                    amplitude * sin(waveCount * angleRad + phase).toFloat()
                } else 0f
                val r = radius + waveMod
                val x = cx + (r * cos(angleRad)).toFloat()
                val y = cy + (r * sin(angleRad)).toFloat()

                if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
            }

            if (maxStep > 0) {
                drawPath(
                    path = path,
                    color = primaryColor,
                    style = Stroke(width = 2.6f, cap = androidx.compose.ui.graphics.StrokeCap.Round)
                )
            }
        }
    }
}
