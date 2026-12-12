package com.metrolist.music

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import com.metrolist.music.components.MetrolistTopNavigationBar
import com.metrolist.music.components.MiniWavyArtworkRing
import com.metrolist.music.ui.theme.PaletteExtractor

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            var currentTab by remember { mutableStateOf("home") }
            var dominantColor by remember { mutableStateOf(Color(0xFF8B5CF6)) } // Purple M3 accent
            var isPlaying by remember { mutableStateOf(false) }
            var progress by remember { mutableStateOf(0.35f) }

            MaterialTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = Color(0xFF09090B)
                ) {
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
                                "home" -> HomeScreen(accentColor = dominantColor)
                                "library" -> LibraryScreen(accentColor = dominantColor)
                                "search" -> SearchScreen(accentColor = dominantColor)
                            }
                        }

                        // Mini Player with Wavy Circular Progress Bar
                        MiniPlayer(
                            isPlaying = isPlaying,
                            progress = progress,
                            accentColor = dominantColor,
                            onPlayPauseToggle = { isPlaying = !isPlaying }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun HomeScreen(accentColor: Color) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = androidx.compose.ui.Alignment.Center) {
        Text("Home Screen - Metrolist Music", color = Color.White, style = MaterialTheme.typography.titleLarge)
    }
}

@Composable
fun LibraryScreen(accentColor: Color) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = androidx.compose.ui.Alignment.Center) {
        Text("Library Screen - Saved Tracks & Playlists", color = Color.White, style = MaterialTheme.typography.titleLarge)
    }
}

@Composable
fun SearchScreen(accentColor: Color) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = androidx.compose.ui.Alignment.Center) {
        Text("Search Screen - Recent & Live Suggestions", color = Color.White, style = MaterialTheme.typography.titleLarge)
    }
}

@Composable
fun MiniPlayer(
    isPlaying: Boolean,
    progress: Float,
    accentColor: Color,
    onPlayPauseToggle: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .padding(8.dp),
        color = Color(0xFF18181B),
        shape = MaterialTheme.shapes.medium
    ) {
        Row(
            modifier = Modifier
                .padding(12.dp)
                .fillMaxWidth(),
            verticalAlignment = androidx.compose.ui.Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text("Blinding Lights", color = Color.White, style = MaterialTheme.typography.bodyMedium)
                Text("The Weeknd • Remix", color = Color.Gray, style = MaterialTheme.typography.bodySmall)
            }

            // Wavy circular progress ring around artwork / play button
            MiniWavyArtworkRing(
                progress = progress,
                isPlaying = isPlaying,
                accentColor = accentColor,
                onClick = onPlayPauseToggle
            )
        }
    }
}
