package com.connectsocial.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FieldValue

private val ConnectBlue = Color(0xFF2563EB)
private val DeepNavy = Color(0xFF081830)
private val Panel = Color(0xFF102344)
private val MutedText = Color(0xFF9FB4D0)

class NativeMainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(
                primary = ConnectBlue,
                background = DeepNavy,
                surface = Panel,
                onSurface = Color.White
            )) {
                NativeConnectSocial()
            }
        }
    }
}

@Composable
private fun NativeConnectSocial() {
    val auth = remember { FirebaseAuth.getInstance() }
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var mode by remember { mutableStateOf("login") }
    var signedInEmail by remember { mutableStateOf(auth.currentUser?.email.orEmpty()) }

    if (signedInEmail.isNotBlank()) {
        NativeHome(
            email = signedInEmail,
            onSignOut = {
                auth.signOut()
                signedInEmail = ""
                mode = "login"
                message = "You have signed out."
            }
        )
    } else {
        LoginScreen(
            fullName = fullName,
            email = email,
            password = password,
            mode = mode,
            message = message,
            loading = loading,
            onFullNameChange = { fullName = it },
            onEmailChange = { email = it },
            onPasswordChange = { password = it },
            onModeChange = { mode = it; message = "" },
            onLogin = {
                if (email.isBlank() || password.isBlank()) {
                    message = "Enter your email and password."
                } else {
                    loading = true
                    message = ""
                    auth.signInWithEmailAndPassword(email.trim(), password)
                        .addOnCompleteListener { task ->
                            loading = false
                            if (task.isSuccessful) {
                                signedInEmail = task.result?.user?.email.orEmpty()
                                message = ""
                            } else {
                                message = task.exception?.localizedMessage ?: "Login failed. Please try again."
                            }
                        }
                }
            },
            onCreateAccount = {
                if (fullName.isBlank() || email.isBlank() || password.length < 6) {
                    message = "Enter your name, a valid email and a password with at least 6 characters."
                } else {
                    loading = true
                    message = ""
                    auth.createUserWithEmailAndPassword(email.trim(), password)
                        .addOnCompleteListener { task ->
                            if (!task.isSuccessful) {
                                loading = false
                                message = task.exception?.localizedMessage ?: "Account creation failed."
                            } else {
                                val user = task.result?.user
                                val profileUpdate = com.google.firebase.auth.userProfileChangeRequest {
                                    displayName = fullName.trim()
                                }
                                user?.updateProfile(profileUpdate)?.addOnCompleteListener { profileTask ->
                                    if (!profileTask.isSuccessful) {
                                        loading = false
                                        message = "Account created, but the profile could not be updated."
                                    } else {
                                        val safeBase = email.substringBefore("@").lowercase()
                                            .replace(Regex("[^a-z0-9._-]"), "")
                                            .take(16).ifBlank { "member" }
                                        val username = safeBase + user.uid.takeLast(5).lowercase()
                                        val profileData = hashMapOf<String, Any>(
                                            "uid" to user.uid,
                                            "email" to email.trim(),
                                            "username" to username,
                                            "usernameLower" to username,
                                            "displayName" to fullName.trim(),
                                            "firstName" to fullName.trim().substringBefore(" "),
                                            "lastName" to fullName.trim().substringAfter(" ", ""),
                                            "bio" to "",
                                            "photoURL" to "",
                                            "gender" to "unspecified",
                                            "showAgePublicly" to false,
                                            "showOnlineStatus" to true,
                                            "showCountryPublicly" to true,
                                            "online" to false,
                                            "createdAt" to FieldValue.serverTimestamp()
                                        )
                                        FirebaseFirestore.getInstance().collection("users").document(user.uid)
                                            .set(profileData)
                                            .addOnCompleteListener { saveTask ->
                                                if (!saveTask.isSuccessful) {
                                                    loading = false
                                                    message = "Account created, but saving your profile failed: " +
                                                        (saveTask.exception?.localizedMessage ?: "Please try again.")
                                                } else {
                                                    user.sendEmailVerification().addOnCompleteListener { verification ->
                                                        loading = false
                                                        if (verification.isSuccessful) {
                                                            auth.signOut()
                                                            mode = "login"
                                                            password = ""
                                                            message = "Account created. Check your email for the verification link, then log in."
                                                        } else {
                                                            message = "Account created, but the verification email could not be sent. Try logging in and requesting it again."
                                                        }
                                                    }
                                                }
                                            }
                                    }
                                } ?: run {
                                    loading = false
                                    message = "Account created, but the profile could not be updated."
                                }
                            }
                        }
                }
            },
            onForgotPassword = {
                if (email.isBlank()) {
                    message = "Enter your email address first."
                } else {
                    loading = true
                    auth.sendPasswordResetEmail(email.trim()).addOnCompleteListener { task ->
                        loading = false
                        message = if (task.isSuccessful) {
                            "If an account exists for this email, a password reset link has been sent."
                        } else {
                            task.exception?.localizedMessage ?: "Could not send the reset email."
                        }
                    }
                }
            }
        )
    }
}

@Composable
private fun LoginScreen(
    fullName: String,
    email: String,
    password: String,
    mode: String,
    message: String,
    loading: Boolean,
    onFullNameChange: (String) -> Unit,
    onEmailChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onModeChange: (String) -> Unit,
    onLogin: () -> Unit,
    onCreateAccount: () -> Unit,
    onForgotPassword: () -> Unit
) {
    val isSignup = mode == "signup"
    val isForgot = mode == "forgot"
    Box(
        modifier = Modifier.fillMaxSize().background(
            Brush.verticalGradient(listOf(Color(0xFF071426), Color(0xFF102B50), Color(0xFF071426)))
        ).padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            color = Color(0xF2122038),
            shape = RoundedCornerShape(28.dp)
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("Connect•", color = Color.White, fontSize = 36.sp, fontWeight = FontWeight.Bold)
                Text("SOCIAL", color = Color(0xFF93C5FD), fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 5.sp)
                Spacer(Modifier.height(25.dp))
                Text(
                    when { isSignup -> "Create your account"; isForgot -> "Reset your password"; else -> "Welcome back" },
                    color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold
                )
                Text(
                    when { isSignup -> "Join your community"; isForgot -> "We'll email you a reset link"; else -> "Log in to Connect Social" },
                    color = Color(0xFFBFDBFE)
                )
                Spacer(Modifier.height(22.dp))
                if (isSignup) {
                    OutlinedTextField(
                        value = fullName, onValueChange = onFullNameChange,
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Full name") }
                    )
                    Spacer(Modifier.height(12.dp))
                }
                OutlinedTextField(
                    value = email, onValueChange = onEmailChange,
                    modifier = Modifier.fillMaxWidth(), singleLine = true,
                    label = { Text("Email address") }
                )
                if (!isForgot) {
                    Spacer(Modifier.height(12.dp))
                    OutlinedTextField(
                        value = password, onValueChange = onPasswordChange,
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text(if (isSignup) "Create password" else "Password") },
                        visualTransformation = PasswordVisualTransformation()
                    )
                }
                if (!isSignup && !isForgot) {
                    TextButton(onClick = { onModeChange("forgot") }, enabled = !loading) {
                        Text("Forgot password?", color = Color(0xFF93C5FD))
                    }
                }
                Spacer(Modifier.height(14.dp))
                Button(
                    onClick = { if (isSignup) onCreateAccount() else if (isForgot) onForgotPassword() else onLogin() },
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    enabled = !loading,
                    colors = ButtonDefaults.buttonColors(containerColor = ConnectBlue),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    if (loading) CircularProgressIndicator(color = Color.White)
                    else Text(when { isSignup -> "Create account"; isForgot -> "Send reset link"; else -> "Log in" }, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                }
                if (message.isNotBlank()) {
                    Spacer(Modifier.height(16.dp))
                    Text(message, color = if (message.startsWith("Account created")) Color(0xFF86EFAC) else Color(0xFFFCA5A5), fontSize = 13.sp)
                }
                Spacer(Modifier.height(12.dp))
                TextButton(onClick = {
                    onModeChange(if (isForgot) "login" else if (isSignup) "login" else "signup")
                }, enabled = !loading) {
                    Text(
                        when { isForgot -> "Back to log in"; isSignup -> "Already have an account? Log in"; else -> "Create a new account" },
                        color = Color(0xFF93C5FD)
                    )
                }
                Text("Native Android · Secure Firebase authentication", color = MutedText, fontSize = 11.sp)
            }
        }
    }
}

@Composable
private fun NativeHome(email: String, onSignOut: () -> Unit) {
    var selectedTab by remember { mutableStateOf("Home") }
    Scaffold(
        containerColor = DeepNavy,
        topBar = {
            Row(
                modifier = Modifier.fillMaxWidth().background(Color(0xFF0B1D36)).padding(horizontal = 18.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text("Connect•", color = Color.White, fontSize = 25.sp, fontWeight = FontWeight.ExtraBold)
                    Text("SOCIAL", color = Color(0xFF93C5FD), fontSize = 9.sp, fontWeight = FontWeight.Bold, letterSpacing = 4.sp)
                }
                Text("Preview", color = Color(0xFFBFDBFE), fontSize = 12.sp)
            }
        },
        bottomBar = {
            NavigationBar(containerColor = Color(0xFF0B1D36), contentColor = Color.White) {
                val tabs = listOf("Home" to "⌂", "Find" to "⌕", "Friends" to "♧", "Messages" to "✉")
                tabs.forEach { (name, symbol) ->
                    NavigationBarItem(
                        selected = selectedTab == name,
                        onClick = { selectedTab = name },
                        icon = { Text(symbol, fontSize = 22.sp, fontWeight = FontWeight.Bold) },
                        label = { Text(name, fontSize = 10.sp) },
                        colors = NavigationBarItemDefaults.colors(
                            selectedIconColor = Color.White,
                            selectedTextColor = Color(0xFF93C5FD),
                            indicatorColor = ConnectBlue,
                            unselectedIconColor = MutedText,
                            unselectedTextColor = MutedText
                        )
                    )
                }
            }
        }
    ) { padding ->
        when (selectedTab) {
            "Home" -> HomeFeed(email, onSignOut, Modifier.padding(padding))
            "Find" -> NativeComingSoon("Find people", "Discover people and send friend requests.")
            "Friends" -> NativeComingSoon("Friends", "Your friends and friend requests will appear here.")
            "Messages" -> NativeComingSoon("Messages", "Your private conversations will appear here.")
        }
    }
}

@Composable
private fun HomeFeed(email: String, onSignOut: () -> Unit, modifier: Modifier = Modifier) {
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(bottom = 18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Column(Modifier.padding(horizontal = 16.dp).padding(top = 14.dp)) {
                Text("Welcome to Connect Social", color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                Text(email, color = MutedText, fontSize = 12.sp)
            }
        }
        item {
            Card(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                colors = CardDefaults.cardColors(containerColor = Panel),
                shape = RoundedCornerShape(18.dp)
            ) {
                Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(42.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                        Text(email.take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold)
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text("What's on your mind?", color = Color.White, fontWeight = FontWeight.SemiBold)
                        Text("Post creation will be connected next.", color = MutedText, fontSize = 11.sp)
                    }
                }
            }
        }
        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("Stories", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp, modifier = Modifier.padding(horizontal = 16.dp))
                Row(
                    Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    listOf("Your story", "Friends", "Explore", "Moments").forEachIndexed { index, label ->
                        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(68.dp)) {
                            Box(
                                Modifier.size(58.dp).background(if (index == 0) ConnectBlue else Color(0xFF1B3A63), CircleShape),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(if (index == 0) "+" else "•", color = Color.White, fontSize = 27.sp, fontWeight = FontWeight.Bold)
                            }
                            Spacer(Modifier.height(5.dp))
                            Text(label, color = MutedText, fontSize = 10.sp, maxLines = 1)
                        }
                    }
                }
            }
        }
        item {
            Card(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                colors = CardDefaults.cardColors(containerColor = Panel),
                shape = RoundedCornerShape(18.dp)
            ) {
                Column(Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                    Text("Your feed is getting ready", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    Text(
                        "This is the first native Home screen. Your real posts, reactions, comments and stories will be connected to Firebase in the next stage.",
                        color = MutedText, fontSize = 13.sp
                    )
                    Text("Native Android interface", color = Color(0xFF93C5FD), fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        item {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                TextButton(onClick = onSignOut) {
                    Text("Sign out", color = Color(0xFF93C5FD))
                }
            }
        }
    }
}

@Composable
private fun NativeComingSoon(title: String, description: String) {
    Box(Modifier.fillMaxSize().background(DeepNavy).padding(24.dp), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(title, color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
            Text(description, color = MutedText, fontSize = 14.sp)
            Text("Coming in the next native build", color = Color(0xFF93C5FD), fontSize = 12.sp)
        }
    }
}
