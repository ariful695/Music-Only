package com.metrolist.music.components

import android.content.Context
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.metrolist.music.data.MusicAlbum
import com.metrolist.music.data.MusicApiRepository
import com.metrolist.music.data.MusicArtist
import com.metrolist.music.data.Track
import kotlinx.coroutines.delay

@Composable
fun UniversalSearchHub(
    accentColor: Color,
    onSongSelected: (Track, List<Track>) -> Unit
) {
    val context = LocalContext.current
    val preferences = remember { context.getSharedPreferences("music_only_search", Context.MODE_PRIVATE) }
    var searchQuery by remember { mutableStateOf("") }
    var selectedFilter by remember { mutableStateOf("All") }
    var isSearchSubmitted by remember { mutableStateOf(false) }
    var results by remember { mutableStateOf<List<Track>>(emptyList()) }
    var albums by remember { mutableStateOf<List<MusicAlbum>>(emptyList()) }
    var artists by remember { mutableStateOf<List<MusicArtist>>(emptyList()) }
    var topTrack by remember { mutableStateOf<Track?>(null) }
    var suggestions by remember { mutableStateOf<List<String>>(emptyList()) }
    var recommendedTracks by remember { mutableStateOf<List<Track>>(emptyList()) }
    var isLoading by remember { mutableStateOf(false) }
    var isLoadingDetail by remember { mutableStateOf(false) }
    var errorMessage by remember { mutableStateOf<String?>(null) }
    var selectedAlbum by remember { mutableStateOf<MusicAlbum?>(null) }
    var selectedArtist by remember { mutableStateOf<MusicArtist?>(null) }
    var albumTracks by remember { mutableStateOf<List<Track>>(emptyList()) }
    var artistTracks by remember { mutableStateOf<List<Track>>(emptyList()) }
    var artistAlbums by remember { mutableStateOf<List<MusicAlbum>>(emptyList()) }
    var recentSearches by remember {
        mutableStateOf(preferences.getString("recent_queries", "")?.split("\n")?.filter { it.isNotBlank() } ?: emptyList())
    }
    val filters = listOf("All", "Songs", "Videos", "Albums", "Artists", "Playlists")

    fun rememberSearch(query: String) {
        val clean = query.trim()
        if (clean.isBlank()) return
        val updated = (listOf(clean) + recentSearches.filterNot { it.equals(clean, ignoreCase = true) }).take(10)
        recentSearches = updated
        preferences.edit().putString("recent_queries", updated.joinToString("\n")).apply()
    }

    fun resetDetail() {
        selectedAlbum = null
        selectedArtist = null
        albumTracks = emptyList()
        artistTracks = emptyList()
        artistAlbums = emptyList()
    }

    LaunchedEffect(searchQuery) {
        val query = searchQuery.trim()
        suggestions = emptyList()
        recommendedTracks = emptyList()
        if (query.length < 2) return@LaunchedEffect
        delay(180)
        try {
            val response = MusicApiRepository.suggestions(query)
            if (response.live) {
                suggestions = response.suggestions.take(7)
                recommendedTracks = response.recommendedTracks.take(6)
            }
        } catch (_: Exception) {
            // Keep the search field responsive if autocomplete is unavailable.
        }
    }

    LaunchedEffect(searchQuery, selectedFilter, isSearchSubmitted) {
        val query = searchQuery.trim()
        results = emptyList()
        albums = emptyList()
        artists = emptyList()
        topTrack = null
        errorMessage = null
        if (query.isBlank() || !isSearchSubmitted) {
            isLoading = false
            return@LaunchedEffect
        }
        isLoading = true
        delay(180)
        try {
            val response = MusicApiRepository.search(query, selectedFilter)
            if (response.live) {
                results = response.tracks
                albums = response.albums
                artists = response.artists
                topTrack = response.topTrack
            } else {
                errorMessage = "Live music search is temporarily unavailable. Please try again."
            }
        } catch (error: Exception) {
            errorMessage = error.message?.takeIf { it.contains("HTTP") }
                ?: "Could not connect to the music service. Check your internet connection."
        } finally {
            isLoading = false
        }
    }

    LaunchedEffect(selectedAlbum?.browseId) {
        val browseId = selectedAlbum?.browseId ?: return@LaunchedEffect
        isLoadingDetail = true
        try {
            val response = MusicApiRepository.album(browseId)
            if (response.live) {
                response.album?.let { selectedAlbum = it }
                albumTracks = response.tracks
            }
        } catch (_: Exception) {
            // Keep the album card and any tracks already available.
        } finally {
            isLoadingDetail = false
        }
    }

    LaunchedEffect(selectedArtist?.browseId, selectedArtist?.name) {
        val artist = selectedArtist ?: return@LaunchedEffect
        isLoadingDetail = true
        try {
            val response = MusicApiRepository.artist(artist.browseId, artist.name)
            if (response.live) {
                response.artist?.let { selectedArtist = it }
                artistTracks = response.tracks
                artistAlbums = response.albums
            }
        } catch (_: Exception) {
            // Keep the artist result visible if detail loading is unavailable.
        } finally {
            isLoadingDetail = false
        }
    }

    if (selectedAlbum != null) {
        val album = selectedAlbum!!
        Column(modifier = Modifier.fillMaxSize().background(Color(0xFF09090B))) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = { resetDetail() }) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = Color.White)
                }
                Text("Album", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
            }
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                AsyncImage(
                    model = albumArtworkUrl(album.thumbnailUrl, album.title, album.artist),
                    contentDescription = album.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.size(132.dp).background(Color(0xFF222228), RoundedCornerShape(18.dp))
                )
                Spacer(Modifier.width(16.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(album.title, color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text(album.artist, color = Color.LightGray, fontSize = 13.sp)
                    Text("${album.type} · ${album.year.takeIf { it > 0 } ?: "YouTube Music"}", color = Color.Gray, fontSize = 11.sp)
                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = { albumTracks.firstOrNull()?.let { onSongSelected(it, albumTracks) } },
                        enabled = albumTracks.isNotEmpty(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Color.Black)
                    ) {
                        Icon(Icons.Default.PlayArrow, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text("Play")
                    }
                }
            }
            if (isLoadingDetail && albumTracks.isEmpty()) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth(), color = accentColor)
            }
            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(12.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                items(albumTracks, key = { it.id }) { track ->
                    TrackResultRow(track, accentColor) {
                        rememberSearch(searchQuery)
                        onSongSelected(track, albumTracks)
                    }
                }
            }
        }
        return
    }

    if (selectedArtist != null) {
        val artist = selectedArtist!!
        Column(modifier = Modifier.fillMaxSize().background(Color(0xFF09090B))) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = { resetDetail() }) {
                    Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = Color.White)
                }
                Text("Artist", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
            }
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 18.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                AsyncImage(
                    model = albumArtworkUrl(artist.thumbnailUrl, artist.name, artist.name),
                    contentDescription = artist.name,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.size(112.dp).background(Color(0xFF222228), RoundedCornerShape(56.dp))
                )
                Spacer(Modifier.width(16.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(artist.name, color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text(artist.subtitle, color = Color.Gray, fontSize = 12.sp)
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = { artistTracks.firstOrNull()?.let { onSongSelected(it, artistTracks) } },
                        enabled = artistTracks.isNotEmpty(),
                        colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Color.Black)
                    ) {
                        Icon(Icons.Default.PlayArrow, contentDescription = null)
                        Spacer(Modifier.width(4.dp))
                        Text("Play top songs")
                    }
                }
            }
            if (isLoadingDetail && artistTracks.isEmpty()) {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth(), color = accentColor)
            }
            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(12.dp),
                verticalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                if (artistAlbums.isNotEmpty()) {
                    item { Text("Albums", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold) }
                    items(artistAlbums, key = { "artist-album-${it.id}" }) { albumItem ->
                        AlbumResultRow(albumItem, accentColor) { selectedArtist = null; selectedAlbum = albumItem }
                    }
                    item { Text("Top songs", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold) }
                }
                items(artistTracks, key = { it.id }) { track ->
                    TrackResultRow(track, accentColor) { onSongSelected(track, artistTracks) }
                }
            }
        }
        return
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF09090B))
            .padding(horizontal = 16.dp, vertical = 12.dp)
    ) {
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it; isSearchSubmitted = false; resetDetail() },
            placeholder = { Text("Search songs, artists, albums...", color = Color.Gray) },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = accentColor) },
            trailingIcon = {
                if (searchQuery.isNotEmpty()) {
                    IconButton(onClick = { searchQuery = ""; isSearchSubmitted = false; resetDetail() }) {
                        Icon(Icons.Default.Close, contentDescription = "Clear search", tint = Color.Gray)
                    }
                }
            },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true,
            shape = RoundedCornerShape(24.dp),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            keyboardActions = KeyboardActions(onSearch = { rememberSearch(searchQuery); isSearchSubmitted = true }),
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

        Spacer(Modifier.height(12.dp))

        if (searchQuery.isBlank()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Recent searches", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                if (recentSearches.isNotEmpty()) {
                    TextButton(onClick = {
                        recentSearches = emptyList()
                        preferences.edit().remove("recent_queries").apply()
                    }) { Text("Clear", color = Color.Gray) }
                }
            }
            if (recentSearches.isEmpty()) {
                Text("Your searches will appear here", color = Color.Gray, fontSize = 13.sp)
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    recentSearches.forEach { term ->
                        Row(
                            modifier = Modifier.fillMaxWidth().clickable { searchQuery = term; isSearchSubmitted = false }.padding(vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(Icons.Default.History, contentDescription = null, tint = Color.Gray, modifier = Modifier.size(18.dp))
                            Spacer(Modifier.width(12.dp))
                            Text(term, color = Color.LightGray, fontSize = 14.sp)
                        }
                    }
                }
            }
            Spacer(Modifier.height(18.dp))
            Text("Search to discover music", color = Color.Gray, fontSize = 14.sp)
        } else if (!isSearchSubmitted) {
            if (suggestions.isNotEmpty()) {
                Text("Suggestions", color = Color.White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(6.dp))
                suggestions.forEach { suggestion ->
                    Row(
                        modifier = Modifier.fillMaxWidth().clickable { searchQuery = suggestion }.padding(vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Default.Search, contentDescription = null, tint = Color.Gray, modifier = Modifier.size(17.dp))
                        Spacer(Modifier.width(10.dp))
                        Text(suggestion, color = Color.LightGray, fontSize = 13.sp)
                    }
                }
            }
            if (recommendedTracks.isNotEmpty()) {
                Spacer(Modifier.height(12.dp))
                Text("Best matches", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(recommendedTracks, key = { it.id }) { track ->
                        TrackResultRow(track, accentColor) {
                            rememberSearch(searchQuery)
                            onSongSelected(track, recommendedTracks)
                        }
                    }
                }
            } else {
                Spacer(Modifier.height(8.dp))
                Text("Press search on the keyboard to see all results", color = Color.Gray, fontSize = 13.sp)
                Spacer(Modifier.weight(1f))
            }
        } else {
            Row(
                modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(7.dp)
            ) {
                filters.forEach { filter ->
                    FilterChip(
                        selected = selectedFilter == filter,
                        onClick = { selectedFilter = filter },
                        label = { Text(filter, fontSize = 12.sp) },
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = accentColor.copy(alpha = 0.24f),
                            selectedLabelColor = Color.White,
                            labelColor = Color.LightGray
                        )
                    )
                }
            }

            Spacer(Modifier.height(8.dp))
            when {
                isLoading -> Box(Modifier.fillMaxWidth().padding(22.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = accentColor, strokeWidth = 2.dp)
                }
                errorMessage != null -> Text(errorMessage.orEmpty(), color = Color(0xFFFCA5A5), fontSize = 13.sp)
                results.isEmpty() && albums.isEmpty() && artists.isEmpty() && topTrack == null ->
                    Text("No results found", color = Color.Gray, fontSize = 14.sp)
            }

            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(8.dp),
                contentPadding = PaddingValues(bottom = 18.dp)
            ) {
                if (selectedFilter == "All" && topTrack != null) {
                    item {
                        Text("Top result", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                        TrackResultRow(topTrack!!, accentColor) {
                            rememberSearch(searchQuery)
                            val queue = if (results.any { it.id == topTrack!!.id }) results else listOf(topTrack!!) + results
                            onSongSelected(topTrack!!, queue)
                        }
                    }
                }
                if (selectedFilter == "All" || selectedFilter == "Albums" || selectedFilter == "Playlists") {
                    if (albums.isNotEmpty()) item { Text("Albums & playlists", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold) }
                    items(albums.filter { selectedFilter != "Playlists" || it.type == "Playlist" }, key = { "album-${it.id}" }) { album ->
                        AlbumResultRow(album, accentColor) { selectedAlbum = album }
                    }
                }
                if (selectedFilter == "All" || selectedFilter == "Artists") {
                    if (artists.isNotEmpty()) item { Text("Artists", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold) }
                    items(artists, key = { "artist-${it.id}" }) { artist ->
                        ArtistResultRow(artist) { selectedArtist = artist }
                    }
                }
                if (selectedFilter != "Albums" && selectedFilter != "Artists" && selectedFilter != "Playlists") {
                    if (results.isNotEmpty()) item { Text("Songs", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold) }
                    items(results.filterNot { selectedFilter == "All" && it.id == topTrack?.id }, key = { it.id }) { track ->
                        TrackResultRow(track, accentColor) {
                            rememberSearch(searchQuery)
                            onSongSelected(track, results)
                        }
                    }
                }
            }

        }
    }
}

@Composable
private fun TrackResultRow(track: Track, accentColor: Color, onClick: () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        color = Color(0xFF18181B),
        shape = RoundedCornerShape(14.dp)
    ) {
        Row(
            modifier = Modifier.padding(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            AsyncImage(
                model = albumArtworkUrl(track.thumbnailUrl, track.title, track.artist, track.videoId),
                contentDescription = track.title,
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(54.dp).background(Color(0xFF27272A), RoundedCornerShape(10.dp))
            )
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(track.title, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                Text(listOf(track.artist, track.albumTitle).filter { it.isNotBlank() }.joinToString(" · "), color = Color.Gray, fontSize = 12.sp, maxLines = 1)
            }
            Icon(Icons.Default.PlayArrow, contentDescription = "Play ${track.title}", tint = accentColor)
        }
    }
}

@Composable
private fun AlbumResultRow(album: MusicAlbum, accentColor: Color, onClick: () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        color = Color(0xFF18181B),
        shape = RoundedCornerShape(14.dp)
    ) {
        Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
            AsyncImage(
                model = albumArtworkUrl(album.thumbnailUrl, album.title, album.artist),
                contentDescription = album.title,
                contentScale = ContentScale.Crop,
                modifier = Modifier.size(54.dp).background(Color(0xFF27272A), RoundedCornerShape(10.dp))
            )
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(album.title, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
                Text("${album.type} · ${album.artist}", color = Color.Gray, fontSize = 12.sp, maxLines = 1)
            }
            Icon(Icons.Default.PlayArrow, contentDescription = "Open album", tint = accentColor)
        }
    }
}

@Composable
private fun ArtistResultRow(artist: MusicArtist, onClick: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick).padding(vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        AsyncImage(
            model = albumArtworkUrl(artist.thumbnailUrl, artist.name, artist.name),
            contentDescription = artist.name,
            contentScale = ContentScale.Crop,
            modifier = Modifier.size(52.dp).clip(RoundedCornerShape(26.dp)).background(Color(0xFF27272A))
        )
        Spacer(Modifier.width(12.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(artist.name, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            Text(artist.subtitle, color = Color.Gray, fontSize = 12.sp, maxLines = 1)
        }
    }
}

private fun albumArtworkUrl(thumbnail: String?, title: String, artist: String, videoId: String? = null): String {
    val base = "https://cinima-65jq.onrender.com/api/ytmusic"
    return thumbnail?.let { "$base/proxy-image?url=${Uri.encode(it)}" }
        ?: "$base/artwork?title=${Uri.encode(title)}&artist=${Uri.encode(artist)}" +
            (videoId?.let { "&videoId=${Uri.encode(it)}" } ?: "")
}
