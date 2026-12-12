package com.metrolist.music.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.text.font.FontWeight
import kotlin.math.PI
import kotlin.math.sin

@Composable
fun FullMusicPlayer(
    trackTitle: String,
    artistName: String,
    albumArt: String,
    isPlaying: Boolean,
    progress: Float,
    accentColor: Color,
    onPlayPause: () -> Unit,
    onClose: () -> Unit,
    onOpenLyrics: () -> Unit,
    onSeek: (Float) -> Unit = {},
    currentPositionSec: Float = 0f,
    durationSec: Int = 0,
    onPrevious: () -> Unit = {},
    onNext: () -> Unit = {}
) {
    var shuffleEnabled by remember { mutableStateOf(false) }
    var repeatEnabled by remember { mutableStateOf(false) }
    val transition = rememberInfiniteTransition(label = "player-visualizer")
    val phase by transition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1800, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "visualizer-phase"
    )

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        accentColor.copy(alpha = 0.32f),
                        Color(0xFF111114),
                        Color(0xFF070708)
                    )
                )
            )
            .padding(horizontal = 22.dp, vertical = 12.dp)
    ) {
        val artworkSize = minOf(maxWidth * 0.78f, maxHeight * 0.43f, 330.dp)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
            verticalArrangement = Arrangement.SpaceBetween,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onClose) {
                    Icon(Icons.Default.KeyboardArrowDown, contentDescription = "Minimize player", tint = Color.White)
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("NOW PLAYING", color = Color.White.copy(alpha = 0.55f), fontSize = 10.sp, letterSpacing = 2.sp)
                    Text("Music", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                }
                IconButton(onClick = onOpenLyrics) {
                    Icon(Icons.Default.Lyrics, contentDescription = "Open lyrics", tint = Color.White)
                }
            }

            Box(
                modifier = Modifier
                    .size(artworkSize)
                    .clip(RoundedCornerShape(26.dp))
                    .background(Color(0xFF202024)),
                contentAlignment = Alignment.Center
            ) {
                if (albumArt.startsWith("http")) {
                    AsyncImage(
                        model = albumArt,
                        contentDescription = "Album artwork",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize()
                    )
                } else {
                    Icon(Icons.Default.MusicNote, contentDescription = null, tint = Color.White, modifier = Modifier.size(72.dp))
                }
            }

            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text(
                    text = trackTitle,
                    color = Color.White,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1
                )
                Spacer(Modifier.height(5.dp))
                Text(
                    text = artistName,
                    color = Color.White.copy(alpha = 0.66f),
                    fontSize = 15.sp,
                    maxLines = 1
                )
                Spacer(Modifier.height(14.dp))
                Canvas(
                    modifier = Modifier
                        .fillMaxWidth(0.48f)
                        .height(25.dp)
                ) {
                    val count = 25
                    val gap = 4.dp.toPx()
                    val barWidth = (size.width - gap * (count - 1)) / count
                    for (index in 0 until count) {
                        val wave = (sin(phase + index * 0.48f) * 0.5f + 0.5f)
                        val modulation = if (isPlaying) wave else 0.12f
                        val barHeight = (size.height * (0.16f + modulation * 0.84f)).coerceAtLeast(3.dp.toPx())
                        drawRoundRect(
                            color = Color.White.copy(alpha = if (isPlaying) 0.82f else 0.24f),
                            topLeft = Offset(index * (barWidth + gap), (size.height - barHeight) / 2f),
                            size = Size(barWidth, barHeight),
                            cornerRadius = androidx.compose.ui.geometry.CornerRadius(barWidth / 2f)
                        )
                    }
                }
            }

            Column(modifier = Modifier.fillMaxWidth()) {
                Slider(
                    value = progress.coerceIn(0f, 1f),
                    onValueChange = onSeek,
                    modifier = Modifier.fillMaxWidth(),
                    colors = SliderDefaults.colors(
                        thumbColor = Color.White,
                        activeTrackColor = Color.White,
                        inactiveTrackColor = Color.White.copy(alpha = 0.24f)
                    )
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 2.dp),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(formatPlayerTime(currentPositionSec), color = Color.White.copy(alpha = 0.6f), fontSize = 11.sp)
                    Text(formatPlayerTime(durationSec.toFloat()), color = Color.White.copy(alpha = 0.6f), fontSize = 11.sp)
                }
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = { shuffleEnabled = !shuffleEnabled }) {
                    Icon(Icons.Default.Shuffle, contentDescription = "Shuffle", tint = if (shuffleEnabled) accentColor else Color.White.copy(alpha = 0.65f))
                }
                IconButton(onClick = onPrevious) {
                    Icon(Icons.Default.SkipPrevious, contentDescription = "Previous track", tint = Color.White, modifier = Modifier.size(30.dp))
                }
                Box(
                    modifier = Modifier
                        .size(68.dp)
                        .clip(CircleShape)
                        .background(Color.White)
                        .clickable { onPlayPause() },
                    contentAlignment = Alignment.Center
                ) {
                    AnimatedContent(targetState = isPlaying, label = "play-pause-icon") { playing ->
                        Icon(
                            imageVector = if (playing) Icons.Default.Pause else Icons.Default.PlayArrow,
                            contentDescription = if (playing) "Pause" else "Play",
                            tint = Color.Black,
                            modifier = Modifier.size(34.dp)
                        )
                    }
                }
                IconButton(onClick = onNext) {
                    Icon(Icons.Default.SkipNext, contentDescription = "Next track", tint = Color.White, modifier = Modifier.size(30.dp))
                }
                IconButton(onClick = { repeatEnabled = !repeatEnabled }) {
                    Icon(Icons.Default.Repeat, contentDescription = "Repeat", tint = if (repeatEnabled) accentColor else Color.White.copy(alpha = 0.65f))
                }
            }
        }
    }
}

private fun formatPlayerTime(seconds: Float): String {
    val safeSeconds = seconds.toInt().coerceAtLeast(0)
    return "${safeSeconds / 60}:${(safeSeconds % 60).toString().padStart(2, '0')}"
}
