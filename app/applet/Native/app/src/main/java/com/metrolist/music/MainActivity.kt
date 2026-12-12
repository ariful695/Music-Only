package com.metrolist.music

import android.os.Bundle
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
import com.metrolist.music.ui.theme.PaletteExtractor

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            var currentTab by remember { mutableStateOf("home") }
            var currentTrack by remember { mutableStateOf(CatalogRepository.seedTracks[1]) } // Blinding Lights (Remix)
            var dominantColor by remember { mutableStateOf(Color(android.graphics.Color.parseColor(CatalogRepository.seedTracks[1].paletteColors[0]))) }
            var isPlaying by remember { mutableStateOf(true) }
            var progress by remember { mutableStateOf(0.45f) }
            var showFullPlayer by remember { mutableStateOf(false) }
            var showLyrics by remember { mutableStateOf(false) }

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
                                accentColor = dominantColor,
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
                                        accentColor = dominantColor,
                                        onSongClick = { track ->
                                            currentTrack = track
                                            try {
                                                dominantColor = Color(android.graphics.Color.parseColor(track.paletteColors[0]))
                                            } catch (e: Exception) {}
                                            showFullPlayer = true
                                        }
                                    )
                                    "library" -> LibraryScreen(accentColor = dominantColor)
                                    "search" -> UniversalSearchHub(
                                        accentColor = dominantColor,
                                        onSongSelected = { track ->
                                            currentTrack = track
                                            try {
                                                dominantColor = Color(android.graphics.Color.parseColor(track.paletteColors[0]))
                                            } catch (e: Exception) {}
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
                                    accentColor = dominantColor,
                                    onPlayPauseToggle = { isPlaying = !isPlaying }
                                )
                            }
                        }

                        // Full Screen Player Modal
                        if (showFullPlayer && !showLyrics) {
                            FullMusicPlayer(
                                trackTitle = currentTrack.title,
                                artistName = currentTrack.artist,
                                albumArt = currentTrack.id,
                                isPlaying = isPlaying,
                                progress = progress,
                                accentColor = dominantColor,
                                onPlayPause = { isPlaying = !isPlaying },
                                onClose = { showFullPlayer = false },
                                onOpenLyrics = { showLyrics = true }
                            )
                        }

                        // Lyrics View Modal
                        if (showLyrics) {
                            MetrolistLyricsView(
                                trackTitle = currentTrack.title,
                                lyrics = currentTrack.lyrics,
                                accentColor = dominantColor,
                                onClose = { showLyrics = false }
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
                                color = try { Color(android.graphics.Color.parseColor(track.paletteColors[0])) } catch (e: Exception) { accentColor },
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
                onClick = onPlayPauseToggle
            )
        }
    }
}
