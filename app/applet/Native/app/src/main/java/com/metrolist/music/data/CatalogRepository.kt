package com.metrolist.music.data

data class Track(
    val id: String,
    val title: String,
    val artist: String,
    val albumTitle: String,
    val durationSec: Int,
    val playsLabel: String,
    val paletteColors: List<String>,
    val moods: List<String>,
    val lyrics: List<LyricLine>,
    val videoId: String? = null,
    val thumbnailUrl: String? = null
)

data class LyricWord(
    val timeSec: Float,
    val text: String,
    val endTimeSec: Float? = null
)

data class LyricLine(
    val timeSec: Int,
    val text: String,
    val translation: String? = null,
    val romanization: String? = null,
    val words: List<LyricWord> = emptyList(),
    val endTimeSec: Float? = null
)

data class MusicAlbum(
    val id: String,
    val browseId: String,
    val title: String,
    val artist: String,
    val year: Int,
    val type: String,
    val thumbnailUrl: String? = null
)

data class MusicArtist(
    val id: String,
    val browseId: String,
    val name: String,
    val subtitle: String,
    val thumbnailUrl: String? = null
)

object CatalogRepository {
    val seedTracks = listOf(
        Track(
            id = "trk-shape",
            title = "Shape of You",
            artist = "Ed Sheeran",
            albumTitle = "÷ (Divide)",
            durationSec = 233,
            playsLabel = "3.9B plays",
            paletteColors = listOf("#06B6D4", "#22D3EE", "#0E7490"),
            moods = listOf("Energize", "Workout", "Party"),
            lyrics = listOf(
                LyricLine(0, "The club isn’t the best place to find a lover", "El club no es el mejor lugar para encontrar amor"),
                LyricLine(4, "So the bar is where I go", "Así que el bar es adonde voy"),
                LyricLine(8, "Me and my friends at the table doing shots", "Mis amigos y yo en la mesa tomando tragos"),
                LyricLine(13, "Drinking fast and then we talk slow", "Bebiendo rápido y hablando despacio"),
                LyricLine(18, "Come over and start up a conversation with just me", "Ven e inicia una conversación solo conmigo"),
                LyricLine(23, "I’m in love with the shape of you", "Estoy enamorado de tu silueta")
            )
        ),
        Track(
            id = "trk-blinding",
            title = "Blinding Lights (Remix)",
            artist = "The Weeknd, ROSALÍA",
            albumTitle = "After Hours (Deluxe)",
            durationSec = 216,
            playsLabel = "4.4B plays",
            paletteColors = listOf("#DC2626", "#FB7185", "#7F1D1D"),
            moods = listOf("Energize", "Commute", "Party"),
            lyrics = listOf(
                LyricLine(0, "Yeah, I’ve been tryna call", "Sí, he estado intentando llamar"),
                LyricLine(4, "I’ve been on my own for long enough", "He estado solo por suficiente tiempo"),
                LyricLine(9, "Maybe you can show me how to love, maybe", "Quizás puedas mostrarme cómo amar"),
                LyricLine(14, "Duermo con la luz abierta porque no me atrevo a cerrar los ojos"),
                LyricLine(20, "I said, ooh, I’m blinded by the lights", "Dije, ooh, estoy cegado por las luces")
            )
        ),
        Track(
            id = "trk-turu",
            title = "TURU R9, Vol. 2 (Slowed)",
            artist = "DJ Ikeraus, oto8",
            albumTitle = "TURU R9, Vol. 2",
            durationSec = 94,
            playsLabel = "48M plays",
            paletteColors = listOf("#EAB308", "#CA8A04", "#FEF08A"),
            moods = listOf("Workout", "Energize"),
            lyrics = listOf(
                LyricLine(0, "[Instrumental Phonk Intro — 808 Drop]"),
                LyricLine(5, "Turu R9 — Vem no ritmo acelerado", "Come in the accelerated rhythm"),
                LyricLine(11, "Sobe o grave na pista inteira", "Turn up the bass across the whole floor")
            )
        ),
        Track(
            id = "trk-funk-power",
            title = "FUNK POWER (Ultra)",
            artist = "yatashi, LLOYDS PH",
            albumTitle = "FUNK POWER",
            durationSec = 105,
            playsLabel = "62M plays",
            paletteColors = listOf("#C2785C", "#9A3412", "#FDBA74"),
            moods = listOf("Workout", "Party"),
            lyrics = listOf(
                LyricLine(0, "[Ultra Funk Bassline Drop]"),
                LyricLine(8, "Sobe o som, bate forte no beat", "Turn up the sound, hit hard on the beat")
            )
        )
    )

    fun searchTracks(query: String): List<Track> {
        if (query.isBlank()) return seedTracks
        return seedTracks.filter {
            it.title.contains(query, ignoreCase = true) ||
            it.artist.contains(query, ignoreCase = true) ||
            it.albumTitle.contains(query, ignoreCase = true)
        }
    }
}
