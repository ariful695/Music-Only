package com.metrolist.music

import android.os.Bundle
import android.net.Uri
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.layout.ContentScale
import coil.compose.AsyncImage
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
            var currentTrack by remember { mutableStateOf(CatalogRepository.seedTracks[1]) } // Initial selection only; playback starts after an explicit user action
            var playbackQueue by remember { mutableStateOf(CatalogRepository.seedTracks) }
            var currentQueueIndex by remember { mutableIntStateOf(1) }
            val accentColor = Color(0xFF8B5CF6)
            val currentArtworkUrl = remember(currentTrack.id, currentTrack.thumbnailUrl, currentTrack.title, currentTrack.artist) {
                trackArtworkUrl(currentTrack)
            }
            var isPlaying by remember { mutableStateOf(false) }
            var shuffleEnabled by remember { mutableStateOf(false) }
            var repeatEnabled by remember { mutableStateOf(false) }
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
                                        currentQueueIndex = if (shuffleEnabled && playbackQueue.size > 1) {
                                            (playbackQueue.indices.filter { it != currentQueueIndex }).random()
                                        } else {
                                            (currentQueueIndex + 1) % playbackQueue.size
                                        }
                                        currentTrack = playbackQueue[currentQueueIndex]
                                        shouldStartPlayback = true
                                    }
                                },
                                shuffleEnabled = shuffleEnabled,
                                repeatEnabled = repeatEnabled,
                                onToggleShuffle = { shuffleEnabled = !shuffleEnabled },
                                onToggleRepeat = {
                                    val nextRepeat = !repeatEnabled
                                    repeatEnabled = nextRepeat
                                    exoPlayer.repeatMode = if (nextRepeat) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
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


private fun trackArtworkUrl(track: Track): String {
    val base = "https://cinima-65jq.onrender.com/api/ytmusic"
    return track.thumbnailUrl?.let { "$base/proxy-image?url=${Uri.encode(it)}" }
        ?: "$base/artwork?title=${Uri.encode(track.title)}&artist=${Uri.encode(track.artist)}" +
            (track.videoId?.let { "&videoId=${Uri.encode(it)}" } ?: "")
}

@Composable
fun HomeScreen(accentColor: Color, onSongClick: (Track) -> Unit) {
    var selectedMood by remember { mutableStateOf("All") }
    var liveTracks by remember { mutableStateOf<List<Track>?>(null) }
    var loadingFeed by remember { mutableStateOf(false) }
    val moods = listOf("All", "Energize", "Relax", "Workout", "Focus", "Commute", "Party")

    LaunchedEffect(selectedMood) {
        loadingFeed = true
        try {
            val response = com.metrolist.music.data.MusicApiRepository.home(selectedMood)
            liveTracks = response.tracks.takeIf { response.live && it.isNotEmpty() }
        } catch (_: Exception) {
            liveTracks = null
        } finally {
            loadingFeed = false
        }
    }

    val displayTracks = liveTracks ?: if (selectedMood == "All") {
        CatalogRepository.seedTracks
    } else {
        CatalogRepository.seedTracks.filter { selectedMood in it.moods }.ifEmpty { CatalogRepository.seedTracks }
    }

    Column(modifier = Modifier.fillMaxSize().padding(top = 8.dp)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            moods.forEach { mood ->
                FilterChip(
                    selected = selectedMood == mood,
                    onClick = { selectedMood = mood },
                    label = { Text(mood, fontSize = 12.sp) },
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = Color.White,
                        selectedLabelColor = Color.Black,
                        labelColor = Color.LightGray
                    )
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Quick picks", color = Color.White, fontSize = 21.sp, style = MaterialTheme.typography.titleLarge)
            if (loadingFeed) CircularProgressIndicator(modifier = Modifier.size(17.dp), color = accentColor, strokeWidth = 2.dp)
        }

        LazyRow(
            contentPadding = PaddingValues(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            items(displayTracks.take(8), key = { "quick-${it.id}" }) { track ->
                Column(
                    modifier = Modifier
                        .width(116.dp)
                        .clickable { onSongClick(track) }
                ) {
                    AsyncImage(
                        model = trackArtworkUrl(track),
                        contentDescription = "${track.title} artwork",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(116.dp)
                            .background(Color(0xFF202024), RoundedCornerShape(16.dp))
                    )
                    Spacer(Modifier.height(7.dp))
                    Text(track.title, color = Color.White, fontSize = 13.sp, maxLines = 1)
                    Text(track.artist, color = Color.Gray, fontSize = 11.sp, maxLines = 1)
                }
            }
        }

        Text(
            "Made for your mood",
            color = Color.White,
            fontSize = 18.sp,
            style = MaterialTheme.typography.titleMedium,
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 18.dp)
        )

        LazyColumn(
            modifier = Modifier.weight(1f),
            contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 20.dp),
            verticalArrangement = Arrangement.spacedBy(9.dp)
        ) {
            items(displayTracks, key = { it.id }) { track ->
                Surface(
                    modifier = Modifier.fillMaxWidth().clickable { onSongClick(track) },
                    color = Color(0xFF18181B),
                    shape = RoundedCornerShape(15.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        AsyncImage(
                            model = trackArtworkUrl(track),
                            contentDescription = null,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .size(54.dp)
                                .background(Color(0xFF27272A), RoundedCornerShape(10.dp))
                        )
                        Spacer(Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(track.title, color = Color.White, fontSize = 14.sp, maxLines = 1)
                            Text("${track.artist} · ${track.albumTitle}", color = Color.Gray, fontSize = 12.sp, maxLines = 1)
                        }
                        Icon(Icons.Default.PlayArrow, contentDescription = "Play ${track.title}", tint = Color.White)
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
