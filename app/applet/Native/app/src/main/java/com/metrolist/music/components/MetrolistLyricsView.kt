package com.metrolist.music.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.metrolist.music.data.LyricLine
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun MetrolistLyricsView(
    trackTitle: String,
    lyrics: List<LyricLine>,
    accentColor: Color,
    onClose: () -> Unit,
    currentPositionSec: Float = 0f,
    onSeekTo: (Float) -> Unit = {}
) {
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()
    var manualScrollPaused by remember(trackTitle) { mutableStateOf(false) }
    var manualScrollVersion by remember(trackTitle) { mutableIntStateOf(0) }
    var showTranslation by remember(trackTitle) { mutableStateOf(true) }
    var showRomanization by remember(trackTitle) { mutableStateOf(true) }
    val activeLineIndex = remember(lyrics, currentPositionSec) {
        lyrics.indexOfLast { it.timeSec <= currentPositionSec }.coerceAtLeast(0)
    }

    val nestedScrollConnection = remember {
        object : NestedScrollConnection {
            override fun onPostScroll(consumed: Offset, available: Offset, source: NestedScrollSource): Offset {
                if (source == NestedScrollSource.UserInput && (consumed.y != 0f || available.y != 0f)) {
                    manualScrollPaused = true
                    manualScrollVersion++
                }
                return Offset.Zero
            }
        }
    }

    LaunchedEffect(manualScrollPaused, manualScrollVersion) {
        if (manualScrollPaused) {
            delay(5000)
            manualScrollPaused = false
        }
    }

    LaunchedEffect(trackTitle, lyrics.size) {
        if (lyrics.isNotEmpty()) listState.scrollToItem(0)
        manualScrollPaused = false
    }

    LaunchedEffect(activeLineIndex, manualScrollPaused, lyrics.size) {
        if (lyrics.isNotEmpty() && !manualScrollPaused) {
            val viewport = listState.layoutInfo.viewportSize.height
            val offset = if (viewport > 0) -(viewport * 0.38f).toInt() else 0
            listState.animateScrollToItem(activeLineIndex, scrollOffset = offset)
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF09090B))
            .nestedScroll(nestedScrollConnection)
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 18.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "LYRICS",
                        color = accentColor,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 2.sp
                    )
                    Text(
                        text = trackTitle,
                        color = Color.White,
                        fontSize = 17.sp,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TextButton(onClick = { showTranslation = !showTranslation }, contentPadding = PaddingValues(horizontal = 5.dp, vertical = 0.dp)) {
                        Text("TRAN", color = if (showTranslation) accentColor else Color.Gray, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                    TextButton(onClick = { showRomanization = !showRomanization }, contentPadding = PaddingValues(horizontal = 5.dp, vertical = 0.dp)) {
                        Text("ROM", color = if (showRomanization) accentColor else Color.Gray, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    }
                    if (manualScrollPaused) {
                        TextButton(onClick = {
                            manualScrollPaused = false
                            scope.launch { listState.animateScrollToItem(activeLineIndex) }
                        }, contentPadding = PaddingValues(horizontal = 4.dp, vertical = 0.dp)) {
                            Text("SYNC", color = accentColor, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        }
                    } else {
                        Icon(Icons.Default.GraphicEq, contentDescription = null, tint = accentColor)
                    }
                }
                IconButton(onClick = onClose) {
                    Icon(Icons.Default.Close, contentDescription = "Close lyrics", tint = Color.White)
                }
            }

            if (lyrics.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text("No synced lyrics found", color = Color.Gray, fontSize = 16.sp)
                }
            } else {
                LazyColumn(
                    state = listState,
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    contentPadding = PaddingValues(
                        start = 24.dp,
                        end = 24.dp,
                        top = 120.dp,
                        bottom = 180.dp
                    ),
                    verticalArrangement = Arrangement.spacedBy(26.dp)
                ) {
                    itemsIndexed(lyrics, key = { index, line -> "${line.timeSec}-$index" }) { index, line ->
                        val isActive = index == activeLineIndex
                        val targetColor = if (isActive) Color.White else Color(0xFF77777F)
                        val lineColor by animateColorAsState(
                            targetValue = targetColor,
                            label = "lyric-line-color"
                        )
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onSeekTo(line.timeSec.toFloat()) }
                                .padding(vertical = 3.dp)
                        ) {
                            if (line.words.isNotEmpty()) {
                                val karaokeText = buildAnnotatedString {
                                    line.words.forEachIndexed { wordIndex, word ->
                                        val nextStart = line.words.getOrNull(wordIndex + 1)?.timeSec
                                        val wordEnd = word.endTimeSec ?: nextStart ?: (word.timeSec + 0.45f)
                                        val wordActive = currentPositionSec >= word.timeSec && currentPositionSec < wordEnd
                                        val wordComplete = currentPositionSec >= wordEnd
                                        val wordColor = when {
                                            isActive && (wordActive || wordComplete) -> Color.White
                                            else -> Color(0xFF77777F)
                                        }
                                        withStyle(SpanStyle(color = wordColor, fontWeight = if (wordActive) FontWeight.Bold else FontWeight.SemiBold)) {
                                            append(word.text)
                                        }
                                        if (wordIndex < line.words.lastIndex && !word.text.endsWith(" ")) append(" ")
                                    }
                                }
                                Text(
                                    text = karaokeText,
                                    fontSize = if (isActive) 27.sp else 21.sp,
                                    lineHeight = if (isActive) 36.sp else 30.sp,
                                    fontWeight = FontWeight.SemiBold
                                )
                            } else {
                                Text(
                                    text = line.text,
                                    color = lineColor,
                                    fontSize = if (isActive) 27.sp else 21.sp,
                                    lineHeight = if (isActive) 36.sp else 30.sp,
                                    fontWeight = if (isActive) FontWeight.Bold else FontWeight.SemiBold
                                )
                            }
                            line.translation?.takeIf { showTranslation && it.isNotBlank() }?.let { translation ->
                                Spacer(Modifier.height(8.dp))
                                Text(
                                    text = translation,
                                    color = if (isActive) Color(0xFFB7B7C0) else Color(0xFF55555D),
                                    fontSize = 14.sp,
                                    lineHeight = 21.sp
                                )
                            }
                            line.romanization?.takeIf { showRomanization && it.isNotBlank() }?.let { romanization ->
                                Spacer(Modifier.height(4.dp))
                                Text(
                                    text = romanization,
                                    color = if (isActive) Color(0xFF9A9AA3) else Color(0xFF55555D),
                                    fontSize = 12.sp,
                                    lineHeight = 18.sp,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
