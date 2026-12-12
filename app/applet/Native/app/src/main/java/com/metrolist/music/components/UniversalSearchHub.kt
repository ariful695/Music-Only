package com.metrolist.music.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.layout.ContentScale
import android.net.Uri
import coil.compose.AsyncImage
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.metrolist.music.data.MusicApiRepository
import com.metrolist.music.data.Track
import kotlinx.coroutines.delay

@Composable
fun UniversalSearchHub(
    accentColor: Color,
    onSongSelected: (Track, List<Track>) -> Unit
) {
    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf("All") }
    var results by remember { mutableStateOf<List<Track>>(emptyList()) }
    var suggestions by remember { mutableStateOf<List<String>>(emptyList()) }
    var isLoading by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }

    val context = LocalContext.current
    val preferences = remember { context.getSharedPreferences("music_only_search", android.content.Context.MODE_PRIVATE) }
    var recentSearches by remember {
        mutableStateOf(preferences.getString("recent_queries", "")?.split("\n")?.filter { it.isNotBlank() } ?: emptyList())
    }
    fun rememberSearch(query: String) {
        val clean = query.trim()
        if (clean.isBlank()) return
        val updated = (listOf(clean) + recentSearches.filterNot { it.equals(clean, ignoreCase = true) }).take(10)
        recentSearches = updated
        preferences.edit().putString("recent_queries", updated.joinToString("\n")).apply()
    }
    val filters = listOf("All", "Songs", "Videos", "Albums", "Artists", "Playlists")

    LaunchedEffect(searchQuery, selectedFilter) {
        val query = searchQuery.trim()
        results = emptyList()
        suggestions = emptyList()
        errorMessage = null
        if (query.isBlank()) {
            isLoading = false
            return@LaunchedEffect
        }

        isLoading = true
        delay(280)
        try {
            val response = MusicApiRepository.search(query, selectedFilter)
            // The backend marks seed/demo fallback results as live=false.
            // Never present those as real search matches.
            if (response.live) {
                results = response.tracks
            } else {
                errorMessage = "Live search is temporarily unavailable. Try again later."
            }
            if (query.length >= 2) {
                suggestions = MusicApiRepository.suggestions(query).take(6)
            }
        } catch (error: Exception) {
            errorMessage = when {
                error.message?.contains("HTTP") == true -> error.message
                else -> "Could not connect to the music API. Check your internet connection."
            }
        } finally {
            isLoading = false
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 12.dp)
    ) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            placeholder = { Text("Search songs, artists, albums...", color = Color.Gray) },
            leadingIcon = {
                Icon(Icons.Default.Search, contentDescription = null, tint = accentColor)
            },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = "" }) {
                        Icon(Icons.Default.Close, contentDescription = "Clear search", tint = Color.Gray)
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            shape = RoundedCornerShape(24.dp),
            colors = OutlinedTextFieldDefaults.colors(
                focusedBorderColor = accentColor,
                unfocusedBorderColor = Color(0xFF27272A),
                focusedContainerColor = Color(0xFF18181B),
                unfocusedContainerColor = Color(0xFF18181B),
                focusedTextColor = Color.White,
                unfocusedTextColor = Color.White,
                cursorColor = accentColor
            )
        )

        Spacer(modifier = Modifier.height(12.dp))

        if (searchQuery.isBlank()) {
            Text("Recent Searches", color = Color.White, fontSize = 16.sp, style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(8.dp))
            if (recentSearches.isEmpty()) {
                Text("Your searches will appear here", color = Color.Gray, fontSize = 13.sp)
            }
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                recentSearches.chunked(2).forEach { rowTerms ->
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        rowTerms.forEach { term ->
                            Surface(
                                modifier = Modifier.clickable { searchQuery = term },
                                color = Color(0xFF27272A),
                                shape = RoundedCornerShape(18.dp)
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Icon(Icons.Default.History, contentDescription = null, tint = Color.Gray, modifier = Modifier.size(15.dp))
                                    Text(term, color = Color.White, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }
            Spacer(modifier = Modifier.height(20.dp))
            Text("Search to discover music", color = Color.Gray, fontSize = 14.sp)
        } else {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                filters.forEach { filter ->
                    FilterChip(
                        selected = selectedFilter == filter,
                        onClick = { selectedFilter = filter },
                        label = { Text(filter, fontSize = 12.sp) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = accentColor.copy(alpha = 0.22f),
                            selectedLabelColor = Color.White,
                            labelColor = Color.LightGray
                        )
                    )
                }
            }

            if (suggestions.isNotEmpty()) {
                Spacer(modifier = Modifier.height(8.dp))
                suggestions.forEach { suggestion ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { searchQuery = suggestion }
                            .padding(vertical = 7.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Search, contentDescription = null, tint = Color.Gray, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(suggestion, color = Color.LightGray, fontSize = 14.sp)
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))
            when {
                isLoading -> {
                    Box(modifier = Modifier.fillMaxWidth().padding(28.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = accentColor, strokeWidth = 2.dp)
                    }
                }
                errorMessage != null -> {
                    Text(errorMessage.orEmpty(), color = Color(0xFFFCA5A5), fontSize = 13.sp, modifier = Modifier.padding(vertical = 12.dp))
                }
                results.isEmpty() -> {
                    Text("No results found", color = Color.Gray, fontSize = 14.sp, modifier = Modifier.padding(vertical = 12.dp))
                }
            }

            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                items(results, key = { it.id }) { track ->
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { rememberSearch(searchQuery); onSongSelected(track, results) },
                        color = Color(0xFF18181B),
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            AsyncImage(
                                model = track.thumbnailUrl?.let { "https://cinima-65jq.onrender.com/api/ytmusic/proxy-image?url=${Uri.encode(it)}" }
                                    ?: "https://cinima-65jq.onrender.com/api/ytmusic/artwork?title=${Uri.encode(track.title)}&artist=${Uri.encode(track.artist)}",
                                contentDescription = "${track.title} artwork",
                                contentScale = ContentScale.Crop,
                                modifier = Modifier
                                    .size(54.dp)
                                    .background(Color(0xFF27272A), RoundedCornerShape(10.dp))
                            )
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(track.title, color = Color.White, fontSize = 15.sp, maxLines = 1)
                                Text(
                                    listOf(track.artist, track.albumTitle).filter { it.isNotBlank() }.joinToString(" • "),
                                    color = Color.Gray,
                                    fontSize = 12.sp,
                                    maxLines = 1
                                )
                            }
                            Box(
                                modifier = Modifier
                                    .size(8.dp)
                                    .background(
                                        color = try { Color(android.graphics.Color.parseColor(track.paletteColors.first())) } catch (_: Exception) { accentColor },
                                        shape = RoundedCornerShape(50)
                                    )
                            )
                        }
                    }
                }
            }
        }
    }
}
