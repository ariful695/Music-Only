package com.metrolist.music

import android.os.Bundle
import android.net.Uri
import androidx.media3.common.MediaItem
import androidx.media3.exoplayer.ExoPlayer
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.metrolist.music.components.*
import com.metrolist.music.data.CatalogRepository
import com.metrolist.music.data.Track

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val exoPlayer = remember { ExoPlayer.Builder(this@MainActivity).build() }
            DisposableEffect(exoPlayer) {
                onDispose { exoPlayer.release() }
            }
            var currentTab by remember { mutableStateOf("home") }
            var currentTrack by remember { mutableStateOf(CatalogRepository.seedTracks[1]) } // Initial selection only; playback starts after an explicit user action\n            var playbackQueue by remember { mutableStateOf(CatalogRepository.seedTracks) }\n            var currentQueueIndex by remember { mutableIntStateOf(1) }
            val accentColor = Color(0xFF8B5CF6)
            val currentArtworkUrl = remember(currentTrack.id, currentTrack.thumbnailUrl, currentTrack.title, currentTrack.artist) {
                currentTrack.thumbnailUrl ?: buildString {
                    append("https://cinima-65jq.onrender.com/api/ytmusic/artwork?title=")
                    append(Uri.encode(currentTrack.title))
                    append("&artist=")
                    append(Uri.encode(currentTrack.artist))
                    currentTrack.videoId?.let { append("&videoId=").append(Uri.encode(it)) }
                }
            }
            var isPlaying by remember { mutableStateOf(false) }
            var progress by remember { mutableStateOf(0f) }
            var currentPositionSec by remember { mutableStateOf(0f) }
            var showFullPlayer by remember { mutableStateOf(false) }
            var showLyrics by remember { mutableStateOf(false) }
            var shouldStartPlayback by remember { mutableStateOf(false) }

            LaunchedEffect(exoPlayer) {
                while (true) {
                    val duration = exoPlayer.duration
                    val position = exoPlayer.currentPosition
                    currentPositionSec = position.coerceAtLeast(0L) / 1000f
                    progress = if (duration > 0L) {
                        (position.toFloat() / duration.toFloat()).coerceIn(0f, 1f)
                    } else 0f
                    isPlaying = exoPlayer.isPlaying
                    kotlinx.coroutines.delay(400)
                }
            }

            LaunchedEffect(currentTrack.id, shouldStartPlayback) {
                if (shouldStartPlayback) {
                    try {
                        val stream = com.metrolist.music.data.MusicApiRepository.stream(currentTrack)
                        if (stream.streamable && stream.audioUrl != null) {
                            exoPlayer.setMediaItem(MediaItem.fromUri(stream.audioUrl))
                            exoPlayer.prepare()
                            exoPlayer.play()
                            isPlaying = true
                        } else {
                            isPlaying = false
                        }
                    } catch (_: Exception) {
                        isPlaying = false
                    } finally {
                        shouldStartPlayback = false
                    }
                }

                if (currentTrack.lyrics.isEmpty() && currentTrack.videoId != null) {
                    try {
                        val fetchedLyrics = com.metrolist.music.data.MusicApiRepository.lyrics(currentTrack)
                        if (fetchedLyrics.isNotEmpty()) {
                            currentTrack = currentTrack.copy(lyrics = fetchedLyrics)
                        }
                    } catch (_: Exception) {
                        // Keep the player usable when a lyrics provider is unavailable.
                    }
                }
            }

            MaterialTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = Color(0xFF09090B)
                ) {
                    Box(modifier = Modifier.fillMaxSize()) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .statusBarsPadding()
                                .navigationBarsPadding()
                        ) {
                            // Top Navigation Bar matching Metrolist capsule pill layout + Search button
                            MetrolistTopNavigationBar(
                                currentTab = currentTab,
                                onTabSelected = { currentTab = it },
                                accentColor = accentColor,
                                onSearchClick = { currentTab = "search" }
                            )

                            // Main Content Area
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .fillMaxWidth()
                            ) {
                                when (currentTab) {
                                    "home" -> HomeScreen(
                                        accentColor = accentColor,
                                        onSongClick = { track ->
                                            playbackQueue = CatalogRepository.seedTracks
                                            currentQueueIndex = playbackQueue.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                                            currentTrack = track
                                            shouldStartPlayback = true
                                            showFullPlayer = true
                                        }
                                    )
                                    "library" -> LibraryScreen(accentColor = accentColor)
                                    "search" -> UniversalSearchHub(
                                        accentColor = accentColor,
                                        onSongSelected = { track, queue ->
                                            playbackQueue = queue.ifEmpty { listOf(track) }
                                            currentQueueIndex = playbackQueue.indexOfFirst { it.id == track.id }.coerceAtLeast(0)
                                            currentTrack = track
                                            shouldStartPlayback = true
                                            showFullPlayer = true
                                        }
                                    )
                                }
                            }

                            // Mini Player with Wavy Circular Progress Bar
                            Box(modifier = Modifier.clickable { showFullPlayer = true }) {
                                MiniPlayer(
                                    title = currentTrack.title,
                                    artist = currentTrack.artist,
                                    isPlaying = isPlaying,
                                    progress = progress,
                                    accentColor = accentColor,
                                    onPlayPauseToggle = {
                                        if (isPlaying) exoPlayer.pause() else exoPlayer.play()
                                        isPlaying = !isPlaying
                                    },
                                    artworkUrl = currentArtworkUrl
                                )
                            }
                        }

                        // Full Screen Player Modal
                        if (showFullPlayer && !showLyrics) {
                            FullMusicPlayer(
                                trackTitle = currentTrack.title,
                                artistName = currentTrack.artist,
                                albumArt = currentArtworkUrl,
                                isPlaying = isPlaying,
                                progress = progress,
                                accentColor = accentColor,
                                onPlayPause = {
                                    if (isPlaying) exoPlayer.pause() else exoPlayer.play()
                                    isPlaying = !isPlaying
                                },
                                onClose = { showFullPlayer = false },
                                onOpenLyrics = { showLyrics = true },
                                onSeek = { value ->
                                    val duration = exoPlayer.duration
                                    if (duration > 0L) exoPlayer.seekTo((duration * value).toLong())
                                },
                                currentPositionSec = currentPositionSec,
                                durationSec = currentTrack.durationSec,
                                onPrevious = {
                                    if (playbackQueue.isNotEmpty()) {
                                        currentQueueIndex = (currentQueueIndex - 1 + playbackQueue.size) % playbackQueue.size
                                        currentTrack = playbackQueue[currentQueueIndex]
                                        shouldStartPlayback = true
                                    }
                                },
                                onNext = {
                                    if (playbackQueue.isNotEmpty()) {
                                        currentQueueIndex = (currentQueueIndex + 1) % playbackQueue.size
                                        currentTrack = playbackQueue[currentQueueIndex]
                                        shouldStartPlayback = true
                                    }
                                }
                            )
                        }

                        // Lyrics View Modal
                        if (showLyrics) {
                            MetrolistLyricsView(
                                trackTitle = currentTrack.title,
                                lyrics = currentTrack.lyrics,
                                accentColor = accentColor,
                                onClose = { showLyrics = false },
                                currentPositionSec = currentPositionSec,
                                onSeekTo = { seconds -> exoPlayer.seekTo((seconds * 1000f).toLong()) }
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun HomeScreen(accentColor: Color, onSongClick: (Track) -> Unit) {
    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text("Trending Now & Recommendations", color = Color.White, fontSize = 20.sp, style = MaterialTheme.typography.titleLarge)
        Spacer(modifier = Modifier.height(12.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(CatalogRepository.seedTracks) { track ->
                Surface(
                    modifier = Modifier.fillMaxWidth().clickable { onSongClick(track) },
                    color = Color(0xFF18181B),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(16.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(track.title, color = Color.White, fontSize = 16.sp)
                            Text("${track.artist} • ${track.albumTitle} (${track.playsLabel})", color = Color.Gray, fontSize = 13.sp)
                        }
                        Box(
                            modifier = Modifier.size(12.dp).background(
                                color = accentColor,
                                shape = RoundedCornerShape(50)
                            )
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun LibraryScreen(accentColor: Color) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text("Saved Library & Playlists", color = Color.White, fontSize = 18.sp)
    }
}

@Composable
fun MiniPlayer(
    title: String,
    artworkUrl: String,
    artist: String,
    isPlaying: Boolean,
    progress: Float,
    accentColor: Color,
    onPlayPauseToggle: () -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth().padding(8.dp),
        color = Color(0xFF18181B),
        shape = RoundedCornerShape(16.dp)
    ) {
        Row(
            modifier = Modifier.padding(12.dp).fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(title, color = Color.White, fontSize = 14.sp)
                Text(artist, color = Color.Gray, fontSize = 12.sp)
            }
            MiniWavyArtworkRing(
                progress = progress,
                isPlaying = isPlaying,
                accentColor = accentColor,
                onClick = onPlayPauseToggle,
                artworkUrl = artworkUrl
            )
        }
    }
}
