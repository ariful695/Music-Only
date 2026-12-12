package com.metrolist.music.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage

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
    onNext: () -> Unit = {},
    shuffleEnabled: Boolean = false,
    repeatEnabled: Boolean = false,
    onToggleShuffle: () -> Unit = {},
    onToggleRepeat: () -> Unit = {},
    onShare: () -> Unit = {},
    onOpenQueue: () -> Unit = {},
    onSleepTimer: () -> Unit = {},
    onMore: () -> Unit = {},
    onCast: () -> Unit = {},
    onVideoMode: () -> Unit = {}
) {
    var isFavorite by remember(trackTitle, artistName) { mutableStateOf(false) }
    var videoMode by remember { mutableStateOf(false) }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        Color(
                            red = accentColor.red * 0.24f,
                            green = accentColor.green * 0.24f,
                            blue = accentColor.blue * 0.24f,
                            alpha = 1f
                        ),
                        Color(0xFF171316),
                        Color(0xFF09090B)
                    )
                )
            )
            .padding(horizontal = 24.dp, vertical = 8.dp)
    ) {
        val artworkSize = minOf(maxWidth * 0.94f, maxHeight * 0.43f, 360.dp)

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
            verticalArrangement = Arrangement.SpaceBetween,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Header: collapse, audio/video mode, cast.
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                PlayerRoundButton(
                    icon = Icons.Default.KeyboardArrowDown,
                    description = "Minimize player",
                    background = accentColor.copy(alpha = 0.30f),
                    onClick = onClose
                )
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(24.dp))
                        .background(accentColor.copy(alpha = 0.22f))
                        .padding(4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    PlayerModeButton(
                        selected = !videoMode,
                        icon = Icons.Default.Headphones,
                        description = "Audio mode",
                        accent = accentColor,
                        onClick = { videoMode = false; onVideoMode() }
                    )
                    PlayerModeButton(
                        selected = videoMode,
                        icon = Icons.Default.Slideshow,
                        description = "Video mode",
                        accent = accentColor,
                        onClick = { videoMode = true; onVideoMode() }
                    )
                }
                PlayerRoundButton(
                    icon = Icons.Default.Cast,
                    description = "Cast",
                    background = accentColor.copy(alpha = 0.30f),
                    onClick = onCast
                )
            }

            // Large square artwork is the visual focus, matching the web player.
            Box(
                modifier = Modifier
                    .size(artworkSize)
                    .clip(RoundedCornerShape(14.dp))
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
                    Icon(
                        Icons.Default.MusicNote,
                        contentDescription = null,
                        tint = Color.White,
                        modifier = Modifier.size(72.dp)
                    )
                }
            }

            // Track information and actions share one horizontal row.
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = trackTitle,
                        color = Color.White,
                        fontSize = 25.sp,
                        lineHeight = 30.sp,
                        fontWeight = FontWeight.ExtraBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text = artistName,
                        color = Color.White.copy(alpha = 0.72f),
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(28.dp))
                        .background(accentColor.copy(alpha = 0.28f)),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = onShare) {
                        Icon(Icons.Default.Share, contentDescription = "Share", tint = Color.White)
                    }
                    Box(Modifier.width(1.dp).height(42.dp).background(Color.Black.copy(alpha = 0.22f)))
                    IconButton(onClick = { isFavorite = !isFavorite }) {
                        Icon(
                            if (isFavorite) Icons.Default.Favorite else Icons.Default.FavoriteBorder,
                            contentDescription = if (isFavorite) "Remove from favourites" else "Add to favourites",
                            tint = if (isFavorite) accentColor else Color.White
                        )
                    }
                }
            }

            // Seekbar and timestamps.
            Column(modifier = Modifier.fillMaxWidth()) {
                Slider(
                    value = progress.coerceIn(0f, 1f),
                    onValueChange = onSeek,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(30.dp),
                    colors = SliderDefaults.colors(
                        thumbColor = accentColor,
                        activeTrackColor = accentColor,
                        inactiveTrackColor = accentColor.copy(alpha = 0.28f)
                    )
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(formatPlayerTime(currentPositionSec), color = Color.White.copy(alpha = 0.72f), fontSize = 13.sp)
                    Text(formatPlayerTime(durationSec.toFloat()), color = Color.White.copy(alpha = 0.72f), fontSize = 13.sp)
                }
            }

            // Primary transport controls.
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                PlayerRoundButton(
                    icon = Icons.Default.SkipPrevious,
                    description = "Previous track",
                    background = accentColor.copy(alpha = 0.34f),
                    iconSize = 34.dp,
                    buttonSize = 64.dp,
                    onClick = onPrevious
                )
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .padding(horizontal = 12.dp)
                        .height(64.dp)
                        .clickable(onClick = onPlayPause),
                    shape = CircleShape,
                    color = accentColor
                ) {
                    Row(
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        AnimatedContent(
                            targetState = isPlaying,
                                                        label = "play-pause"
                        ) { playing ->
                            Icon(
                                if (playing) Icons.Default.Pause else Icons.Default.PlayArrow,
                                contentDescription = if (playing) "Pause" else "Play",
                                tint = Color.Black,
                                modifier = Modifier.size(30.dp)
                            )
                        }
                        Spacer(Modifier.width(10.dp))
                        Text(
                            if (isPlaying) "Pause" else "Play",
                            color = Color.Black,
                            fontSize = 23.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
                PlayerRoundButton(
                    icon = Icons.Default.SkipNext,
                    description = "Next track",
                    background = accentColor.copy(alpha = 0.34f),
                    iconSize = 34.dp,
                    buttonSize = 64.dp,
                    onClick = onNext
                )
            }

            // Secondary controls: queue, sleep timer, shuffle, lyrics, repeat, more.
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(bottom = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                PlayerUtilityButton(Icons.Default.QueueMusic, "Queue", onOpenQueue)
                PlayerUtilityButton(Icons.Default.Bedtime, "Sleep timer", onSleepTimer)
                PlayerUtilityButton(
                    Icons.Default.Shuffle,
                    "Shuffle",
                    onToggleShuffle,
                    selected = shuffleEnabled,
                    accent = accentColor
                )
                PlayerUtilityButton(
                    Icons.Default.Lyrics,
                    "Lyrics",
                    onOpenLyrics,
                    selected = false,
                    accent = accentColor
                )
                PlayerUtilityButton(
                    Icons.Default.Repeat,
                    "Repeat",
                    onToggleRepeat,
                    selected = repeatEnabled,
                    accent = accentColor
                )
                PlayerUtilityButton(Icons.Default.MoreVert, "More options", onMore)
            }
        }
    }
}

@Composable
private fun PlayerRoundButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    description: String,
    background: Color,
    iconSize: androidx.compose.ui.unit.Dp = 27.dp,
    buttonSize: androidx.compose.ui.unit.Dp = 48.dp,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(buttonSize)
            .clip(CircleShape)
            .background(background)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = description, tint = Color.White, modifier = Modifier.size(iconSize))
    }
}

@Composable
private fun PlayerModeButton(
    selected: Boolean,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    description: String,
    accent: Color,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(width = 58.dp, height = 48.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(if (selected) accent else Color.Transparent)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = description, tint = if (selected) Color.Black else Color.White, modifier = Modifier.size(25.dp))
    }
}

@Composable
private fun PlayerUtilityButton(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    description: String,
    onClick: () -> Unit,
    selected: Boolean = false,
    accent: Color = Color.White
) {
    Box(
        modifier = Modifier
            .size(46.dp)
            .clip(RoundedCornerShape(13.dp))
            .background(if (selected) accent else Color.White.copy(alpha = 0.13f))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = description, tint = if (selected) Color.Black else Color.White, modifier = Modifier.size(23.dp))
    }
}

private fun formatPlayerTime(seconds: Float): String {
    val safeSeconds = seconds.toInt().coerceAtLeast(0)
    return "${safeSeconds / 60}:${(safeSeconds % 60).toString().padStart(2, '0')}"
}
