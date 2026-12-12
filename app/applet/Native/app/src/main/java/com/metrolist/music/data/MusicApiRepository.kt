package com.metrolist.music.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * Native client for the Music-Only YT Music API.
 * The host is used strictly as a data source; no WebView/UI is loaded from it.
 */
object MusicApiRepository {
    private const val BASE_URL = "https://cinima-65jq.onrender.com"
    private const val API_PREFIX = "/api/ytmusic"

    data class SearchResponse(
        val tracks: List<Track>,
        val albums: List<MusicAlbum>,
        val artists: List<MusicArtist>,
        val topTrack: Track?,
        val suggestions: List<String>,
        val live: Boolean
    )

    suspend fun search(query: String, filter: String = "All"): SearchResponse =
        withContext(Dispatchers.IO) {
            val encodedQuery = encode(query)
            val encodedFilter = encode(filter)
            val json = get("$API_PREFIX/search?q=$encodedQuery&filter=$encodedFilter")
            val topResult = json.optJSONObject("topResult")
            val topTrackObject = topResult?.takeIf { it.optString("kind") == "track" }?.optJSONObject("track")
            SearchResponse(
                tracks = parseTracks(json.optJSONArray("tracks")),
                albums = parseAlbums(json.optJSONArray("albums")),
                artists = parseArtists(json.optJSONArray("artists")),
                topTrack = topTrackObject?.let { parseTracks(JSONArray().put(it)).firstOrNull() },
                suggestions = emptyList(),
                live = json.optBoolean("live", false)
            )
        }

    data class HomeResponse(
        val tracks: List<Track>,
        val live: Boolean
    )

    data class AlbumResponse(val album: MusicAlbum?, val tracks: List<Track>, val live: Boolean)
    data class ArtistResponse(val artist: MusicArtist?, val albums: List<MusicAlbum>, val tracks: List<Track>, val live: Boolean)

    suspend fun album(browseId: String): AlbumResponse = withContext(Dispatchers.IO) {
        val json = get("$API_PREFIX/album?browseId=${encode(browseId)}")
        AlbumResponse(
            album = parseAlbum(json.optJSONObject("album")),
            tracks = parseTracks(json.optJSONArray("tracks")),
            live = json.optBoolean("live", false)
        )
    }

    suspend fun artist(browseId: String? = null, name: String? = null): ArtistResponse = withContext(Dispatchers.IO) {
        val query = buildString {
            if (!browseId.isNullOrBlank()) append("browseId=${encode(browseId)}")
            if (!name.isNullOrBlank()) {
                if (isNotEmpty()) append("&")
                append("name=${encode(name)}")
            }
        }
        val json = get("$API_PREFIX/artist?$query")
        ArtistResponse(
            artist = parseArtist(json.optJSONObject("artist")),
            albums = parseAlbums(json.optJSONArray("albums")),
            tracks = parseTracks(json.optJSONArray("tracks")),
            live = json.optBoolean("live", false)
        )
    }

    suspend fun home(mood: String = "All"): HomeResponse = withContext(Dispatchers.IO) {
        val json = get("$API_PREFIX/home?mood=${encode(mood)}")
        HomeResponse(
            tracks = parseTracks(json.optJSONArray("tracks")),
            live = json.optBoolean("live", false)
        )
    }

    data class StreamInfo(
        val streamable: Boolean,
        val audioUrl: String?,
        val provider: String?
    )

    suspend fun stream(track: Track): StreamInfo = withContext(Dispatchers.IO) {
        val query = buildString {
            track.videoId?.let { append("videoId=${encode(it)}&") }
            append("title=${encode(track.title)}")
            append("&artist=${encode(track.artist)}")
        }
        val json = get("$API_PREFIX/stream?$query")
        val rawAudioUrl = json.optString("audioUrl").takeIf { it.isNotBlank() }
        val resolvedAudioUrl = rawAudioUrl?.let { URL(URL(BASE_URL), it).toString() }
        StreamInfo(
            streamable = json.optBoolean("streamable", false) && resolvedAudioUrl != null,
            audioUrl = resolvedAudioUrl,
            provider = json.optString("provider").takeIf { it.isNotBlank() }
        )
    }

    suspend fun lyrics(track: Track): List<LyricLine> =
        withContext(Dispatchers.IO) {
            val query = buildString {
                append("title=${encode(track.title)}")
                append("&artist=${encode(track.artist)}")
                append("&durationSec=${track.durationSec}")
                track.videoId?.let { append("&videoId=${encode(it)}") }
            }
            val json = get("$API_PREFIX/lyrics?$query")
            val array = json.optJSONArray("lyrics") ?: JSONArray()
            buildList {
                for (index in 0 until array.length()) {
                    parseLyricLine(line = array.optJSONObject(index) ?: continue)?.let { add(it) }
                }
            }
        }

    data class SuggestionsResponse(
        val suggestions: List<String>,
        val recommendedTracks: List<Track>,
        val live: Boolean
    )

    suspend fun suggestions(query: String): SuggestionsResponse =
        withContext(Dispatchers.IO) {
            val json = get("$API_PREFIX/suggestions?q=${encode(query)}")
            val array = json.optJSONArray("suggestions") ?: JSONArray()
            val values = buildList {
                for (index in 0 until array.length()) {
                    val value = array.optString(index).trim()
                    if (value.isNotEmpty()) add(value)
                }
            }
            SuggestionsResponse(
                suggestions = values,
                recommendedTracks = parseTracks(json.optJSONArray("recommendedTracks")),
                live = json.optBoolean("live", true)
            )
        }

    private fun parseAlbums(array: JSONArray?): List<MusicAlbum> {
        if (array == null) return emptyList()
        return buildList {
            for (index in 0 until array.length()) {
                parseAlbum(array.optJSONObject(index))?.let { add(it) }
            }
        }
    }

    private fun parseAlbum(item: JSONObject?): MusicAlbum? {
        if (item == null) return null
        val browseId = item.optString("browseId").ifBlank { item.optString("id") }
        val title = item.optString("title").takeIf { it.isNotBlank() } ?: return null
        if (browseId.isBlank()) return null
        return MusicAlbum(
            id = item.optString("id").ifBlank { browseId },
            browseId = browseId,
            title = title,
            artist = item.optString("artist", "YouTube Music"),
            year = item.optInt("year", 0),
            type = item.optString("type", "Album"),
            thumbnailUrl = item.optString("thumbnailUrl").takeIf { it.startsWith("http") }
        )
    }

    private fun parseArtists(array: JSONArray?): List<MusicArtist> {
        if (array == null) return emptyList()
        return buildList {
            for (index in 0 until array.length()) {
                parseArtist(array.optJSONObject(index))?.let { add(it) }
            }
        }
    }

    private fun parseArtist(item: JSONObject?): MusicArtist? {
        if (item == null) return null
        val browseId = item.optString("browseId").ifBlank { item.optString("id") }
        val name = item.optString("name").takeIf { it.isNotBlank() } ?: return null
        if (browseId.isBlank()) return null
        return MusicArtist(
            id = item.optString("id").ifBlank { browseId },
            browseId = browseId,
            name = name,
            subtitle = item.optString("subtitle", "Artist"),
            thumbnailUrl = item.optString("thumbnailUrl").takeIf { it.startsWith("http") }
        )
    }

    private fun parseLyricLine(line: JSONObject): LyricLine? {
        val text = line.optString("text").takeIf { it.isNotBlank() } ?: return null
        val wordsArray = line.optJSONArray("words")
        val words = buildList {
            if (wordsArray != null) {
                for (index in 0 until wordsArray.length()) {
                    val word = wordsArray.optJSONObject(index) ?: continue
                    val wordText = word.optString("text").ifBlank { word.optString("word") }
                    if (wordText.isNotBlank()) {
                        add(
                            LyricWord(
                                timeSec = word.optDouble("timeSec", word.optDouble("startTime", 0.0)).toFloat(),
                                endTimeSec = word.optDouble("endTimeSec", word.optDouble("endTime", Double.NaN))
                                    .takeUnless { it.isNaN() }?.toFloat(),
                                text = wordText
                            )
                        )
                    }
                }
            }
        }
        return LyricLine(
            timeSec = line.optDouble("timeSec", 0.0).toInt(),
            text = text,
            translation = line.optString("translation").takeIf { it.isNotBlank() },
            romanization = line.optString("romanization").takeIf { it.isNotBlank() },
            words = words,
            endTimeSec = line.optDouble("endTimeSec", Double.NaN).takeUnless { it.isNaN() }?.toFloat()
        )
    }

    private fun get(path: String): JSONObject {
        val connection = (URL(BASE_URL + path).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 15000
            readTimeout = 20000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "MusicOnly-Android/1.0")
        }
        try {
            val status = connection.responseCode
            val stream = if (status in 200..299) connection.inputStream else connection.errorStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() }.orEmpty()
            if (status !in 200..299) {
                throw IllegalStateException("Music API returned HTTP $status")
            }
            return JSONObject(body)
        } finally {
            connection.disconnect()
        }
    }

    private fun parseTracks(array: JSONArray?): List<Track> {
        if (array == null) return emptyList()
        return buildList {
            for (index in 0 until array.length()) {
                val item = array.optJSONObject(index) ?: continue
                val title = item.optString("title").takeIf { it.isNotBlank() } ?: continue
                val artist = item.optString("artist", "Unknown artist")
                val palette = item.optJSONArray("paletteColors").toStringList()
                    .ifEmpty { listOf("#8B5CF6", "#6D28D9", "#18181B") }
                val moods = item.optJSONArray("moods").toStringList()
                val lyricArray = item.optJSONArray("lyrics")
                val lyrics = buildList {
                    if (lyricArray != null) {
                        for (lineIndex in 0 until lyricArray.length()) {
                            parseLyricLine(line = lyricArray.optJSONObject(lineIndex) ?: continue)?.let { add(it) }
                        }
                    }
                }
                add(
                    Track(
                        id = item.optString("id").ifBlank { item.optString("videoId", "api-$index") },
                        title = title,
                        artist = artist,
                        albumTitle = item.optString("albumTitle", ""),
                        durationSec = item.optDouble("durationSec", 0.0).toInt(),
                        playsLabel = item.optString("playsLabel", ""),
                        paletteColors = palette,
                        moods = moods,
                        lyrics = lyrics,
                        videoId = item.optString("videoId").takeIf { it.isNotBlank() },
                        thumbnailUrl = item.optString("thumbnailUrl").takeIf { it.startsWith("http") }
                    )
                )
            }
        }
    }

    private fun JSONArray?.toStringList(): List<String> {
        if (this == null) return emptyList()
        return buildList {
            for (index in 0 until length()) {
                val value = optString(index).trim()
                if (value.isNotEmpty()) add(value)
            }
        }
    }

    private fun encode(value: String): String =
        URLEncoder.encode(value, Charsets.UTF_8.name())
}
