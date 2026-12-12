package com.metrolist.music.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.LibraryMusic
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun MetrolistTopNavigationBar(
    currentTab: String,
    onTabSelected: (String) -> Unit,
    accentColor: Color,
    onSearchClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        // Capsule pill grouping Home & Library
        Row(
            modifier = Modifier
                .clip(RoundedCornerShape(50))
                .background(Color(0xFF18181B))
                .padding(4.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Home button
            val isHomeSelected = currentTab == "home"
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(if (isHomeSelected) accentColor else Color.Transparent)
                    .clickable { onTabSelected("home") }
                    .padding(horizontal = 20.dp, vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(
                        imageVector = Icons.Default.Home,
                        contentDescription = "Home",
                        tint = if (isHomeSelected) Color.White else Color.Gray,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = "Home",
                        color = if (isHomeSelected) Color.White else Color.Gray,
                        fontSize = 14.sp
                    )
                }
            }

            // Library button
            val isLibrarySelected = currentTab == "library"
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(50))
                    .background(if (isLibrarySelected) accentColor else Color.Transparent)
                    .clickable { onTabSelected("library") }
                    .padding(horizontal = 20.dp, vertical = 10.dp),
                contentAlignment = Alignment.Center
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Icon(
                        imageVector = Icons.Default.LibraryMusic,
                        contentDescription = "Library",
                        tint = if (isLibrarySelected) Color.White else Color.Gray,
                        modifier = Modifier.size(20.dp)
                    )
                    Text(
                        text = "Library",
                        color = if (isLibrarySelected) Color.White else Color.Gray,
                        fontSize = 14.sp
                    )
                }
            }
        }

        // Separate Circular Search Button matching user screenshot
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(if (currentTab == "search") accentColor else Color(0xFF27272A))
                .clickable { onSearchClick() },
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = Icons.Default.Search,
                contentDescription = "Search",
                tint = Color.White,
                modifier = Modifier.size(22.dp)
            )
        }
    }
}
