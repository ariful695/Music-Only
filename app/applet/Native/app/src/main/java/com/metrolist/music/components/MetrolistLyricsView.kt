package com.metrolist.music.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Sync
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.metrolist.music.data.LyricLine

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
    val activeLineIndex = remember(lyrics, currentPositionSec) {
        lyrics.indexOfLast { it.timeSec <= currentPositionSec }.coerceAtLeast(0)
    }
    LaunchedEffect(activeLineIndex) {
        if (lyrics.isNotEmpty()) listState.animateScrollToItem(activeLineIndex)
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF09090B))
            .padding(24.dp)
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(trackTitle, color = Color.White, fontSize = 18.sp, style = MaterialTheme.typography.titleLarge)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    IconButton(onClick = {}) {
                        Icon(Icons.Default.Sync, contentDescription = "Resync", tint = accentColor)
                    }
                    IconButton(onClick = onClose) {
                        Icon(Icons.Default.Close, contentDescription = "Close", tint = Color.White)
                    }
                }
            }

            Spacer(modifier = Modifier.height(24.dp))

            LazyColumn(
                state = listState,
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(16.dp)
            ) {
                itemsIndexed(lyrics) { index, line ->
                    val isActive = index == activeLineIndex
                    Surface(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { onSeekTo(line.timeSec.toFloat()) },
                        color = if (isActive) accentColor.copy(alpha = 0.2f) else Color.Transparent,
                        shape = RoundedCornerShape(12.dp)
                    ) {
                        Column(modifier = Modifier.padding(16.dp)) {
                            Text(
                                text = line.text,
                                color = if (isActive) Color.White else Color.Gray,
                                fontSize = if (isActive) 20.sp else 16.sp
                            )
                            if (line.translation != null) {
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = line.translation,
                                    color = Color.Gray.copy(alpha = 0.8f),
                                    fontSize = 14.sp
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
