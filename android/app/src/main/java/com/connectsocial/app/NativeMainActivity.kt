package com.connectsocial.app

// Native preview: chat safe-area, feed refresh, and lower Firestore read overhead.

import android.os.Bundle
import android.Manifest
import android.media.MediaRecorder
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.Looper
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONObject
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.content.Intent
import android.util.Base64
import java.io.ByteArrayOutputStream
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.foundation.Image
import androidx.compose.foundation.Canvas
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.ui.draw.clip
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.Velocity
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.ListenerRegistration

private var nativeLightMode by mutableStateOf(false)
private const val CONNECT_ADMIN_UID = "8Ec4cV787gMZLjlJTCL4CUXh9J03"
private val ConnectBlue = Color(0xFF2563EB)
private val DeepNavy: Color get() = if (nativeLightMode) Color(0xFFF3F6FC) else Color(0xFF101827)
private val Panel: Color get() = if (nativeLightMode) Color.White else Color(0xFF182235)
private val MutedText: Color get() = if (nativeLightMode) Color(0xFF66758B) else Color(0xFFA5B1C3)
private val NativePrimaryText: Color get() = if (nativeLightMode) Color(0xFF172033) else Color.White

@Composable
private fun ConnectVerifiedBadge(modifier: Modifier = Modifier.size(18.dp)) {
    Canvas(modifier = modifier) {
        val sx = size.width / 20f
        val sy = size.height / 20f
        val p = Path().apply {
            moveTo(10f*sx, 0.8f*sy)
            lineTo(12.1f*sx, 2f*sy); lineTo(14.5f*sx, 1.8f*sy)
            lineTo(15.7f*sx, 3.9f*sy); lineTo(17.8f*sx, 5.1f*sy)
            lineTo(17.6f*sx, 7.5f*sy); lineTo(18.8f*sx, 9.6f*sy)
            lineTo(17.6f*sx, 11.7f*sy); lineTo(17.8f*sx, 14.1f*sy)
            lineTo(15.7f*sx, 15.3f*sy); lineTo(14.5f*sx, 17.4f*sy)
            lineTo(12.1f*sx, 17.2f*sy); lineTo(10f*sx, 19.2f*sy)
            lineTo(7.9f*sx, 18f*sy); lineTo(5.5f*sx, 18.2f*sy)
            lineTo(4.3f*sx, 16.1f*sy); lineTo(2.2f*sx, 14.9f*sy)
            lineTo(2.4f*sx, 12.5f*sy); lineTo(1.2f*sx, 10f*sy)
            lineTo(2.4f*sx, 7.9f*sy); lineTo(2.2f*sx, 5.5f*sy)
            lineTo(4.3f*sx, 4.3f*sy); lineTo(5.5f*sx, 2.2f*sy)
            lineTo(7.9f*sx, 2.4f*sy); close()
        }
        drawPath(p, Color(0xFF1877F2))
        drawLine(Color.White, Offset(5.8f*sx, 10.2f*sy), Offset(8.5f*sx, 12.8f*sy), strokeWidth = 1.9f*sx, cap = androidx.compose.ui.graphics.StrokeCap.Round)
        drawLine(Color.White, Offset(8.5f*sx, 12.8f*sy), Offset(14.2f*sx, 7f*sy), strokeWidth = 1.9f*sx, cap = androidx.compose.ui.graphics.StrokeCap.Round)
    }
}

class NativeMainActivity : ComponentActivity() {
    override fun onStart() {
        super.onStart()
        FirebaseAuth.getInstance().currentUser?.uid?.let { uid ->
            val profileRef = FirebaseFirestore.getInstance().collection("users").document(uid)
            profileRef.get().addOnSuccessListener { snapshot ->
                val visible = snapshot.getBoolean("showOnlineStatus") != false
                profileRef.update(mapOf("online" to visible, "lastSeen" to FieldValue.serverTimestamp()))
            }
        }
    }

    override fun onStop() {
        FirebaseAuth.getInstance().currentUser?.uid?.let { uid ->
            FirebaseFirestore.getInstance().collection("users").document(uid).update(
                mapOf("online" to false, "lastSeen" to FieldValue.serverTimestamp())
            )
        }
        super.onStop()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val themePrefs = remember { getSharedPreferences("connect_social_theme", MODE_PRIVATE) }
            var lightTheme by remember { mutableStateOf(themePrefs.getBoolean("lightTheme", false)) }
            SideEffect { nativeLightMode = lightTheme }
            MaterialTheme(colorScheme = if (lightTheme) lightColorScheme(
                primary = ConnectBlue, background = Color(0xFFF3F6FC),
                surface = Color.White, onSurface = Color(0xFF172033),
                onBackground = Color(0xFF172033), onPrimary = Color.White
            ) else darkColorScheme(
                primary = ConnectBlue, background = Color(0xFF101827), surface = Color(0xFF182235),
                onSurface = Color(0xFFEDF2FA), onBackground = Color(0xFFEDF2FA),
                onPrimary = Color.White
            )) {
                NativeConnectSocial(lightTheme = lightTheme, onThemeChange = { useLight ->
                    themePrefs.edit().putBoolean("lightTheme", useLight).commit()
                    nativeLightMode = useLight
                    lightTheme = useLight
                })
            }
        }
    }
}


private fun requestNativeEmailCode(endpoint: String, email: String, code: String = "", callback: (Boolean, String) -> Unit) {
    Thread {
        var connection: HttpURLConnection? = null
        var success = false
        var message = "Verification request failed."
        try {
            connection = (URL("https://connect-social-verification.williamsjenifermary.workers.dev/" + endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                doOutput = true
                connectTimeout = 20000
                readTimeout = 20000
                setRequestProperty("Content-Type", "application/json")
            }
            val payload = JSONObject().put("email", email.trim().lowercase())
            if (code.isNotBlank()) payload.put("code", code.trim())
            connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
            val responseCode = connection.responseCode
            val body = (if (responseCode in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            val json = JSONObject(body)
            success = responseCode in 200..299 && if (endpoint == "verify-code") json.optBoolean("verified") else json.optBoolean("success")
            message = if (success) {
                if (endpoint == "verify-code") "Email verified." else "A 6-digit code has been sent to your email."
            } else json.optString("error").ifBlank { "Verification request failed." }
        } catch (e: Exception) {
            message = e.localizedMessage ?: "Could not contact the verification service."
        } finally {
            connection?.disconnect()
        }
        Handler(Looper.getMainLooper()).post { callback(success, message) }
    }.start()
}

@Composable
private fun NativeConnectSocial(lightTheme: Boolean, onThemeChange: (Boolean) -> Unit) {
    var splashVisible by remember { mutableStateOf(true) }
    LaunchedEffect(Unit) {
        delay(7000)
        splashVisible = false
    }
    if (splashVisible) {
        SignatureConnectSplash(lightTheme = lightTheme)
        return
    }
    val auth = remember { FirebaseAuth.getInstance() }
    var fullName by remember { mutableStateOf("") }
    var country by remember { mutableStateOf("") }
    var birthDate by remember { mutableStateOf("") }
    var gender by remember { mutableStateOf("unspecified") }
    var emailCode by remember { mutableStateOf("") }
    var emailCodeSent by remember { mutableStateOf(false) }
    var emailCodeVerified by remember { mutableStateOf(false) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var mode by remember { mutableStateOf("login") }
    var signedInEmail by remember { mutableStateOf(auth.currentUser?.email.orEmpty()) }
    var signedInUid by remember { mutableStateOf(auth.currentUser?.uid.orEmpty()) }

    if (signedInEmail.isNotBlank()) {
        NativeHome(
            email = signedInEmail,
            uid = signedInUid,
            lightTheme = lightTheme,
            onThemeChange = onThemeChange,
            onSignOut = {
                auth.signOut()
                signedInEmail = ""
                signedInUid = ""
                mode = "login"
                message = "You have signed out."
            }
        )
    } else {
        LoginScreen(
            fullName = fullName,
            country = country,
            birthDate = birthDate,
            gender = gender,
            emailCode = emailCode,
            emailCodeSent = emailCodeSent,
            emailCodeVerified = emailCodeVerified,
            email = email,
            password = password,
            mode = mode,
            message = message,
            loading = loading,
            onFullNameChange = { fullName = it },
            onCountryChange = { country = it },
            onBirthDateChange = { birthDate = it },
            onGenderChange = { gender = it },
            onEmailCodeChange = { emailCode = it },
            onSendCode = {
                if (!email.contains("@")) message = "Enter a valid email address first."
                else {
                    loading = true
                    requestNativeEmailCode("send-code", email) { ok, result ->
                        loading = false
                        message = result
                        if (ok) { emailCodeSent = true; emailCodeVerified = false }
                    }
                }
            },
            onVerifyCode = {
                if (!Regex("^\\d{6}$").matches(emailCode.trim())) message = "Enter the 6-digit code."
                else {
                    loading = true
                    requestNativeEmailCode("verify-code", email, emailCode) { ok, result ->
                        loading = false
                        emailCodeVerified = ok
                        message = result
                    }
                }
            },
            onEmailChange = { email = it; emailCodeSent = false; emailCodeVerified = false; emailCode = "" },
            onPasswordChange = { password = it },
            onModeChange = { mode = it; message = ""; emailCode = ""; emailCodeSent = false; emailCodeVerified = false },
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
                                signedInUid = task.result?.user?.uid.orEmpty()
                                message = ""
                            } else {
                                message = task.exception?.localizedMessage ?: "Login failed. Please try again."
                            }
                        }
                }
            },
            onCreateAccount = {
                val parts = birthDate.trim().split(Regex("[/.-]"))
                val validBirth = parts.size == 3 && parts.all { it.toIntOrNull() != null }
                var age = -1
                if (validBirth) {
                    val day = parts[0].toInt()
                    val month = parts[1].toInt()
                    val year = parts[2].toInt()
                    val calendar = java.util.Calendar.getInstance()
                    calendar.clear()
                    calendar.set(year, month - 1, day)
                    if (calendar.get(java.util.Calendar.YEAR) == year &&
                        calendar.get(java.util.Calendar.MONTH) == month - 1 &&
                        calendar.get(java.util.Calendar.DAY_OF_MONTH) == day) {
                        val today = java.util.Calendar.getInstance()
                        age = today.get(java.util.Calendar.YEAR) - year
                        if (today.get(java.util.Calendar.DAY_OF_YEAR) < calendar.get(java.util.Calendar.DAY_OF_YEAR)) age--
                    }
                }
                if (fullName.trim().split(Regex("\\s+")).size < 2 || email.isBlank() || password.length < 6 ||
                    country.isBlank() || age < 13 || age > 120 || gender !in listOf("female", "male", "unspecified") ||
                    !emailCodeVerified) {
                    message = "Complete your name, birthday (DD-MM-YYYY), gender and country. Verify your email code and use a password with at least 6 characters."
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
                                val nameParts = fullName.trim().split(Regex("\\s+"), limit = 2)
                                val safeBase = email.substringBefore("@").lowercase()
                                    .replace(Regex("[^a-z0-9._-]"), "").take(16).ifBlank { "member" }
                                val username = safeBase + (user?.uid?.takeLast(5)?.lowercase() ?: "")
                                val profileUpdate = com.google.firebase.auth.userProfileChangeRequest {
                                    displayName = fullName.trim()
                                }
                                user?.updateProfile(profileUpdate)?.addOnCompleteListener { profileTask ->
                                    if (!profileTask.isSuccessful || user == null) {
                                        loading = false
                                        message = "Account created, but the profile could not be updated."
                                    } else {
                                        val profileData = hashMapOf<String, Any>(
                                            "uid" to user.uid,
                                            "email" to email.trim(),
                                            "username" to username,
                                            "usernameLower" to username,
                                            "displayName" to fullName.trim(),
                                            "firstName" to nameParts.first(),
                                            "lastName" to nameParts.getOrElse(1) { "" },
                                            "country" to country.trim(),
                                            "bio" to "",
                                            "photoURL" to "",
                                            "gender" to gender,
                                            "showAgePublicly" to false,
                                            "showOnlineStatus" to true,
                                            "showCountryPublicly" to true,
                                            "online" to true,
                                            "createdAt" to FieldValue.serverTimestamp()
                                        )
                                        FirebaseFirestore.getInstance().collection("users").document(user.uid)
                                            .set(profileData)
                                            .continueWithTask {
                                                FirebaseFirestore.getInstance().collection("users").document(user.uid)
                                                    .collection("private").document("details")
                                                    .set(mapOf("age" to age, "birthDate" to birthDate))
                                            }.addOnCompleteListener { saveTask ->
                                                loading = false
                                                if (saveTask.isSuccessful) {
                                                    emailCodeSent = false
                                                    emailCodeVerified = false
                                                    emailCode = ""
                                                    signedInEmail = user.email.orEmpty()
                                                    signedInUid = user.uid
                                                    message = ""
                                                } else message = "Account created, but saving your profile failed: " +
                                                    (saveTask.exception?.localizedMessage ?: "Please try again.")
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
private fun SignatureConnectSplash(lightTheme: Boolean) {
    val backgroundStart = if (lightTheme) Color(0xFFFFFFFF) else Color(0xFF080C18)
    val backgroundEnd = if (lightTheme) Color(0xFFEFF6FF) else Color(0xFF111B30)
    val logoColor = if (lightTheme) Color(0xFF172554) else Color.White
    val textureColor = if (lightTheme) Color(0xFF2563EB).copy(alpha = 0.13f)
        else Color(0xFF60A5FA).copy(alpha = 0.18f)

    Box(
        modifier = Modifier.fillMaxSize()
            .background(Brush.linearGradient(listOf(backgroundStart, backgroundEnd))),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val spacing = 34.dp.toPx()
            var x = -h
            while (x < w) {
                drawLine(textureColor.copy(alpha = 0.65f), androidx.compose.ui.geometry.Offset(x, 0f),
                    androidx.compose.ui.geometry.Offset(x + h, h), strokeWidth = 1.2f)
                x += spacing
            }
            val dotSpacing = 22.dp.toPx()
            var dx = 18.dp.toPx()
            while (dx < w) {
                var dy = 18.dp.toPx()
                while (dy < h) {
                    drawCircle(textureColor, radius = 1.1.dp.toPx(),
                        center = androidx.compose.ui.geometry.Offset(dx, dy))
                    dy += dotSpacing
                }
                dx += dotSpacing
            }
            drawCircle(
                brush = Brush.radialGradient(listOf(Color(0xFF2563EB).copy(alpha = 0.22f), Color.Transparent)),
                radius = w * 0.25f, center = androidx.compose.ui.geometry.Offset(w * 0.08f, h * 0.12f)
            )
            drawCircle(
                brush = Brush.radialGradient(listOf(Color(0xFF2563EB).copy(alpha = 0.18f), Color.Transparent)),
                radius = w * 0.34f, center = androidx.compose.ui.geometry.Offset(w * 0.94f, h * 0.88f)
            )
            for (band in 0 until 5) {
                val baseY = h * (0.17f + band * 0.018f)
                val wave = Path().apply {
                    moveTo(-20.dp.toPx(), baseY)
                    for (step in 0..80) {
                        val px = w * step / 80f
                        val py = baseY + kotlin.math.sin((step / 80f * Math.PI * 2.0) + band * 0.42f).toFloat() * 17.dp.toPx()
                        lineTo(px, py)
                    }
                }
                drawPath(wave, textureColor.copy(alpha = 0.72f), style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.35.dp.toPx()))
            }
            for (band in 0 until 4) {
                val baseY = h * (0.79f + band * 0.018f)
                val wave = Path().apply {
                    moveTo(-20.dp.toPx(), baseY)
                    for (step in 0..80) {
                        val px = w * step / 80f
                        val py = baseY + kotlin.math.sin((step / 80f * Math.PI * 2.0) + band * 0.5f).toFloat() * 13.dp.toPx()
                        lineTo(px, py)
                    }
                }
                drawPath(wave, textureColor.copy(alpha = 0.58f), style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.2.dp.toPx()))
            }
            val diamondCenters = listOf(
                androidx.compose.ui.geometry.Offset(w * 0.13f, h * 0.25f),
                androidx.compose.ui.geometry.Offset(w * 0.87f, h * 0.25f),
                androidx.compose.ui.geometry.Offset(w * 0.13f, h * 0.72f),
                androidx.compose.ui.geometry.Offset(w * 0.87f, h * 0.72f)
            )
            diamondCenters.forEachIndexed { index, center ->
                val radius = 18.dp.toPx() * (1f + (index % 2) * 0.35f)
                val diamond = Path().apply {
                    moveTo(center.x, center.y - radius)
                    lineTo(center.x + radius, center.y)
                    lineTo(center.x, center.y + radius)
                    lineTo(center.x - radius, center.y)
                    close()
                }
                drawPath(diamond, textureColor, style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.dp.toPx()))
                drawCircle(textureColor, radius = radius * 1.65f, center = center,
                    style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.dp.toPx()))
            }
        }

        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("Connect", color = logoColor, fontSize = 38.sp, fontWeight = FontWeight.ExtraBold)
                Text("•", color = ConnectBlue, fontSize = 38.sp, fontWeight = FontWeight.ExtraBold)
            }
            Spacer(Modifier.height(18.dp))
            Box(
                Modifier.width(92.dp).height(4.dp).background(
                    Brush.horizontalGradient(listOf(Color(0xFF93C5FD), ConnectBlue, Color(0xFF93C5FD))),
                    RoundedCornerShape(4.dp)
                )
            )
            Spacer(Modifier.height(18.dp))
            Text(
                "Chat, share and connect with people.",
                color = if (lightTheme) Color(0xFF475569) else Color(0xFFB8C7DD),
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium
            )
        }

        Text(
            "CONNECT SOCIAL",
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 34.dp),
            color = if (lightTheme) Color(0xFF64748B) else Color(0xFF8295B2),
            fontSize = 11.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 3.sp
        )
    }
}

@Composable
private fun LoginScreen(
    fullName: String,
    country: String,
    birthDate: String,
    gender: String,
    emailCode: String,
    emailCodeSent: Boolean,
    emailCodeVerified: Boolean,
    email: String,
    password: String,
    mode: String,
    message: String,
    loading: Boolean,
    onFullNameChange: (String) -> Unit,
    onCountryChange: (String) -> Unit,
    onBirthDateChange: (String) -> Unit,
    onGenderChange: (String) -> Unit,
    onEmailCodeChange: (String) -> Unit,
    onSendCode: () -> Unit,
    onVerifyCode: () -> Unit,
    onEmailChange: (String) -> Unit,
    onPasswordChange: (String) -> Unit,
    onModeChange: (String) -> Unit,
    onLogin: () -> Unit,
    onCreateAccount: () -> Unit,
    onForgotPassword: () -> Unit
) {
    val isSignup = mode == "signup"
    val isForgot = mode == "forgot"
    Box(Modifier.fillMaxSize().background(Color(0xFF080D1B))) {
        androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val lineColor = Color(0xFF24416D).copy(alpha = 0.48f)
            val dotColor = Color(0xFF355B91).copy(alpha = 0.42f)
            for (i in -8..18) {
                val x = i * 76f
                drawLine(lineColor, androidx.compose.ui.geometry.Offset(x, 0f),
                    androidx.compose.ui.geometry.Offset(x + h * 0.58f, h), 1.1f)
                drawLine(lineColor.copy(alpha = 0.22f), androidx.compose.ui.geometry.Offset(x + h * 0.58f, 0f),
                    androidx.compose.ui.geometry.Offset(x, h), 0.8f)
            }
            var y = 18f
            while (y < h) {
                var x = 18f
                while (x < w) {
                    drawCircle(dotColor, radius = 1.6f, center = androidx.compose.ui.geometry.Offset(x, y))
                    x += 28f
                }
                y += 28f
            }
            drawCircle(Color(0xFF173A70).copy(alpha = 0.28f), radius = w * 0.17f,
                center = androidx.compose.ui.geometry.Offset(0f, h * 0.12f))
            drawCircle(Color(0xFF173A70).copy(alpha = 0.24f), radius = w * 0.20f,
                center = androidx.compose.ui.geometry.Offset(w, h * 0.88f))
            drawCircle(Color(0xFF2D5A94).copy(alpha = 0.18f), radius = w * 0.38f,
                center = androidx.compose.ui.geometry.Offset(w * 0.5f, h * 0.5f),
                style = androidx.compose.ui.graphics.drawscope.Stroke(width = 1.2f))
        }
        Column(
            Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState())
                .padding(horizontal = 24.dp, vertical = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(Modifier.height(18.dp))
            Text("Connect•", color = NativePrimaryText, fontSize = 36.sp, fontWeight = FontWeight.ExtraBold)
            Text("SOCIAL", color = Color(0xFF60A5FA), fontSize = 12.sp,
                fontWeight = FontWeight.Bold, letterSpacing = 5.sp)
            Spacer(Modifier.height(26.dp))
            Text(
                when { isSignup -> "Join Connect Social"; isForgot -> "Reset your password"; else -> "Welcome to" },
                color = NativePrimaryText, fontSize = 27.sp, fontWeight = FontWeight.Bold
            )
            if (!isForgot) Text("Connect Social", color = Color(0xFF8DB7FF),
                fontSize = 23.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(12.dp))
            Text(
                when { isSignup -> "Create your account and connect with people."; isForgot -> "Enter your email address to reset your password."; else -> "Chat, share and connect with people." },
                color = Color(0xFFB8C4D8), fontSize = 14.sp
            )
            Spacer(Modifier.height(28.dp))
            if (!isForgot) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Button(
                        onClick = { onModeChange("login") },
                        modifier = Modifier.weight(1f).height(52.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = if (!isSignup) ConnectBlue else Color(0xFF17243B)),
                        shape = RoundedCornerShape(13.dp)
                    ) { Text("Login", color = NativePrimaryText, fontWeight = FontWeight.Bold) }
                    OutlinedButton(
                        onClick = { onModeChange("signup") },
                        modifier = Modifier.weight(1f).height(52.dp),
                        border = androidx.compose.foundation.BorderStroke(1.5.dp, ConnectBlue),
                        shape = RoundedCornerShape(13.dp)
                    ) { Text("Sign up", color = Color(0xFF9FC0FF), fontWeight = FontWeight.Bold) }
                }
            }
            Spacer(Modifier.height(30.dp))
            if (isSignup) {
                NativeAuthField(fullName, onFullNameChange, "First and last name")
                val birthParts = birthDate.split("-").let { if (it.size == 3) it else listOf("", "", "") }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(9.dp)) {
                    OutlinedTextField(
                        value = birthParts[0], onValueChange = { onBirthDateChange(it.filter(Char::isDigit).take(2) + "-" + birthParts[1] + "-" + birthParts[2]) },
                        modifier = Modifier.weight(1f), singleLine = true, label = { Text("D") }
                    )
                    OutlinedTextField(
                        value = birthParts[1], onValueChange = { onBirthDateChange(birthParts[0] + "-" + it.filter(Char::isDigit).take(2) + "-" + birthParts[2]) },
                        modifier = Modifier.weight(1f), singleLine = true, label = { Text("M") }
                    )
                    OutlinedTextField(
                        value = birthParts[2], onValueChange = { onBirthDateChange(birthParts[0] + "-" + birthParts[1] + "-" + it.filter(Char::isDigit).take(4)) },
                        modifier = Modifier.weight(1.5f), singleLine = true, label = { Text("Y") }
                    )
                }
                var countryExpanded by remember { mutableStateOf(false) }
                val countryOptions = java.util.Locale.getISOCountries()
                    .map { java.util.Locale("", it).displayCountry }
                    .filter { it.isNotBlank() }.distinct().sorted()
                Box(Modifier.fillMaxWidth()) {
                    OutlinedTextField(
                        value = country, onValueChange = { onCountryChange(it); countryExpanded = true },
                        modifier = Modifier.fillMaxWidth(), singleLine = true,
                        label = { Text("Search your country") },
                        trailingIcon = { TextButton(onClick = { countryExpanded = !countryExpanded }) { Text("⌄") } }
                    )
                    DropdownMenu(
                        expanded = countryExpanded,
                        onDismissRequest = { countryExpanded = false },
                        modifier = Modifier.fillMaxWidth(0.88f).heightIn(max = 250.dp)
                    ) {
                        countryOptions.filter { it.contains(country, ignoreCase = true) }
                            .forEach { option ->
                                DropdownMenuItem(
                                    text = { Text(option) },
                                    onClick = { onCountryChange(option); countryExpanded = false }
                                )
                            }
                    }
                }
                Text("Gender", color = NativePrimaryText, modifier = Modifier.align(Alignment.Start))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    listOf("female" to "Female", "male" to "Male", "unspecified" to "Prefer not to say").forEach { (value, label) ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RadioButton(selected = gender == value, onClick = { onGenderChange(value) })
                            Text(label, color = NativePrimaryText, fontSize = 10.sp)
                        }
                    }
                }
            }
            NativeAuthField(email, onEmailChange, if (isSignup) "Email address" else "Email / Phone number")
            if (isSignup) {
                if (emailCodeSent && !emailCodeVerified) {
                    NativeAuthField(emailCode, onEmailCodeChange, "6-digit email code")
                    TextButton(onClick = onVerifyCode, enabled = !loading) {
                        Text("Verify email code", color = Color(0xFF8DB7FF))
                    }
                }
                if (emailCodeVerified) Text("✓ Email verified", color = Color(0xFF86EFAC))
                if (!emailCodeVerified) TextButton(onClick = onSendCode, enabled = !loading) {
                    Text(if (emailCodeSent) "Resend verification code" else "Send 6-digit verification code",
                        color = Color(0xFF8DB7FF))
                }
            }
            if (!isForgot) {
                Spacer(Modifier.height(8.dp))
                NativeAuthField(password, onPasswordChange, "Password", true)
            }
            if (!isSignup && !isForgot) {
                TextButton(onClick = { onModeChange("forgot") }, modifier = Modifier.align(Alignment.End)) {
                    Text("Forgot password?", color = NativePrimaryText, fontWeight = FontWeight.SemiBold)
                }
            }
            Spacer(Modifier.height(16.dp))
            Button(
                onClick = { if (isSignup) onCreateAccount() else if (isForgot) onForgotPassword() else onLogin() },
                modifier = Modifier.fillMaxWidth().height(58.dp),
                enabled = !loading,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF637FF5)),
                shape = RoundedCornerShape(14.dp)
            ) {
                if (loading) CircularProgressIndicator(color = NativePrimaryText)
                else Text(when { isSignup -> if (emailCodeVerified) "Create account" else "Sign up"; isForgot -> "Send reset link"; else -> "Login" },
                    color = NativePrimaryText, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            }
            if (message.isNotBlank()) {
                Spacer(Modifier.height(12.dp))
                Text(message, color = if (message.startsWith("Account created")) Color(0xFF86EFAC) else Color(0xFFFFA6A6),
                    fontSize = 12.sp)
            }
            Spacer(Modifier.height(34.dp))
            Text(
                when { isForgot -> "Back to log in"; isSignup -> "Already have an account? Log in"; else -> "Don't have an account? Sign up" },
                color = Color(0xFFB8C4D8),
                modifier = Modifier.clickable { onModeChange(if (isForgot || isSignup) "login" else "signup") }
                    .padding(12.dp)
            )
            Spacer(Modifier.height(12.dp))
        }
    }
}

@Composable
private fun NativeAuthField(
    value: String,
    onValueChange: (String) -> Unit,
    label: String,
    password: Boolean = false
) {
    OutlinedTextField(
        value = value,
        onValueChange = onValueChange,
        modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp),
        singleLine = true,
        label = { Text(label, color = Color(0xFFB8C4D8)) },
        visualTransformation = if (password) PasswordVisualTransformation() else androidx.compose.ui.text.input.VisualTransformation.None,
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = Color.White,
            unfocusedTextColor = Color.White,
            focusedBorderColor = Color(0xFF4388F5),
            unfocusedBorderColor = Color(0xFF34445F),
            cursorColor = Color(0xFF8DB7FF),
            focusedContainerColor = Color(0xFF111D31),
            unfocusedContainerColor = Color(0xFF111D31)
        )
    )
}

@Composable
private fun NativeHome(email: String, uid: String, lightTheme: Boolean, onThemeChange: (Boolean) -> Unit, onSignOut: () -> Unit) {
    LaunchedEffect(lightTheme) { nativeLightMode = lightTheme }
    var selectedTab by remember { mutableStateOf("Home") }
    var viewingProfileUid by remember { mutableStateOf<String?>(null) }
    var commentsOpen by remember { mutableStateOf(false) }
    Scaffold(
        containerColor = DeepNavy,
        topBar = {
            if (!commentsOpen) Row(
                modifier = Modifier.fillMaxWidth().statusBarsPadding().background(Panel).padding(horizontal = 18.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Text("Connect", color = NativePrimaryText, fontSize = 25.sp, fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.7).sp)
                        Text("•", color = ConnectBlue, fontSize = 29.sp, fontWeight = FontWeight.Black)
                    }
                    Text("YOUR PEOPLE. YOUR SPACE.", color = MutedText, fontSize = 8.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.8.sp)
                }
                TextButton(onClick = { selectedTab = "Notifications" }) {
                    Text("🔔", color = Color(0xFFBFDBFE), fontSize = 18.sp)
                }
            }
        },
        bottomBar = {
            if (!commentsOpen) Surface(color = Panel, shadowElevation = 16.dp) {
                Column(
                    Modifier.fillMaxWidth().windowInsetsPadding(WindowInsets.navigationBars)
                ) {
                    val tabs = listOf("Home" to "⌂", "Find" to "⌕", "Friends" to "♧", "Messages" to "✉", "More" to "•••")
                    Row(
                        Modifier.fillMaxWidth().padding(horizontal = 9.dp, vertical = 5.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        tabs.forEach { (name, symbol) ->
                            val active = selectedTab == name
                            Column(
                                Modifier.weight(1f)
                                    .background(if (active) ConnectBlue.copy(alpha = 0.16f) else Color.Transparent, RoundedCornerShape(15.dp))
                                    .clickable { selectedTab = name }
                                    .padding(vertical = 6.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(2.dp)
                            ) {
                                Box(
                                    Modifier.size(if (active) 32.dp else 29.dp)
                                        .background(if (active) ConnectBlue else Color.Transparent, CircleShape),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(symbol, color = if (active) Color.White else MutedText,
                                        fontSize = if (active) 20.sp else 18.sp, fontWeight = FontWeight.Bold)
                                }
                                Text(name, color = if (active) Color(0xFF93C5FD) else MutedText,
                                    fontSize = 10.sp, fontWeight = if (active) FontWeight.Bold else FontWeight.Medium,
                                    maxLines = 1)
                            }
                        }
                    }
                }
            }
        }
    ) { padding ->
        if (viewingProfileUid != null) {
            NativePublicProfile(profileUid = viewingProfileUid!!, viewerUid = uid, onBack = { viewingProfileUid = null })
        } else when (selectedTab) {
            "Home" -> HomeFeed(email, uid, onSignOut, onOpenProfile = { viewingProfileUid = it }, onCommentsOpenChange = { commentsOpen = it }, modifier = if (commentsOpen) Modifier.fillMaxSize() else Modifier.padding(padding))
            "Find" -> NativeFindPeople(uid, onOpenProfile = { viewingProfileUid = it }, modifier = Modifier.padding(padding))
            "Friends" -> NativeFriends(uid)
            "Messages" -> NativeMessages(uid, modifier = Modifier.padding(padding))
            "Profile" -> NativeProfile(email, uid)
            "Notifications" -> NativeNotifications(uid)
            "More" -> NativeMoreMenu(
                email = email, uid = uid, lightTheme = lightTheme,
                onThemeChange = onThemeChange,
                onSelect = { selectedTab = it }, onSignOut = onSignOut
            )
            "Theme" -> NativeThemeScreen(lightTheme = lightTheme, onThemeChange = onThemeChange)
            "Report Center" -> NativeReportCenter(uid = uid, email = email)
            "Live Support" -> NativeLiveSupport(uid = uid)
            "Admin" -> NativeAdminDashboard(uid = uid)
            "Premium Verification" -> NativePremiumVerification(uid = uid)
        }
    }
}

@Composable
private fun NativeMoreMenu(
    email: String, uid: String, lightTheme: Boolean,
    onThemeChange: (Boolean) -> Unit, onSelect: (String) -> Unit, onSignOut: () -> Unit
) {
    val entries = listOf(
        "🔔" to ("Notifications" to "Notifications"),
        "⚑" to ("Report Center" to "Report Center"),
        "🛡️" to ("Live Support" to "Live Support"),
        "👤" to ("Admin" to "Admin"),
        "●" to ("My Profile" to "Profile"),
        "💎" to ("Premium Verification" to "Premium Verification"),
        "☀" to ("Theme" to "Theme")
    )
    Column(Modifier.fillMaxSize().background(DeepNavy).padding(16.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
        Text("More", color = NativePrimaryText, fontSize = 25.sp, fontWeight = FontWeight.Bold)
        entries.forEach { (icon, item) ->
            Card(Modifier.fillMaxWidth().clickable { onSelect(item.second) }, colors = CardDefaults.cardColors(containerColor = Panel)) {
                Row(Modifier.fillMaxWidth().padding(17.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(icon, fontSize = 20.sp); Spacer(Modifier.width(14.dp))
                    Text(item.first, color = NativePrimaryText, fontWeight = FontWeight.SemiBold)
                }
            }
        }
        Card(Modifier.fillMaxWidth().clickable { onSignOut() }, colors = CardDefaults.cardColors(containerColor = Panel)) {
            Text("↪  Log out", color = NativePrimaryText, modifier = Modifier.padding(17.dp))
        }
    }
}


private data class NativeReportItem(val id:String,val category:String,val details:String,val target:String,val status:String,val reporter:String)
private data class NativeSupportItem(val id:String,val text:String,val senderUid:String)

@Composable
private fun NativeReportCenter(uid:String,email:String) {
    val db=remember { FirebaseFirestore.getInstance() }
    var category by remember { mutableStateOf("Account") }
    var target by remember { mutableStateOf("") }
    var details by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().background(DeepNavy).imePadding().verticalScroll(rememberScrollState()).padding(18.dp), verticalArrangement=Arrangement.spacedBy(12.dp)) {
        Text("Report Center",color=NativePrimaryText,fontSize=25.sp,fontWeight=FontWeight.Bold)
        Text("Tell the Connect Social team about a problem. Reports are private and reviewed by an administrator.",color=MutedText)
        Text("What are you reporting?",color=NativePrimaryText,fontWeight=FontWeight.SemiBold)
        listOf("Account","Post","Message","Harassment or bullying","Other problem").forEach { option ->
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(if(category==option) ConnectBlue.copy(alpha=0.18f) else Panel).clickable { category=option }.padding(10.dp),verticalAlignment=Alignment.CenterVertically) {
                RadioButton(selected=category==option,onClick={category=option}); Text(option,color=NativePrimaryText)
            }
        }
        OutlinedTextField(value=target,onValueChange={target=it.take(160)},modifier=Modifier.fillMaxWidth(),label={Text("Username or link (optional)")},singleLine=true)
        OutlinedTextField(value=details,onValueChange={details=it.take(1500)},modifier=Modifier.fillMaxWidth().heightIn(min=130.dp),label={Text("Tell us what happened")},minLines=4)
        Button(enabled=!sending && details.isNotBlank(),modifier=Modifier.fillMaxWidth(),onClick={
            sending=true; status="Submitting report…"
            db.collection("reports").add(mapOf("uid" to uid,"email" to email,"category" to category,"target" to target.trim(),"details" to details.trim(),"status" to "open","createdAt" to FieldValue.serverTimestamp()))
                .addOnSuccessListener { details="";target="";status="Your report was submitted. Thank you for helping keep Connect Social safe.";sending=false }
                .addOnFailureListener { status="Could not submit report: "+(it.localizedMessage ?: "Please try again.");sending=false }
        }) { Text(if(sending) "Submitting…" else "Submit report") }
        if(status.isNotBlank()) Text(status,color=Color(0xFF93C5FD))
    }
}

@Composable
private fun NativeLiveSupport(uid:String) {
    val db=remember { FirebaseFirestore.getInstance() }
    val thread=remember(uid) { db.collection("supportThreads").document(uid) }
    var messages by remember { mutableStateOf<List<NativeSupportItem>>(emptyList()) }
    var draft by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("Connecting to Connect Support…") }
    var sending by remember { mutableStateOf(false) }
    DisposableEffect(uid) {
        thread.get().addOnSuccessListener { snap ->
            if(!snap.exists()) thread.set(mapOf("uid" to uid,"members" to listOf(uid,CONNECT_ADMIN_UID),"createdAt" to FieldValue.serverTimestamp()))
                .addOnFailureListener { status="Could not start support: "+(it.localizedMessage ?: "Try again.") }
        }.addOnFailureListener { status="Could not open support: "+(it.localizedMessage ?: "Try again.") }
        val listener=thread.collection("messages").orderBy("createdAt",Query.Direction.ASCENDING).limit(100)
            .addSnapshotListener { snap,error ->
                if(error!=null) status="Support chat unavailable: "+(error.localizedMessage ?: "Try again.")
                else { messages=snap?.documents?.map { d -> NativeSupportItem(d.id,d.getString("text").orEmpty(),d.getString("uid").orEmpty()) }.orEmpty(); status=if(messages.isEmpty()) "Send a message to start a conversation." else "" }
            }
        onDispose { listener.remove() }
    }
    Column(Modifier.fillMaxSize().background(DeepNavy).padding(16.dp)) {
        Text("Live Support",color=NativePrimaryText,fontSize=25.sp,fontWeight=FontWeight.Bold)
        Text("Message the Connect Social support team. Replies appear here.",color=MutedText)
        Spacer(Modifier.height(10.dp))
        Column(Modifier.weight(1f).fillMaxWidth().clip(RoundedCornerShape(15.dp)).background(Panel).verticalScroll(rememberScrollState()).padding(12.dp),verticalArrangement=Arrangement.spacedBy(9.dp)) {
            messages.forEach { m ->
                Row(Modifier.fillMaxWidth(),horizontalArrangement=if(m.senderUid==uid) Arrangement.End else Arrangement.Start) {
                    Column(Modifier.widthIn(max=290.dp).clip(RoundedCornerShape(13.dp)).background(if(m.senderUid==uid) ConnectBlue else DeepNavy).padding(11.dp)) {
                        Text(m.text,color=Color.White); Text(if(m.senderUid==uid) "You" else "Connect Support",color=Color.White.copy(alpha=0.7f),fontSize=10.sp)
                    }
                }
            }
            if(status.isNotBlank()) Text(status,color=MutedText,fontSize=12.sp)
        }
        Spacer(Modifier.height(8.dp))
        Row(Modifier.fillMaxWidth(),verticalAlignment=Alignment.CenterVertically) {
            OutlinedTextField(value=draft,onValueChange={draft=it.take(1200)},modifier=Modifier.weight(1f),placeholder={Text("Write a message…")},maxLines=4)
            Spacer(Modifier.width(7.dp))
            Button(enabled=draft.isNotBlank() && !sending,onClick={
                val body=draft.trim();sending=true
                thread.get().addOnSuccessListener { snap ->
                    val createThread:()->Unit = {
                        thread.collection("messages").add(mapOf("uid" to uid,"text" to body,"createdAt" to FieldValue.serverTimestamp()))
                            .addOnSuccessListener { draft="";sending=false }
                            .addOnFailureListener { status="Message failed: "+(it.localizedMessage ?: "Try again.");sending=false }
                    }
                    if(snap.exists()) createThread() else thread.set(mapOf("uid" to uid,"members" to listOf(uid,CONNECT_ADMIN_UID),"createdAt" to FieldValue.serverTimestamp()))
                        .addOnSuccessListener { createThread() }.addOnFailureListener { status="Could not open support: "+(it.localizedMessage ?: "Try again.");sending=false }
                }.addOnFailureListener { status="Could not send: "+(it.localizedMessage ?: "Try again.");sending=false }
            }) { Text(if(sending) "…" else "Send") }
        }
    }
}

@Composable
private fun NativeAdminDashboard(uid:String) {
    val db=remember { FirebaseFirestore.getInstance() }
    val authorized=uid==CONNECT_ADMIN_UID
    var reports by remember { mutableStateOf<List<NativeReportItem>>(emptyList()) }
    var threads by remember { mutableStateOf<List<String>>(emptyList()) }
    var selected by remember { mutableStateOf<String?>(null) }
    var messages by remember { mutableStateOf<List<NativeSupportItem>>(emptyList()) }
    var reply by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var members by remember { mutableStateOf("—") }
    var posts by remember { mutableStateOf("—") }
    var sending by remember { mutableStateOf(false) }
    LaunchedEffect(uid) {
        if(!authorized) return@LaunchedEffect
        db.collection("users").limit(100).get().addOnSuccessListener { members=it.size().toString() }
        db.collection("posts").limit(100).get().addOnSuccessListener { posts=it.size().toString() }
        db.collection("reports").orderBy("createdAt",Query.Direction.DESCENDING).limit(50).get().addOnSuccessListener { snap ->
            reports=snap.documents.map { d -> NativeReportItem(d.id,d.getString("category").orEmpty(),d.getString("details").orEmpty(),d.getString("target").orEmpty(),d.getString("status").orEmpty(),d.getString("email") ?: d.getString("uid").orEmpty()) }
        }.addOnFailureListener { status="Could not load reports: "+(it.localizedMessage ?: "Try again.") }
        db.collection("supportThreads").limit(100).get().addOnSuccessListener { threads=it.documents.map { d -> d.id } }
            .addOnFailureListener { status="Could not load support inbox: "+(it.localizedMessage ?: "Try again.") }
    }
    DisposableEffect(selected,authorized) {
        if(!authorized || selected==null) onDispose { }
        else {
            val reg=db.collection("supportThreads").document(selected!!).collection("messages").orderBy("createdAt",Query.Direction.ASCENDING).limit(100)
                .addSnapshotListener { snap,error ->
                    if(error!=null) status="Could not load conversation: "+(error.localizedMessage ?: "Try again.")
                    else messages=snap?.documents?.map { d -> NativeSupportItem(d.id,d.getString("text").orEmpty(),d.getString("uid").orEmpty()) }.orEmpty()
                }
            onDispose { reg.remove() }
        }
    }
    if(!authorized) {
        Column(Modifier.fillMaxSize().background(DeepNavy).padding(24.dp),verticalArrangement=Arrangement.spacedBy(10.dp)) {
            Text("Admin",color=NativePrimaryText,fontSize=25.sp,fontWeight=FontWeight.Bold)
            Text("This area is restricted to the authorized Connect Social administrator.",color=MutedText)
        }
        return
    }
    Column(Modifier.fillMaxSize().background(DeepNavy).verticalScroll(rememberScrollState()).padding(15.dp),verticalArrangement=Arrangement.spacedBy(11.dp)) {
        Text("Admin Dashboard",color=NativePrimaryText,fontSize=25.sp,fontWeight=FontWeight.Bold)
        Row(Modifier.fillMaxWidth(),horizontalArrangement=Arrangement.spacedBy(8.dp)) {
            Card(Modifier.weight(1f),colors=CardDefaults.cardColors(containerColor=Panel)) { Column(Modifier.padding(13.dp)) { Text(members,color=NativePrimaryText,fontSize=22.sp,fontWeight=FontWeight.Bold);Text("Members (max 100)",color=MutedText) } }
            Card(Modifier.weight(1f),colors=CardDefaults.cardColors(containerColor=Panel)) { Column(Modifier.padding(13.dp)) { Text(posts,color=NativePrimaryText,fontSize=22.sp,fontWeight=FontWeight.Bold);Text("Posts (max 100)",color=MutedText) } }
        }
        Text("Member reports",color=NativePrimaryText,fontSize=19.sp,fontWeight=FontWeight.Bold)
        if(reports.isEmpty()) Text("No reports found.",color=MutedText)
        reports.forEach { r ->
            Card(colors=CardDefaults.cardColors(containerColor=Panel)) {
                Column(Modifier.fillMaxWidth().padding(12.dp),verticalArrangement=Arrangement.spacedBy(5.dp)) {
                    Text(r.category+" · "+r.status,color=NativePrimaryText,fontWeight=FontWeight.Bold)
                    Text(r.reporter,color=MutedText,fontSize=11.sp)
                    if(r.target.isNotBlank()) Text("Target: "+r.target,color=MutedText,fontSize=12.sp)
                    Text(r.details,color=NativePrimaryText)
                    if(r.status=="open") Button(onClick={
                        db.collection("reports").document(r.id).update(mapOf("status" to "reviewed","reviewedAt" to FieldValue.serverTimestamp(),"reviewedBy" to uid))
                            .addOnSuccessListener { reports=reports.map { old -> if(old.id==r.id) old.copy(status="reviewed") else old } }
                            .addOnFailureListener { status="Could not update report: "+(it.localizedMessage ?: "Try again.") }
                    }) { Text("Mark reviewed") }
                }
            }
        }
        Text("Support inbox",color=NativePrimaryText,fontSize=19.sp,fontWeight=FontWeight.Bold)
        if(selected==null) {
            if(threads.isEmpty()) Text("No support conversations yet.",color=MutedText)
            threads.forEach { threadId ->
                Card(Modifier.fillMaxWidth().clickable { selected=threadId },colors=CardDefaults.cardColors(containerColor=Panel)) {
                    Text("Member conversation · "+threadId.take(12),color=NativePrimaryText,modifier=Modifier.padding(14.dp))
                }
            }
        } else {
            TextButton(onClick={selected=null;messages=emptyList()}) { Text("← Back to inbox") }
            Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Panel).padding(12.dp),verticalArrangement=Arrangement.spacedBy(7.dp)) {
                messages.forEach { m -> Text((if(m.senderUid==uid) "Admin: " else "Member: ")+m.text,color=NativePrimaryText) }
            }
            OutlinedTextField(value=reply,onValueChange={reply=it.take(1200)},modifier=Modifier.fillMaxWidth(),label={Text("Reply to member")})
            Button(enabled=reply.isNotBlank() && !sending,onClick={
                sending=true
                db.collection("supportThreads").document(selected!!).collection("messages")
                    .add(mapOf("uid" to uid,"text" to reply.trim(),"createdAt" to FieldValue.serverTimestamp()))
                    .addOnSuccessListener { reply="";sending=false }
                    .addOnFailureListener { status="Reply failed: "+(it.localizedMessage ?: "Try again.");sending=false }
            }) { Text(if(sending) "Sending…" else "Send reply") }
        }
        if(status.isNotBlank()) Text(status,color=Color(0xFF93C5FD))
    }
}

@Composable
private fun NativePremiumVerification(uid:String) {
    val db=remember { FirebaseFirestore.getInstance() }
    var plan by remember { mutableStateOf("monthly") }
    var kind by remember { mutableStateOf("Creator") }
    var link by remember { mutableStateOf("") }
    var reason by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("Connect Social member") }
    var status by remember { mutableStateOf("Checking your verification status…") }
    var loading by remember { mutableStateOf(true) }
    var submitted by remember { mutableStateOf(false) }
    var sending by remember { mutableStateOf(false) }
    LaunchedEffect(uid) {
        db.collection("users").document(uid).get().addOnSuccessListener { p ->
            username=p.getString("username").orEmpty();displayName=p.getString("displayName") ?: "Connect Social member"
        }
        db.collection("verificationRequests").document(uid).get().addOnSuccessListener { r ->
            loading=false
            if(r.exists()) { submitted=true;status=when(r.getString("status")) {
                "awaiting_payment" -> "Application received — awaiting secure payment setup."
                "approved" -> "Your verification application has been approved."
                "rejected" -> "Your previous application was not approved. Contact Connect Support for help."
                else -> "Application status: "+r.getString("status").orEmpty()
            } } else status="No application submitted yet."
        }.addOnFailureListener { loading=false;status="Could not check status: "+(it.localizedMessage ?: "Try again.") }
    }
    Column(Modifier.fillMaxSize().background(DeepNavy).imePadding().verticalScroll(rememberScrollState()).padding(18.dp),verticalArrangement=Arrangement.spacedBy(11.dp)) {
        Text("Premium Verification",color=NativePrimaryText,fontSize=25.sp,fontWeight=FontWeight.Bold)
        Text("Apply for Connect Social's blue verification badge. Applications are reviewed by the team.",color=MutedText)
        Card(colors=CardDefaults.cardColors(containerColor=Panel)) {
            Column(Modifier.padding(14.dp),verticalArrangement=Arrangement.spacedBy(6.dp)) {
                Text("Application status",color=NativePrimaryText,fontWeight=FontWeight.Bold)
                Text(status,color=Color(0xFF93C5FD))
                Text("Payments are not connected. Applying does not charge you or activate Premium.",color=MutedText,fontSize=12.sp)
            }
        }
        Text("Choose a plan",color=NativePrimaryText,fontWeight=FontWeight.SemiBold)
        listOf("weekly" to "Weekly · ₦1,000","monthly" to "Monthly · ₦3,000","yearly" to "Yearly · ₦25,000").forEach { (key,label) ->
            Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(11.dp)).background(if(plan==key) ConnectBlue.copy(alpha=0.18f) else Panel).clickable { plan=key }.padding(9.dp),verticalAlignment=Alignment.CenterVertically) {
                RadioButton(selected=plan==key,onClick={plan=key});Text(label,color=NativePrimaryText)
            }
        }
        Text("Application type",color=NativePrimaryText,fontWeight=FontWeight.SemiBold)
        listOf("Creator","Business","Organization","Other").forEach { option ->
            Row(Modifier.fillMaxWidth().clickable { kind=option },verticalAlignment=Alignment.CenterVertically) {
                RadioButton(selected=kind==option,onClick={kind=option});Text(option,color=NativePrimaryText)
            }
        }
        OutlinedTextField(value=link,onValueChange={link=it.take(300)},modifier=Modifier.fillMaxWidth(),label={Text("Public website or profile link (optional)")},singleLine=true)
        OutlinedTextField(value=reason,onValueChange={reason=it.take(800)},modifier=Modifier.fillMaxWidth().heightIn(min=120.dp),label={Text("Why should your account be verified?")},minLines=4)
        Button(enabled=!loading && !submitted && !sending && reason.isNotBlank(),modifier=Modifier.fillMaxWidth(),onClick={
            sending=true
            val cleanLink=link.trim().let { v -> if(v.isBlank() || v.startsWith("https://") || v.startsWith("http://")) v else "https://"+v }
            val price=when(plan) { "weekly" -> "₦1,000"; "yearly" -> "₦25,000"; else -> "₦3,000" }
            val payload=mapOf("uid" to uid,"username" to username,"displayName" to displayName,"plan" to plan,"currency" to "NGN","country" to "NG","price" to price,"applicationType" to kind,"publicLink" to cleanLink,"reason" to reason.trim(),"status" to "awaiting_payment","paymentStatus" to "not_connected","createdAt" to FieldValue.serverTimestamp())
            db.collection("verificationRequests").document(uid).set(payload)
                .addOnSuccessListener { submitted=true;sending=false;status="Application received — awaiting secure payment setup." }
                .addOnFailureListener { sending=false;status="Could not submit application: "+(it.localizedMessage ?: "Try again.") }
        }) { Text(if(sending) "Submitting…" else "Submit application") }
        if(loading) CircularProgressIndicator(color=ConnectBlue)
    }
}


@Composable
private fun NativeThemeScreen(lightTheme: Boolean, onThemeChange: (Boolean) -> Unit) {
    Column(Modifier.fillMaxSize().background(DeepNavy).padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        Text("Theme", color = NativePrimaryText, fontSize = 25.sp, fontWeight = FontWeight.Bold)
        Text("Choose the appearance for Connect Social. Your choice is saved on this device.", color = MutedText)
        listOf(false to "Dark Mode", true to "Light Mode").forEach { (light, label) ->
            Card(
                Modifier.fillMaxWidth().clickable { if (lightTheme != light) onThemeChange(light) },
                colors = CardDefaults.cardColors(containerColor = if (lightTheme == light) ConnectBlue.copy(alpha = 0.18f) else Panel),
                border = if (lightTheme == light) androidx.compose.foundation.BorderStroke(1.dp, ConnectBlue) else null
            ) {
                Row(Modifier.fillMaxWidth().padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text(if (light) "☀" else "☾", color = NativePrimaryText, fontSize = 22.sp)
                    Spacer(Modifier.width(14.dp))
                    Text(label, color = NativePrimaryText, modifier = Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                    RadioButton(selected = lightTheme == light, onClick = { onThemeChange(light) })
                }
            }
        }
        Text(if (lightTheme) "Light mode is active." else "Dark mode is active.", color = Color(0xFF60A5FA), fontWeight = FontWeight.SemiBold)
    }
}

private data class NativeReaction(val uid: String, val name: String, val photoURL: String, val emoji: String)
private data class NativeComment(val id: String, val uid: String, val name: String, val text: String, val likes: Long = 0L, val likedBy: List<String> = emptyList(), val replyCount: Long = 0L)
private data class NativePost(
    val id: String,
    val uid: String,
    val name: String,
    val text: String,
    val likes: Long,
    val imageData: String,
    val photoURL: String = "",
    val verified: Boolean = false
)

@Composable
private fun HomeFeed(email: String, uid: String, onSignOut: () -> Unit, onOpenProfile: (String) -> Unit, onCommentsOpenChange: (Boolean) -> Unit, modifier: Modifier = Modifier) {
    val db = remember { FirebaseFirestore.getInstance() }
    var displayName by remember { mutableStateOf(email.substringBefore("@")) }
    var myPhotoURL by remember { mutableStateOf("") }
    var draft by remember { mutableStateOf("") }
    var posts by remember { mutableStateOf<List<NativePost>>(emptyList()) }
    var status by remember { mutableStateOf("Loading your feed…") }
    var sending by remember { mutableStateOf(false) }
    var commentPost by remember { mutableStateOf<NativePost?>(null) }
    var commentText by remember { mutableStateOf("") }
    var comments by remember { mutableStateOf<List<NativeComment>>(emptyList()) }
    var replyTarget by remember { mutableStateOf<NativeComment?>(null) }
    var replyText by remember { mutableStateOf("") }
    var commentMenuExpanded by remember { mutableStateOf(false) }
    var commentStatus by remember { mutableStateOf("") }
    var commentSort by remember { mutableStateOf("Newest First") }
    var reactionPost by remember { mutableStateOf<NativePost?>(null) }
    var reactionEntries by remember { mutableStateOf<List<NativeReaction>>(emptyList()) }
    var selectedReaction by remember { mutableStateOf("👍") }
    var pullDistance by remember { mutableFloatStateOf(0f) }
    var refreshing by remember { mutableStateOf(false) }
    var refreshToken by remember { mutableIntStateOf(0) }
    val feedListState = androidx.compose.foundation.lazy.rememberLazyListState()
    var pendingPostPhoto by remember { mutableStateOf("") }
    val context = LocalContext.current
    val postPhotoPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri != null) {
            try {
                val original = context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
                    ?: throw IllegalStateException("Couldn't open this picture.")
                val scale = minOf(1f, 1200f / maxOf(original.width, original.height))
                val bitmap = if (scale < 1f) Bitmap.createScaledBitmap(original,
                    (original.width * scale).toInt().coerceAtLeast(1),
                    (original.height * scale).toInt().coerceAtLeast(1), true) else original
                val output = ByteArrayOutputStream()
                var quality = 72
                bitmap.compress(Bitmap.CompressFormat.JPEG, quality, output)
                while (output.size() > 330_000 && quality > 35) {
                    output.reset(); quality -= 7
                    bitmap.compress(Bitmap.CompressFormat.JPEG, quality, output)
                }
                if (output.size() > 350_000) throw IllegalStateException("Choose a smaller photo.")
                pendingPostPhoto = Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                status = "Photo ready to publish."
            } catch (e: Exception) { status = e.localizedMessage ?: "Couldn't prepare that photo." }
        }
    }

    LaunchedEffect(refreshToken) {
        if (refreshToken > 0) {
            refreshing = true
            db.collection("posts").orderBy("createdAt", Query.Direction.DESCENDING).limit(50).get()
                .addOnSuccessListener { snap ->
                    posts = snap.documents.map { doc ->
                        NativePost(doc.id, doc.getString("uid") ?: "",
                            doc.getString("displayName") ?: "Connect Social member",
                            doc.getString("text") ?: "", doc.getLong("likeCount") ?: 0L,
                            doc.getString("imageData") ?: "", doc.getString("photoURL") ?: "")
                    }
                    status = ""
                    refreshing = false
                }.addOnFailureListener {
                    status = it.localizedMessage ?: "Couldn't refresh the feed."
                    refreshing = false
                }
        }
    }

    DisposableEffect(uid) {
        var profileListener: ListenerRegistration? = null
        var postListener: ListenerRegistration? = null
        profileListener = db.collection("users").document(uid).addSnapshotListener { snap, _ ->
            if (snap != null && snap.exists()) {
                displayName = snap.getString("displayName")?.takeIf { it.isNotBlank() }
                    ?: snap.getString("username") ?: displayName
                myPhotoURL = snap.getString("photoURL") ?: ""
            }
        }
        postListener = db.collection("posts").orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(50).addSnapshotListener { snap, error ->
                if (error != null) {
                    status = "Couldn't load posts: ${error.localizedMessage ?: "Please try again."}"
                } else if (snap != null) {
                    posts = snap.documents.map { doc ->
                        NativePost(
                            id = doc.id,
                            uid = doc.getString("uid") ?: "",
                            name = doc.getString("displayName") ?: "Connect Social member",
                            text = doc.getString("text") ?: "",
                            likes = doc.getLong("likeCount") ?: 0L,
                            imageData = doc.getString("imageData") ?: "",
                            photoURL = doc.getString("photoURL") ?: "",
                            verified = doc.getBoolean("verified") == true || doc.getBoolean("isVerified") == true ||
                                (doc.getString("uid") == CONNECT_ADMIN_UID)
                        )
                    }
                    status = if (posts.isEmpty()) "No posts yet. Be the first to share something." else ""
                }
            }
        onDispose {
            profileListener?.remove()
            postListener?.remove()
        }
    }

    val refreshConnection = remember(feedListState, refreshing) {
        object : NestedScrollConnection {
            override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                if (available.y > 0f && feedListState.firstVisibleItemIndex == 0 &&
                    (feedListState.firstVisibleItemScrollOffset == 0 || pullDistance > 0f)) {
                    pullDistance = (pullDistance + available.y).coerceAtMost(180f)
                    return Offset(0f, available.y)
                }
                if (available.y < 0f) pullDistance = 0f
                return Offset.Zero
            }
            override suspend fun onPostFling(consumed: Velocity, available: Velocity): Velocity {
                if (pullDistance > 64f && !refreshing) refreshToken++
                pullDistance = 0f
                return Velocity.Zero
            }
        }
    }

    LazyColumn(
        state = feedListState,
        modifier = modifier.fillMaxSize().nestedScroll(refreshConnection),
        contentPadding = PaddingValues(bottom = 22.dp, top = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (refreshing || pullDistance > 0f) {
            item {
                Text(if (refreshing) "Refreshing…" else "↓ Pull to refresh",
                    color = MutedText, modifier = Modifier.fillMaxWidth().padding(10.dp), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            }
        }
        item { NativeStories(uid = uid, displayName = displayName) }
        item {
            Card(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                colors = CardDefaults.cardColors(containerColor = Panel),
                shape = RoundedCornerShape(18.dp)
            ) {
                Column(Modifier.padding(15.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (myPhotoURL.isNotBlank()) {
                            coil.compose.AsyncImage(
                                model = myPhotoURL, contentDescription = "Your profile photo",
                                modifier = Modifier.size(40.dp).background(ConnectBlue, CircleShape),
                                contentScale = ContentScale.Crop
                            )
                        } else {
                            Box(Modifier.size(40.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                                Text(displayName.take(1).uppercase(), color = NativePrimaryText, fontWeight = FontWeight.Bold)
                            }
                        }
                        Spacer(Modifier.width(10.dp))
                        Text("What's on your mind?", color = NativePrimaryText, fontWeight = FontWeight.SemiBold)
                    }
                    OutlinedTextField(
                        value = draft, onValueChange = { draft = it },
                        modifier = Modifier.fillMaxWidth(), minLines = 2, maxLines = 5,
                        placeholder = { Text("Share an update…") }
                    )
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TextButton(onClick = { postPhotoPicker.launch(arrayOf("image/*")) }, enabled = !sending) {
                            Text("＋ Photo", color = Color(0xFF93C5FD))
                        }
                        if (pendingPostPhoto.isNotBlank()) {
                            TextButton(onClick = { pendingPostPhoto = "" }) { Text("Remove photo", color = Color(0xFF93C5FD)) }
                        }
                    }
                    Button(
                        onClick = {
                            if ((draft.isNotBlank() || pendingPostPhoto.isNotBlank()) && !sending) {
                                sending = true
                                val post = hashMapOf<String, Any>(
                                    "uid" to uid,
                                    "displayName" to displayName,
                                    "text" to draft.trim(),
                                    "createdAt" to FieldValue.serverTimestamp(),
                                    "likeCount" to 0L
                                )
                                if (pendingPostPhoto.isNotBlank()) post["imageData"] = pendingPostPhoto
                                db.collection("posts").add(post).addOnCompleteListener { task ->
                                    sending = false
                                    if (task.isSuccessful) { draft = ""; pendingPostPhoto = "" }
                                    else status = task.exception?.localizedMessage ?: "Post could not be published."
                                }
                            }
                        },
                        enabled = (draft.isNotBlank() || pendingPostPhoto.isNotBlank()) && !sending,
                        modifier = Modifier.align(Alignment.End),
                        colors = ButtonDefaults.buttonColors(containerColor = ConnectBlue)
                    ) { Text(if (sending) "Posting…" else "Post") }
                }
            }
        }
        if (status.isNotBlank()) {
            item { Text(status, color = MutedText, fontSize = 13.sp, modifier = Modifier.padding(horizontal = 18.dp)) }
        }
        items(posts, key = { it.id }) { post ->
            Card(
                modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp),
                colors = CardDefaults.cardColors(containerColor = Panel),
                shape = RoundedCornerShape(18.dp)
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(11.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { onOpenProfile(post.uid) }, verticalAlignment = Alignment.CenterVertically) {
                        if (post.photoURL.isNotBlank()) {
                            coil.compose.AsyncImage(
                                model = post.photoURL, contentDescription = "Profile photo",
                                modifier = Modifier.size(42.dp).background(ConnectBlue, CircleShape),
                                contentScale = ContentScale.Crop
                            )
                        } else {
                            Box(Modifier.size(42.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                                Text(post.name.take(1).uppercase(), color = NativePrimaryText, fontWeight = FontWeight.Bold)
                            }
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(post.name, color = NativePrimaryText, fontWeight = FontWeight.Bold)
                                if (post.verified) {
                                    Spacer(Modifier.width(5.dp))
                                    ConnectVerifiedBadge(Modifier.size(17.dp))
                                }
                            }
                            Text(if (post.uid == uid) "You" else "Connect Social member", color = MutedText, fontSize = 10.sp)
                        }
                    }
                    if (post.imageData.isNotBlank()) {
                        val postBitmap = remember(post.id) {
                            try {
                                val bytes = Base64.decode(post.imageData, Base64.DEFAULT)
                                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
                            } catch (_: Exception) { null }
                        }
                        if (postBitmap != null) Image(
                            bitmap = postBitmap,
                            contentDescription = "Post photo",
                            modifier = Modifier.fillMaxWidth().heightIn(max = 320.dp),
                            contentScale = ContentScale.Crop
                        )
                    }
                    if (post.text.isNotBlank()) Text(post.text, color = NativePrimaryText, fontSize = 15.sp)
                    Divider(color = Color(0xFF294365))
                    Row(horizontalArrangement = Arrangement.spacedBy(18.dp), verticalAlignment = Alignment.CenterVertically) {
                        TextButton(onClick = {
                            reactionPost = post
                            selectedReaction = "👍"
                            reactionEntries = emptyList()
                            db.collection("posts").document(post.id).collection("reactions").get()
                                .addOnSuccessListener { snap ->
                                    snap.documents.forEach { reactionDoc ->
                                        val reactorUid = reactionDoc.getString("uid") ?: reactionDoc.id
                                        db.collection("users").document(reactorUid).get().addOnSuccessListener { user ->
                                            val entry = NativeReaction(
                                                reactorUid,
                                                user.getString("displayName") ?: "Connect Social member",
                                                user.getString("photoURL") ?: "",
                                                reactionDoc.getString("emoji") ?: "👍"
                                            )
                                            reactionEntries = (reactionEntries.filterNot { it.uid == reactorUid } + entry)
                                                .sortedBy { it.name.lowercase() }
                                        }
                                    }
                                }.addOnFailureListener { status = it.localizedMessage ?: "Couldn't load reactions." }
                        }) { Text("👍 ❤️ 😆  ${post.likes}", color = Color(0xFF93C5FD)) }
                        TextButton(onClick = {
                            commentPost = post
                            onCommentsOpenChange(true)
                            commentText = ""
                            replyTarget = null
                            replyText = ""
                            commentStatus = ""
                            db.collection("posts").document(post.id).collection("comments")
                                .orderBy("createdAt", Query.Direction.DESCENDING).limit(50).get()
                                .addOnSuccessListener { snap ->
                                    comments = snap.documents.map { doc -> NativeComment(doc.id, doc.getString("uid") ?: "", doc.getString("displayName") ?: "Member", doc.getString("text") ?: "", doc.getLong("likes") ?: 0L, (doc.get("likedBy") as? List<*>)?.filterIsInstance<String>() ?: emptyList(), doc.getLong("replyCount") ?: 0L) }
                                }
                        }) { Text("Comment", color = Color(0xFF93C5FD)) }
                    }
                }
            }
        }
        item {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                TextButton(onClick = onSignOut) { Text("Sign out", color = Color(0xFF93C5FD)) }
            }
        }
    }

    commentPost?.let { post ->
        val royalBlue = Color(0xFF0636A8)
        val electricBlue = Color(0xFF087BFF)
        val postBlue = Brush.linearGradient(
            colors = listOf(Color(0xFF0A2D68), Color(0xFF104CA8), Color(0xFF1767CE))
        )
        Box(Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF0A2D68), Color(0xFF104CA8), Color(0xFF1767CE))))) {
            Column(
                Modifier.fillMaxSize()
                    .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top))
                    .imePadding()
            ) {
                Row(
                    Modifier.fillMaxWidth().background(Brush.horizontalGradient(listOf(Color(0xFF062B83), Color(0xFF075BE4), Color(0xFF031B58))))
                        .padding(horizontal = 16.dp, vertical = 13.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    TextButton(onClick = { commentPost = null; onCommentsOpenChange(false) }) {
                        Text("‹", fontSize = 30.sp, color = Color.White)
                    }
                    Text("Comments", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.weight(1f))
                    TextButton(onClick = {
                        val send = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, "${post.name}: ${post.text}") }
                        context.startActivity(Intent.createChooser(send, "Share post"))
                    }) { Text("↗", color = Color.White, fontSize = 20.sp) }
                    TextButton(onClick = {
                        db.collection("posts").document(post.id).collection("comments").orderBy("createdAt", Query.Direction.DESCENDING).limit(50).get()
                            .addOnSuccessListener { snap -> comments = snap.documents.map { doc -> NativeComment(doc.id, doc.getString("uid") ?: "", doc.getString("displayName") ?: "Member", doc.getString("text") ?: "", doc.getLong("likes") ?: 0L, (doc.get("likedBy") as? List<*>)?.filterIsInstance<String>() ?: emptyList(), doc.getLong("replyCount") ?: 0L) } }
                            .addOnFailureListener { commentStatus = it.localizedMessage ?: "Couldn’t refresh comments." }
                    }) { Text("↻", color = Color.White, fontSize = 20.sp) }
                    Box {
                        IconButton(onClick = { commentMenuExpanded = true }) { Text("⋮", color = Color.White, fontSize = 25.sp) }
                        DropdownMenu(expanded = commentMenuExpanded, onDismissRequest = { commentMenuExpanded = false }) {
                            DropdownMenuItem(text = { Text("Share post") }, onClick = {
                                commentMenuExpanded = false
                                val send = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, "${post.name}: ${post.text}") }
                                context.startActivity(Intent.createChooser(send, "Share post"))
                            })
                            DropdownMenuItem(text = { Text("Refresh comments") }, onClick = {
                                commentMenuExpanded = false
                                db.collection("posts").document(post.id).collection("comments").orderBy("createdAt", Query.Direction.DESCENDING).limit(50).get()
                                    .addOnSuccessListener { snap -> comments = snap.documents.map { doc -> NativeComment(doc.id, doc.getString("uid") ?: "", doc.getString("displayName") ?: "Member", doc.getString("text") ?: "", doc.getLong("likes") ?: 0L, (doc.get("likedBy") as? List<*>)?.filterIsInstance<String>() ?: emptyList(), doc.getLong("replyCount") ?: 0L) } }
                                    .addOnFailureListener { commentStatus = it.localizedMessage ?: "Couldn’t refresh comments." }
                            })
                            DropdownMenuItem(text = { Text("Report post") }, onClick = {
                                commentMenuExpanded = false
                                db.collection("reports").add(mapOf("reporterUid" to uid, "targetType" to "post", "targetId" to post.id, "createdAt" to FieldValue.serverTimestamp()))
                                    .addOnSuccessListener { commentStatus = "Report submitted." }
                                    .addOnFailureListener { commentStatus = it.localizedMessage ?: "Couldn’t submit report." }
                            })
                        }
                    }
                }

                // Full post card: the post body scrolls internally instead of being shortened.
                Column(
                    Modifier.fillMaxWidth().weight(0.85f).verticalScroll(rememberScrollState())
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                        .background(postBlue, RoundedCornerShape(24.dp))
                        .padding(12.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(48.dp).background(electricBlue, CircleShape), contentAlignment = Alignment.Center) {
                            Text("C", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.ExtraBold)
                        }
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(post.name, color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                                if (post.verified) {
                                    Spacer(Modifier.width(5.dp))
                                    ConnectVerifiedBadge(Modifier.size(18.dp))
                                }
                            }
                            Text("Connect Social post", color = Color(0xFFBBD7FF), fontSize = 12.sp)
                        }
                        Spacer(Modifier.weight(1f))
                        Text("•••", color = Color.White, fontSize = 20.sp)
                    }
                    Spacer(Modifier.height(12.dp))
                    // Full caption and hashtags appear above the photo, as approved.
                    if (post.text.isNotBlank()) {
                        Text(
                            post.text,
                            modifier = Modifier.fillMaxWidth(),
                            color = Color.White,
                            fontSize = 16.sp,
                            lineHeight = 24.sp
                        )
                        Spacer(Modifier.height(14.dp))
                    }
                    if (post.imageData.isNotBlank()) {
                        val postBitmap = remember(post.id, post.imageData) {
                            try { val bytes = Base64.decode(post.imageData, Base64.DEFAULT); BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap() } catch (_: Exception) { null }
                        }
                        if (postBitmap != null) {
                            Image(
                                bitmap = postBitmap,
                                contentDescription = "Original post photo",
                                modifier = Modifier.fillMaxWidth()
                                    .heightIn(max = 280.dp)
                                    .clip(RoundedCornerShape(16.dp)),
                                contentScale = ContentScale.Crop
                            )
                        }
                    }
                    Spacer(Modifier.height(14.dp))
                    Divider(color = Color.White.copy(alpha = 0.22f))
                    Row(
                        Modifier.fillMaxWidth().padding(top = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("👍 ❤️ 😍   ${post.likes}", color = Color.White, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.weight(1f))
                        TextButton(onClick = {
                            val send = Intent(Intent.ACTION_SEND).apply { type = "text/plain"; putExtra(Intent.EXTRA_TEXT, "${post.name}: ${post.text}") }
                            context.startActivity(Intent.createChooser(send, "Share post"))
                        }) { Text("Share post  ↗", color = Color(0xFFBBD7FF), fontWeight = FontWeight.SemiBold) }
                    }
                }

                // Sorting controls
                Row(
                    Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 10.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    listOf("Newest First", "Oldest First", "Most Liked").forEach { option ->
                        val selected = commentSort == option
                        Surface(
                            modifier = Modifier.clickable {
                                commentSort = option
                                val direction = if (option == "Oldest First") Query.Direction.ASCENDING else Query.Direction.DESCENDING
                                val query = db.collection("posts").document(post.id).collection("comments")
                                val ordered = if (option == "Most Liked") query.orderBy("likes", Query.Direction.DESCENDING) else query.orderBy("createdAt", direction)
                                ordered.limit(50).get().addOnSuccessListener { snap ->
                                    comments = snap.documents.map { doc -> NativeComment(doc.id, doc.getString("uid") ?: "", doc.getString("displayName") ?: "Member", doc.getString("text") ?: "", doc.getLong("likes") ?: 0L, (doc.get("likedBy") as? List<*>)?.filterIsInstance<String>() ?: emptyList(), doc.getLong("replyCount") ?: 0L) }
                                }.addOnFailureListener { status = it.localizedMessage ?: "Couldn't sort comments." }
                            },
                            color = if (selected) electricBlue else Color(0xFF0A2C70),
                            shape = RoundedCornerShape(24.dp),
                            border = androidx.compose.foundation.BorderStroke(1.dp, if (selected) Color(0xFF69C0FF) else Color(0xFF3978D8))
                        ) {
                            Text(
                                option,
                                modifier = Modifier.padding(horizontal = 15.dp, vertical = 11.dp),
                                color = Color.White,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold
                            )
                        }
                    }
                }

                if (comments.isEmpty()) {
                    Box(Modifier.weight(1f).fillMaxWidth().padding(20.dp), contentAlignment = Alignment.Center) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("●  ●  ●", color = Color(0xFF55B9FF), fontSize = 30.sp, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(12.dp))
                            Text("Be the first to comment", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                            Text("Start a conversation on this post", color = Color(0xFFBBD7FF), fontSize = 14.sp)
                        }
                    }
                } else {
                    LazyColumn(
                        Modifier.weight(1f).fillMaxWidth().padding(horizontal = 14.dp),
                        contentPadding = PaddingValues(vertical = 12.dp),
                        verticalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        items(comments.size) { index ->
                            val comment = comments[index]
                            val name = comment.name
                            val body = comment.text
                            val commentRef = db.collection("posts").document(post.id).collection("comments").document(comment.id)
                            val liked = uid in comment.likedBy
                            var visibleReplies by remember(comment.id) { mutableStateOf<List<Pair<String, String>>>(emptyList()) }
                            LaunchedEffect(comment.id) {
                                commentRef.collection("replies").orderBy("createdAt", Query.Direction.ASCENDING).limit(20).get()
                                    .addOnSuccessListener { snap -> visibleReplies = snap.documents.map { (it.getString("displayName") ?: "Member") to (it.getString("text") ?: "") } }
                            }
                            Row(verticalAlignment = Alignment.Top) {
                                Box(Modifier.size(38.dp).background(electricBlue, CircleShape), contentAlignment = Alignment.Center) {
                                    Text(name.take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold)
                                }
                                Spacer(Modifier.width(10.dp))
                                Column(
                                    Modifier.weight(1f).background(Color(0xFF0A2C70), RoundedCornerShape(17.dp))
                                        .padding(12.dp)
                                ) {
                                    Text(name, color = Color.White, fontWeight = FontWeight.Bold)
                                    Spacer(Modifier.height(3.dp))
                                    Text(body, color = Color(0xFFEAF3FF), lineHeight = 21.sp)
                                    Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                                        Text(if (liked) "Liked" else "Like", modifier = Modifier.clickable {
                                            val next = if (liked) FieldValue.arrayRemove(uid) else FieldValue.arrayUnion(uid)
                                            val delta = if (liked) -1L else 1L
                                            commentRef.update(mapOf("likedBy" to next, "likes" to FieldValue.increment(delta)))
                                                .addOnSuccessListener { comments = comments.map { c -> if (c.id == comment.id) c.copy(likes = (c.likes + delta).coerceAtLeast(0), likedBy = if (liked) c.likedBy - uid else c.likedBy + uid) else c } }
                                                .addOnFailureListener { commentStatus = it.localizedMessage ?: "Couldn’t update like." }
                                        }, color = if (liked) Color(0xFF69B7FF) else Color(0xFF8CC8FF), fontSize = 12.sp)
                                        Text("Reply", modifier = Modifier.clickable { replyTarget = comment; replyText = "" }, color = Color(0xFF8CC8FF), fontSize = 12.sp)
                                        Text("${comment.likes} likes · ${comment.replyCount} replies", color = Color(0xFFBBD7FF), fontSize = 11.sp)
                                    }
                                    visibleReplies.forEach { (replyName, replyBody) ->
                                        Surface(modifier = Modifier.fillMaxWidth().padding(top = 7.dp), color = Color(0xFF17447E), shape = RoundedCornerShape(12.dp)) {
                                            Column(Modifier.padding(9.dp)) {
                                                Text(replyName, color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                                Text(replyBody, color = Color(0xFFE0EDFF), fontSize = 13.sp)
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                if (replyTarget != null) {
                    Surface(modifier = Modifier.fillMaxWidth(), color = Color(0xFF123C78)) {
                        Column(Modifier.padding(horizontal = 12.dp, vertical = 6.dp)) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text("Replying to ${replyTarget?.name}", color = Color.White, modifier = Modifier.weight(1f), fontSize = 12.sp)
                                TextButton(onClick = { replyTarget = null; replyText = "" }) { Text("Cancel", color = Color(0xFFBBD7FF)) }
                            }
                            OutlinedTextField(value = replyText, onValueChange = { replyText = it }, modifier = Modifier.fillMaxWidth(), placeholder = { Text("Write a reply…") }, maxLines = 2)
                            Button(onClick = {
                                val target = replyTarget
                                if (target != null && replyText.isNotBlank()) {
                                    val body = replyText.trim()
                                    db.collection("posts").document(post.id).collection("comments").document(target.id).collection("replies").add(mapOf("uid" to uid, "displayName" to displayName, "text" to body, "createdAt" to FieldValue.serverTimestamp()))
                                        .addOnSuccessListener {
                                            db.collection("posts").document(post.id).collection("comments").document(target.id).update("replyCount", FieldValue.increment(1))
                                            comments = comments.map { c -> if (c.id == target.id) c.copy(replyCount = c.replyCount + 1) else c }
                                            replyTarget = null; replyText = ""; commentStatus = "Reply posted."
                                        }.addOnFailureListener { commentStatus = it.localizedMessage ?: "Reply failed." }
                                }
                            }, enabled = replyText.isNotBlank(), colors = ButtonDefaults.buttonColors(containerColor = electricBlue)) { Text("Send reply") }
                        }
                    }
                }
                if (commentStatus.isNotBlank()) Text(commentStatus, color = Color.White, modifier = Modifier.padding(horizontal = 14.dp, vertical = 3.dp), fontSize = 12.sp)
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    color = Color(0xFF031B58),
                    shadowElevation = 12.dp
                ) {
                    Row(
                        Modifier.fillMaxWidth().navigationBarsPadding().padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = commentText,
                            onValueChange = { commentText = it },
                            modifier = Modifier.weight(1f),
                            placeholder = { Text("Write a comment…", color = Color(0xFFBBD7FF)) },
                            maxLines = 3,
                            shape = RoundedCornerShape(26.dp),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedTextColor = Color.White,
                                unfocusedTextColor = Color.White,
                                focusedContainerColor = Color(0xFF0A347D),
                                unfocusedContainerColor = Color(0xFF0A347D),
                                focusedBorderColor = electricBlue,
                                unfocusedBorderColor = Color(0xFF3978D8),
                                cursorColor = Color.White
                            )
                        )
                        Spacer(Modifier.width(9.dp))
                        IconButton(
                            onClick = {
                                if (commentText.isNotBlank()) {
                                    val body = commentText.trim()
                                    db.collection("posts").document(post.id).collection("comments").add(
                                        mapOf("uid" to uid, "displayName" to displayName, "text" to body, "createdAt" to FieldValue.serverTimestamp(), "likes" to 0)
                                    ).addOnSuccessListener {
                                        comments = listOf(NativeComment(it.id, uid, displayName, body)) + comments
                                        commentText = ""
                                    }.addOnFailureListener { status = it.localizedMessage ?: "Comment failed." }
                                }
                            },
                            enabled = commentText.isNotBlank()
                        ) {
                            Box(Modifier.size(46.dp).background(electricBlue, CircleShape), contentAlignment = Alignment.Center) {
                                Text("➤", color = Color.White, fontSize = 21.sp)
                            }
                        }
                    }
                }
            }
        }
    }
    reactionPost?.let { post ->
        Dialog(onDismissRequest = { reactionPost = null },
            properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
            Column(Modifier.fillMaxSize().background(DeepNavy)) {
                Row(Modifier.fillMaxWidth().background(Panel).padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    TextButton(onClick = { reactionPost = null }) { Text("‹", fontSize = 28.sp, color = NativePrimaryText) }
                    Text("Reactions", color = NativePrimaryText, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                }
                Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    listOf("👍", "❤️", "😆", "😮", "😢", "😡").forEach { emoji ->
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            TextButton(onClick = {
                                selectedReaction = emoji
                                db.collection("posts").document(post.id).collection("reactions").document(uid)
                                    .set(mapOf("uid" to uid, "emoji" to emoji, "createdAt" to FieldValue.serverTimestamp()))
                                    .addOnSuccessListener {
                                        reactionEntries = reactionEntries.filterNot { it.uid == uid } +
                                            NativeReaction(uid, displayName, myPhotoURL, emoji)
                                        db.collection("posts").document(post.id).collection("reactions").get()
                                            .addOnSuccessListener { snap ->
                                                posts = posts.map { item -> if (item.id == post.id) item.copy(likes = snap.size().toLong()) else item }
                                            }
                                    }.addOnFailureListener { status = it.localizedMessage ?: "Couldn't react." }
                            }) { Text(emoji, fontSize = 27.sp) }
                            Text(if (selectedReaction == emoji) "Selected" else emoji, color = MutedText, fontSize = 10.sp)
                        }
                    }
                }
                Divider(color = Color(0xFF294365))
                Text("People who reacted", color = NativePrimaryText, fontWeight = FontWeight.Bold, modifier = Modifier.padding(16.dp))
                if (reactionEntries.isEmpty()) {
                    Box(Modifier.weight(1f).fillMaxWidth(), contentAlignment = Alignment.Center) {
                        Text("No reactions yet.", color = MutedText)
                    }
                } else {
                    LazyColumn(Modifier.weight(1f).fillMaxWidth(), contentPadding = PaddingValues(horizontal = 16.dp)) {
                        items(reactionEntries, key = { it.uid }) { entry ->
                            Row(Modifier.fillMaxWidth().padding(vertical = 10.dp), verticalAlignment = Alignment.CenterVertically) {
                                if (entry.photoURL.isNotBlank()) coil.compose.AsyncImage(
                                    model = entry.photoURL, contentDescription = null,
                                    modifier = Modifier.size(44.dp).background(ConnectBlue, CircleShape), contentScale = ContentScale.Crop
                                ) else Box(Modifier.size(44.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                                    Text(entry.name.take(1).uppercase(), color = Color.White)
                                }
                                Spacer(Modifier.width(12.dp))
                                Text(entry.name, color = NativePrimaryText, modifier = Modifier.weight(1f))
                                Text(entry.emoji, fontSize = 24.sp)
                            }
                            Divider(color = Color(0xFF20324C))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun NativeComingSoon(title: String, description: String) {
    Box(Modifier.fillMaxSize().background(DeepNavy).padding(24.dp), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text(title, color = NativePrimaryText, fontSize = 24.sp, fontWeight = FontWeight.Bold)
            Text(description, color = MutedText, fontSize = 14.sp)
            Text("Coming in the next native build", color = Color(0xFF93C5FD), fontSize = 12.sp)
        }
    }
}


@Composable
private fun NativeProfile(email: String, uid: String) {
    val db = remember { FirebaseFirestore.getInstance() }
    var name by remember { mutableStateOf("") }
    var username by remember { mutableStateOf("") }
    var bio by remember { mutableStateOf("") }
    var country by remember { mutableStateOf("") }
    var profilePhoto by remember { mutableStateOf("") }
    var verified by remember { mutableStateOf(false) }
    var showOnlineStatus by remember { mutableStateOf(true) }
    var showCountryPublicly by remember { mutableStateOf(true) }
    var coverPhoto by remember { mutableStateOf("") }
    var friendsCount by remember { mutableIntStateOf(0) }
    var followersCount by remember { mutableIntStateOf(0) }
    var followingCount by remember { mutableIntStateOf(0) }
    var ownPosts by remember { mutableStateOf<List<NativeProfilePost>>(emptyList()) }
    var saving by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("Loading profile…") }

    DisposableEffect(uid) {
        val listener = db.collection("users").document(uid).addSnapshotListener { snap, error ->
            if (error != null) {
                status = error.localizedMessage ?: "Couldn't load profile."
            } else if (snap != null && snap.exists()) {
                name = snap.getString("displayName") ?: ""
                username = snap.getString("username") ?: ""
                bio = snap.getString("bio") ?: ""
                country = snap.getString("country") ?: ""
                profilePhoto = snap.getString("photoURL") ?: ""
                coverPhoto = snap.getString("coverPhotoURL") ?: ""
                verified = snap.getBoolean("verified") == true || snap.getBoolean("isVerified") == true || uid == CONNECT_ADMIN_UID
                showOnlineStatus = snap.getBoolean("showOnlineStatus") ?: true
                showCountryPublicly = snap.getBoolean("showCountryPublicly") ?: true
                status = ""
            } else {
                status = "Your profile is not available yet."
            }
        }
        val friendsListener = db.collection("users").document(uid).collection("friends").addSnapshotListener { snap, _ -> friendsCount = snap?.size() ?: 0 }
        val followersListener = db.collection("users").document(uid).collection("followers").addSnapshotListener { snap, _ -> followersCount = snap?.size() ?: 0 }
        val followingListener = db.collection("users").document(uid).collection("following").addSnapshotListener { snap, _ -> followingCount = snap?.size() ?: 0 }
        val postsListener = db.collection("posts").whereEqualTo("uid", uid).addSnapshotListener { snap, _ ->
            if (snap != null) ownPosts = snap.documents.sortedByDescending { it.getTimestamp("createdAt")?.toDate()?.time ?: 0L }
                .map { NativeProfilePost(it.id, it.getString("text") ?: "", it.getString("imageData") ?: "") }
        }
        onDispose { listener.remove(); friendsListener.remove(); followersListener.remove(); followingListener.remove(); postsListener.remove() }
    }

    Column(
        Modifier.fillMaxSize().background(DeepNavy).verticalScroll(rememberScrollState()).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Your profile", color = NativePrimaryText, fontSize = 25.sp, fontWeight = FontWeight.Bold)
        Text(email, color = MutedText, fontSize = 13.sp)
        if (coverPhoto.isNotBlank()) coil.compose.AsyncImage(
            model = coverPhoto, contentDescription = "Cover photo",
            modifier = Modifier.fillMaxWidth().height(120.dp), contentScale = ContentScale.Crop
        ) else Box(Modifier.fillMaxWidth().height(90.dp).background(Brush.linearGradient(listOf(Color(0xFF123C78), Color(0xFF0B1D36)))))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) { Text("$friendsCount", color = NativePrimaryText, fontWeight = FontWeight.Bold); Text("Friends", color = MutedText, fontSize = 11.sp) }
            Column(horizontalAlignment = Alignment.CenterHorizontally) { Text("$followersCount", color = NativePrimaryText, fontWeight = FontWeight.Bold); Text("Followers", color = MutedText, fontSize = 11.sp) }
            Column(horizontalAlignment = Alignment.CenterHorizontally) { Text("$followingCount", color = NativePrimaryText, fontWeight = FontWeight.Bold); Text("Following", color = MutedText, fontSize = 11.sp) }
        }
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp)) {
            Column(Modifier.fillMaxWidth().padding(18.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (profilePhoto.isNotBlank()) {
                        coil.compose.AsyncImage(model = profilePhoto, contentDescription = "Profile photo",
                            modifier = Modifier.size(64.dp).background(ConnectBlue, CircleShape), contentScale = ContentScale.Crop)
                    } else {
                        Box(Modifier.size(64.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                            Text(name.take(1).ifBlank { "C" }.uppercase(), color = NativePrimaryText, fontSize = 26.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(name, color = NativePrimaryText, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                            if (verified) {
                                Spacer(Modifier.width(6.dp))
                                Box(Modifier.size(18.dp).background(Color(0xFF1877F2), CircleShape), contentAlignment = Alignment.Center) {
                                    Text("✓", color = Color.White, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                        Text("@$username", color = MutedText, fontSize = 12.sp)
                    }
                }
                OutlinedTextField(value = name, onValueChange = { name = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Display name") }, singleLine = true)
                OutlinedTextField(value = username, onValueChange = { username = it.trim().removePrefix("@") }, modifier = Modifier.fillMaxWidth(), label = { Text("Username") }, singleLine = true, leadingIcon = { Text("@") })
                OutlinedTextField(value = bio, onValueChange = { bio = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Bio") }, minLines = 2, maxLines = 4)
                OutlinedTextField(value = country, onValueChange = { country = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Country") }, singleLine = true)
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Column(Modifier.weight(1f)) {
                        Text("Show online status", color = NativePrimaryText)
                        Text("Let friends see when you're active.", color = MutedText, fontSize = 11.sp)
                    }
                    Switch(checked = showOnlineStatus, onCheckedChange = { showOnlineStatus = it })
                }
                Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
                    Column(Modifier.weight(1f)) {
                        Text("Show country publicly", color = NativePrimaryText)
                        Text("Allow members to see your country.", color = MutedText, fontSize = 11.sp)
                    }
                    Switch(checked = showCountryPublicly, onCheckedChange = { showCountryPublicly = it })
                }
                Button(
                    onClick = {
                        if (name.isNotBlank() && !saving) {
                            saving = true
                            status = ""
                            val updates = mapOf<String, Any>(
                                "displayName" to name.trim(),
                                "username" to username.trim(),
                                "usernameLower" to username.trim().lowercase(),
                                "bio" to bio.trim(),
                                "country" to country.trim(),
                                "showOnlineStatus" to showOnlineStatus,
                                "showCountryPublicly" to showCountryPublicly
                            )
                            db.collection("users").document(uid).set(updates, com.google.firebase.firestore.SetOptions.merge())
                                .addOnCompleteListener { task ->
                                    saving = false
                                    status = if (task.isSuccessful) "Profile saved." else (task.exception?.localizedMessage ?: "Couldn't save profile.")
                                }
                        } else if (name.isBlank()) {
                            status = "Display name cannot be empty."
                        }
                    },
                    enabled = !saving,
                    modifier = Modifier.fillMaxWidth(),
                    colors = ButtonDefaults.buttonColors(containerColor = ConnectBlue)
                ) {
                    if (saving) CircularProgressIndicator(modifier = Modifier.size(18.dp), color = NativePrimaryText)
                    else Text("Save profile")
                }
                if (status.isNotBlank()) Text(status, color = if (status == "Profile saved.") Color(0xFF86EFAC) else MutedText, fontSize = 13.sp)
            }
        }
        Text("Your posts", color = NativePrimaryText, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        ownPosts.forEach { item ->
            Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(16.dp)) {
                Column(Modifier.fillMaxWidth().padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(name.ifBlank { "You" }, color = NativePrimaryText, fontWeight = FontWeight.Bold)
                    if (item.text.isNotBlank()) Text(item.text, color = NativePrimaryText)
                    if (item.imageData.isNotBlank()) {
                        val bitmap = remember(item.id) {
                            try { val bytes = Base64.decode(item.imageData, Base64.DEFAULT); BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap() }
                            catch (_: Exception) { null }
                        }
                        if (bitmap != null) Image(bitmap, contentDescription = "Your post photo", modifier = Modifier.fillMaxWidth().heightIn(max = 280.dp), contentScale = ContentScale.Crop)
                    }
                }
            }
        }
    }
}

private data class NativeProfilePost(val id: String, val text: String, val imageData: String)

@Composable
private fun NativePublicProfile(profileUid: String, viewerUid: String, onBack: () -> Unit) {
    val db = remember { FirebaseFirestore.getInstance() }
    var name by remember { mutableStateOf("Connect Social member") }
    var username by remember { mutableStateOf("") }
    var bio by remember { mutableStateOf("") }
    var country by remember { mutableStateOf("") }
    var photo by remember { mutableStateOf("") }
    var cover by remember { mutableStateOf("") }
    var verified by remember { mutableStateOf(false) }
    var friendsCount by remember { mutableIntStateOf(0) }
    var followersCount by remember { mutableIntStateOf(0) }
    var followingCount by remember { mutableIntStateOf(0) }
    var profilePosts by remember { mutableStateOf<List<NativeProfilePost>>(emptyList()) }
    var isFriend by remember { mutableStateOf(false) }
    var isFollowing by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("Loading profile…") }
    DisposableEffect(profileUid, viewerUid) {
        val userListener = db.collection("users").document(profileUid).addSnapshotListener { snap, error ->
            if (error != null) status = error.localizedMessage ?: "Couldn't load profile."
            else if (snap != null && snap.exists()) {
                name = snap.getString("displayName") ?: snap.getString("username") ?: name
                username = snap.getString("username") ?: ""
                bio = snap.getString("bio") ?: ""
                country = if (snap.getBoolean("showCountryPublicly") == false) "" else snap.getString("country") ?: ""
                photo = snap.getString("photoURL") ?: ""
                cover = snap.getString("coverPhotoURL") ?: ""
                verified = snap.getBoolean("verified") == true || snap.getBoolean("isVerified") == true || profileUid == CONNECT_ADMIN_UID
                status = ""
            }
        }
        val friendListener = db.collection("users").document(viewerUid).collection("friends").document(profileUid)
            .addSnapshotListener { snap, _ -> isFriend = snap?.exists() == true }
        val followListener = db.collection("users").document(viewerUid).collection("following").document(profileUid)
            .addSnapshotListener { snap, _ -> isFollowing = snap?.exists() == true }
        db.collection("users").document(profileUid).collection("friends").get().addOnSuccessListener { friendsCount = it.size() }
        db.collection("users").document(profileUid).collection("followers").get().addOnSuccessListener { followersCount = it.size() }
        db.collection("users").document(profileUid).collection("following").get().addOnSuccessListener { followingCount = it.size() }
        val postsListener = db.collection("posts").whereEqualTo("uid", profileUid)
            .addSnapshotListener { snap, _ ->
                if (snap != null) profilePosts = snap.documents.sortedByDescending {
                    it.getTimestamp("createdAt")?.toDate()?.time ?: 0L
                }.map { NativeProfilePost(it.id, it.getString("text") ?: "", it.getString("imageData") ?: "") }
            }
        onDispose { userListener.remove(); friendListener.remove(); followListener.remove(); postsListener.remove() }
    }
    Column(Modifier.fillMaxSize().background(DeepNavy)) {
        Row(Modifier.fillMaxWidth().background(Panel).padding(8.dp), verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = onBack) { Text("‹ Back", color = NativePrimaryText, fontSize = 18.sp) }
            Text("Profile", color = NativePrimaryText, fontSize = 20.sp, fontWeight = FontWeight.Bold)
        }
        LazyColumn(contentPadding = PaddingValues(bottom = 24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            item {
                Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp)) {
                    if (cover.isNotBlank()) coil.compose.AsyncImage(
                        model = cover, contentDescription = "Cover photo",
                        modifier = Modifier.fillMaxWidth().height(150.dp), contentScale = ContentScale.Crop
                    ) else Box(Modifier.fillMaxWidth().height(130.dp).background(Brush.linearGradient(listOf(Color(0xFF123C78), Color(0xFF0B1D36)))))
                    Row(Modifier.padding(top = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (photo.isNotBlank()) coil.compose.AsyncImage(
                            model = photo, contentDescription = "Profile photo",
                            modifier = Modifier.size(82.dp).background(ConnectBlue, CircleShape), contentScale = ContentScale.Crop
                        ) else Box(Modifier.size(82.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                            Text(name.take(1).uppercase(), color = Color.White, fontSize = 30.sp)
                        }
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(name, color = NativePrimaryText, fontSize = 21.sp, fontWeight = FontWeight.Bold)
                                if (verified) { Spacer(Modifier.width(5.dp)); ConnectVerifiedBadge(Modifier.size(20.dp)) }
                            }
                            Text("@$username", color = MutedText)
                        }
                    }
                    if (bio.isNotBlank()) Text(bio, color = NativePrimaryText, modifier = Modifier.padding(top = 12.dp))
                    if (country.isNotBlank()) Text("📍 $country", color = MutedText, modifier = Modifier.padding(top = 4.dp))
                    Row(Modifier.fillMaxWidth().padding(vertical = 14.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) { Text("$friendsCount", color = NativePrimaryText, fontWeight = FontWeight.Bold); Text("Friends", color = MutedText, fontSize = 11.sp) }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) { Text("$followersCount", color = NativePrimaryText, fontWeight = FontWeight.Bold); Text("Followers", color = MutedText, fontSize = 11.sp) }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) { Text("$followingCount", color = NativePrimaryText, fontWeight = FontWeight.Bold); Text("Following", color = MutedText, fontSize = 11.sp) }
                    }
                    if (profileUid != viewerUid) {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            if (!isFriend) Button(onClick = {
                                db.collection("friendRequests").add(mapOf(
                                    "from" to viewerUid, "to" to profileUid,
                                    "fromName" to (FirebaseAuth.getInstance().currentUser?.displayName ?: ""),
                                    "createdAt" to FieldValue.serverTimestamp(), "status" to "pending"
                                ))
                            }, colors = ButtonDefaults.buttonColors(containerColor = ConnectBlue), modifier = Modifier.weight(1f)) { Text("Add Friend") }
                            else Button(onClick = {}, enabled = false, modifier = Modifier.weight(1f)) { Text("Friends") }
                            OutlinedButton(onClick = {
                                val following = db.collection("users").document(viewerUid).collection("following").document(profileUid)
                                val followers = db.collection("users").document(profileUid).collection("followers").document(viewerUid)
                                val batch = db.batch()
                                if (isFollowing) { batch.delete(following); batch.delete(followers) }
                                else {
                                    batch.set(following, mapOf("uid" to profileUid, "createdAt" to FieldValue.serverTimestamp()))
                                    batch.set(followers, mapOf("uid" to viewerUid, "createdAt" to FieldValue.serverTimestamp()))
                                }
                                batch.commit()
                            }, modifier = Modifier.weight(1f)) { Text(if (isFollowing) "Following" else "Follow") }
                        }
                    }
                    Text("Posts", color = NativePrimaryText, fontSize = 19.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 16.dp))
                    if (status.isNotBlank()) Text(status, color = MutedText)
                }
            }
            items(profilePosts, key = { it.id }) { item ->
                Card(Modifier.fillMaxWidth().padding(horizontal = 14.dp), colors = CardDefaults.cardColors(containerColor = Panel)) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(name, color = NativePrimaryText, fontWeight = FontWeight.Bold)
                        if (item.text.isNotBlank()) Text(item.text, color = NativePrimaryText)
                        if (item.imageData.isNotBlank()) {
                            val bitmap = remember(item.id) {
                                try { val bytes = Base64.decode(item.imageData, Base64.DEFAULT); BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap() }
                                catch (_: Exception) { null }
                            }
                            if (bitmap != null) Image(bitmap, contentDescription = "Post image", modifier = Modifier.fillMaxWidth().heightIn(max = 300.dp), contentScale = ContentScale.Crop)
                        }
                    }
                }
            }
        }
    }
}

private data class NativePerson(val uid: String, val name: String, val username: String)

@Composable
private fun NativeFindPeople(uid: String, onOpenProfile: (String) -> Unit, modifier: Modifier = Modifier) {
    val db = remember { FirebaseFirestore.getInstance() }
    var search by remember { mutableStateOf("") }
    var results by remember { mutableStateOf<List<NativePerson>>(emptyList()) }
    var sent by remember { mutableStateOf<Set<String>>(emptySet()) }
    var friends by remember { mutableStateOf<Set<String>>(emptySet()) }
    var following by remember { mutableStateOf<Set<String>>(emptySet()) }
    var status by remember { mutableStateOf("Search by username to find people.") }
    var busy by remember { mutableStateOf(false) }

    DisposableEffect(uid) {
        val friendListener = db.collection("users").document(uid).collection("friends")
            .addSnapshotListener { snap, _ -> if (snap != null) friends = snap.documents.map { it.id }.toSet() }
        val followingListener = db.collection("users").document(uid).collection("following")
            .addSnapshotListener { snap, _ -> if (snap != null) following = snap.documents.map { it.id }.toSet() }
        val requestListener = db.collection("friendRequests").whereEqualTo("from", uid)
            .whereEqualTo("status", "pending").addSnapshotListener { snap, _ ->
                if (snap != null) sent = snap.documents.mapNotNull { it.getString("to") }.toSet()
            }
        onDispose { friendListener.remove(); followingListener.remove(); requestListener.remove() }
    }

    LaunchedEffect(search) {
        val q = search.trim().lowercase()
        if (q.length < 2) {
            results = emptyList()
            status = "Search by username to find people."
        } else {
            status = "Searching…"
            db.collection("users").orderBy("usernameLower").startAt(q).endAt(q + "\uf8ff").limit(20).get()
                .addOnSuccessListener { snap ->
                    results = snap.documents.filter { it.id != uid }.map { doc ->
                        NativePerson(doc.id, doc.getString("displayName") ?: doc.getString("username") ?: "Member",
                            doc.getString("username") ?: "")
                    }
                    status = if (results.isEmpty()) "No matching people found." else ""
                }
                .addOnFailureListener { status = it.localizedMessage ?: "Search failed." }
        }
    }

    Column(Modifier.fillMaxSize().background(DeepNavy).then(modifier).padding(top = 22.dp, start = 16.dp, end = 16.dp, bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Find people", color = NativePrimaryText, fontSize = 24.sp, fontWeight = FontWeight.Bold)
        OutlinedTextField(value = search, onValueChange = { search = it }, modifier = Modifier.fillMaxWidth(),
            singleLine = true, label = { Text("Search username") }, placeholder = { Text("Type at least 2 letters") })
        if (status.isNotBlank()) Text(status, color = MutedText, fontSize = 13.sp)
        LazyColumn(verticalArrangement = Arrangement.spacedBy(9.dp)) {
            items(results, key = { it.uid }) { person ->
                Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(20.dp), elevation = CardDefaults.cardElevation(defaultElevation = 2.dp)) {
                    Row(Modifier.fillMaxWidth().clickable { onOpenProfile(person.uid) }.padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(42.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                            Text(person.name.take(1).uppercase(), color = NativePrimaryText, fontWeight = FontWeight.Bold)
                        }
                        Spacer(Modifier.width(10.dp))
                        Column(Modifier.weight(1f)) {
                            Text(person.name, color = NativePrimaryText, fontWeight = FontWeight.Bold)
                            Text("@${person.username}", color = MutedText, fontSize = 12.sp)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            when {
                                friends.contains(person.uid) -> Text("Friends", color = Color(0xFF86EFAC), fontSize = 12.sp)
                                sent.contains(person.uid) -> Text("Request sent", color = MutedText, fontSize = 11.sp)
                                else -> {
                                    Button(
                                        onClick = {
                                            if (!busy) {
                                                busy = true
                                                db.collection("friendRequests").add(mapOf(
                                                    "from" to uid, "to" to person.uid,
                                                    "fromName" to FirebaseAuth.getInstance().currentUser?.displayName.orEmpty(),
                                                    "createdAt" to FieldValue.serverTimestamp(), "status" to "pending"
                                                )).addOnCompleteListener { task ->
                                                    busy = false
                                                    if (task.isSuccessful) sent = sent + person.uid
                                                    else status = task.exception?.localizedMessage ?: "Couldn't send request."
                                                }
                                            }
                                        },
                                        enabled = !busy,
                                        colors = ButtonDefaults.buttonColors(containerColor = ConnectBlue),
                                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 6.dp)
                                    ) { Text("Add", fontSize = 12.sp) }
                                }
                            }
                            Spacer(Modifier.height(4.dp))
                            TextButton(onClick = {
                                val followingRef = db.collection("users").document(uid).collection("following").document(person.uid)
                                val followerRef = db.collection("users").document(person.uid).collection("followers").document(uid)
                                val wasFollowing = following.contains(person.uid)
                                val batch = db.batch()
                                if (wasFollowing) {
                                    batch.delete(followingRef)
                                    batch.delete(followerRef)
                                } else {
                                    batch.set(followingRef, mapOf("uid" to person.uid, "createdAt" to FieldValue.serverTimestamp()))
                                    batch.set(followerRef, mapOf("uid" to uid, "createdAt" to FieldValue.serverTimestamp()))
                                }
                                batch.commit().addOnSuccessListener {
                                    following = if (wasFollowing) following - person.uid else following + person.uid
                                }.addOnFailureListener { status = it.localizedMessage ?: "Follow update failed." }
                            }) {
                                Text(if (following.contains(person.uid)) "Following" else "Follow", color = Color(0xFF93C5FD), fontSize = 11.sp)
                            }
                    }
                }
            }
        }
    }
}
}

@Composable
private fun NativeFriends(uid: String) {
    val db = remember { FirebaseFirestore.getInstance() }
    var friends by remember { mutableStateOf<List<NativePerson>>(emptyList()) }
    var requests by remember { mutableStateOf<List<Pair<String, String>>>(emptyList()) }
    var status by remember { mutableStateOf("Loading friends…") }

    DisposableEffect(uid) {
        val friendListener = db.collection("users").document(uid).collection("friends")
            .addSnapshotListener { snap, error ->
                if (error != null) status = error.localizedMessage ?: "Couldn't load friends."
                else if (snap != null) {
                    val ids = snap.documents.map { it.id }
                    ids.forEach { friendId ->
                        db.collection("users").document(friendId).get().addOnSuccessListener { user ->
                            if (user.exists()) {
                                val person = NativePerson(friendId, user.getString("displayName") ?: "Member",
                                    user.getString("username") ?: "")
                                friends = (friends.filterNot { it.uid == friendId } + person)
                            }
                        }
                    }
                    if (ids.isEmpty()) friends = emptyList()
                    status = ""
                }
            }
        val requestListener = db.collection("friendRequests").whereEqualTo("to", uid)
            .whereEqualTo("status", "pending").addSnapshotListener { snap, error ->
                if (error != null) status = error.localizedMessage ?: "Couldn't load requests."
                else if (snap != null) {
                    requests = snap.documents.map { it.id to (it.getString("from") ?: "") }
                }
            }
        onDispose { friendListener.remove(); requestListener.remove() }
    }

    Column(Modifier.fillMaxSize().background(DeepNavy).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Friend requests", color = NativePrimaryText, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        if (requests.isEmpty()) Text("No pending friend requests.", color = MutedText, fontSize = 13.sp)
        requests.forEach { (requestId, fromUid) ->
            var senderName by remember(requestId) { mutableStateOf("Connect Social member") }
            LaunchedEffect(requestId) {
                db.collection("users").document(fromUid).get().addOnSuccessListener {
                    senderName = it.getString("displayName") ?: senderName
                }
            }
            Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(14.dp)) {
                Column(Modifier.fillMaxWidth().padding(13.dp)) {
                    Text(senderName, color = NativePrimaryText, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            val ref = db.collection("friendRequests").document(requestId)
                            val batch = db.batch()
                            batch.set(db.collection("users").document(uid).collection("friends").document(fromUid),
                                mapOf("uid" to fromUid, "createdAt" to FieldValue.serverTimestamp()))
                            batch.set(db.collection("users").document(fromUid).collection("friends").document(uid),
                                mapOf("uid" to uid, "createdAt" to FieldValue.serverTimestamp()))
                            batch.update(ref, "status", "accepted")
                            batch.commit().addOnFailureListener { status = it.localizedMessage ?: "Couldn't accept request." }
                        }, colors = ButtonDefaults.buttonColors(containerColor = ConnectBlue)) { Text("Accept") }
                        OutlinedButton(onClick = {
                            db.collection("friendRequests").document(requestId).update("status", "declined")
                        }) { Text("Decline") }
                    }
                }
            }
        }
        Divider(color = Color(0xFF294365))
        Text("Your friends", color = NativePrimaryText, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        if (status.isNotBlank()) Text(status, color = MutedText, fontSize = 13.sp)
        if (friends.isEmpty()) Text("No friends yet. Find people and send a request.", color = MutedText, fontSize = 13.sp)
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(friends, key = { it.uid }) { person ->
                Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(14.dp)) {
                    Row(Modifier.fillMaxWidth().padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(40.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                            Text(person.name.take(1).uppercase(), color = NativePrimaryText, fontWeight = FontWeight.Bold)
                        }
                        Spacer(Modifier.width(10.dp))
                        Column {
                            Text(person.name, color = NativePrimaryText, fontWeight = FontWeight.Bold)
                            Text("@${person.username}", color = MutedText, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}


private data class NativeConversationPerson(val uid: String, val name: String, val username: String, val photoURL: String = "")
private data class NativeChatMessage(
    val id: String,
    val uid: String,
    val text: String,
    val photoData: String,
    val readBy: String,
    val voiceId: String,
    val voiceDuration: Int,
    val hiddenFor: List<String> = emptyList()
)

private fun nativeChatId(a: String, b: String): String = listOf(a, b).sorted().joinToString("_")

@Composable
@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
private fun NativeMessages(uid: String, modifier: Modifier = Modifier) {
    val db = remember { FirebaseFirestore.getInstance() }
    var people by remember { mutableStateOf<List<NativeConversationPerson>>(emptyList()) }
    var selected by remember { mutableStateOf<NativeConversationPerson?>(null) }
    var menuPerson by remember { mutableStateOf<NativeConversationPerson?>(null) }
    var settings by remember { mutableStateOf<Map<String, Map<String, Boolean>>>(emptyMap()) }
    var showArchived by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("Loading conversations…") }

    DisposableEffect(uid) {
        val listener = db.collection("users").document(uid).collection("friends")
            .addSnapshotListener { snap, error ->
                if (error != null) {
                    status = error.localizedMessage ?: "Couldn't load friends."
                } else if (snap != null) {
                    val ids = snap.documents.map { it.id }
                    if (ids.isEmpty()) {
                        people = emptyList()
                        status = "Add friends to start a conversation."
                    } else {
                        val loaded = mutableListOf<NativeConversationPerson>()
                        var remaining = ids.size
                        ids.forEach { friendId ->
                            db.collection("users").document(friendId).get()
                                .addOnSuccessListener { user ->
                                    if (user.exists()) {
                                        loaded.add(NativeConversationPerson(
                                            friendId,
                                            user.getString("displayName") ?: "Connect Social member",
                                            user.getString("username") ?: "",
                                            user.getString("photoURL") ?: ""
                                        ))
                                        val chatKey = nativeChatId(uid, friendId)
                                        db.collection("users").document(uid).collection("chatSettings").document(chatKey).get()
                                            .addOnSuccessListener { setting ->
                                                settings = settings + (friendId to mapOf(
                                                    "pinned" to (setting.getBoolean("pinned") ?: false),
                                                    "archived" to (setting.getBoolean("archived") ?: false),
                                                    "deleted" to (setting.getBoolean("deleted") ?: false),
                                                    "blocked" to (setting.getBoolean("blocked") ?: false)
                                                ))
                                            }
                                    }
                                    remaining--
                                    if (remaining == 0) {
                                        people = loaded.sortedWith(compareByDescending<NativeConversationPerson> { settings[it.uid]?.get("pinned") == true }.thenBy { it.name.lowercase() })
                                        status = if (people.isEmpty()) "No conversations yet." else ""
                                    }
                                }
                                .addOnFailureListener {
                                    remaining--
                                    if (remaining == 0) {
                                        people = loaded.sortedBy { p -> p.name.lowercase() }
                                        status = if (people.isEmpty()) "Couldn't load your friends." else ""
                                    }
                                }
                        }
                    }
                }
            }
        onDispose { listener.remove() }
    }

    val person = selected
    if (person == null) {
        Column(Modifier.fillMaxSize().background(DeepNavy).then(modifier).padding(16.dp)) {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                Text("Messages", color = NativePrimaryText, fontSize = 25.sp, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                TextButton(onClick = { showArchived = !showArchived }) {
                    Text(if (showArchived) "Inbox" else "Archived", color = Color(0xFF93C5FD))
                }
            }
            Spacer(Modifier.height(12.dp))
            if (status.isNotBlank()) Text(status, color = MutedText, fontSize = 13.sp)
            LazyColumn(verticalArrangement = Arrangement.spacedBy(9.dp)) {
                items(people.filter { (settings[it.uid]?.get("archived") == true) == showArchived && settings[it.uid]?.get("deleted") != true && settings[it.uid]?.get("blocked") != true }
                    .sortedWith(compareByDescending<NativeConversationPerson> { settings[it.uid]?.get("pinned") == true }.thenBy { it.name.lowercase() }), key = { it.uid }) { friend ->
                    Card(
                        modifier = Modifier.fillMaxWidth().combinedClickable(
                            onClick = { selected = friend },
                            onLongClick = { menuPerson = friend }
                        ),
                        colors = CardDefaults.cardColors(containerColor = Panel),
                        shape = RoundedCornerShape(15.dp)
                    ) {
                        Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                            if (friend.photoURL.isNotBlank()) coil.compose.AsyncImage(
                                model = friend.photoURL, contentDescription = null,
                                modifier = Modifier.size(46.dp).background(ConnectBlue, CircleShape), contentScale = ContentScale.Crop
                            ) else Box(Modifier.size(46.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                                Text(friend.name.take(1).uppercase(), color = NativePrimaryText, fontWeight = FontWeight.Bold)
                            }
                            Spacer(Modifier.width(12.dp))
                            Column {
                                Text(friend.name, color = NativePrimaryText, fontWeight = FontWeight.Bold)
                                Text("@${friend.username}", color = MutedText, fontSize = 12.sp)
                                if (settings[friend.uid]?.get("pinned") == true) Text("📌 Pinned", color = MutedText, fontSize = 10.sp)
                            }
                        }
                    }
                }
            }
        }
        menuPerson?.let { friend ->
            Dialog(onDismissRequest = { menuPerson = null },
                properties = DialogProperties(usePlatformDefaultWidth = false)) {
                Box(Modifier.fillMaxSize(), contentAlignment = Alignment.BottomCenter) {
                    Column(
                        Modifier.fillMaxWidth()
                            .background(Panel, RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp))
                            .navigationBarsPadding()
                            .padding(start = 20.dp, end = 20.dp, top = 18.dp, bottom = 14.dp)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                            if (friend.photoURL.isNotBlank()) coil.compose.AsyncImage(
                                model = friend.photoURL, contentDescription = null,
                                modifier = Modifier.size(48.dp).background(ConnectBlue, CircleShape), contentScale = ContentScale.Crop
                            ) else Box(Modifier.size(48.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                                Text(friend.name.take(1).uppercase(), color = Color.White, fontWeight = FontWeight.Bold, fontSize = 20.sp)
                            }
                            Spacer(Modifier.width(12.dp))
                            Column(Modifier.weight(1f)) {
                                Text(friend.name, color = NativePrimaryText, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                                Text("@${friend.username}", color = MutedText, fontSize = 12.sp)
                            }
                            TextButton(onClick = { menuPerson = null }) { Text("Close", color = MutedText) }
                        }
                        Spacer(Modifier.height(12.dp))
                        Text("Conversation options", color = MutedText, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                        Spacer(Modifier.height(7.dp))
                        @Composable
                        fun MenuAction(symbol: String, label: String, destructive: Boolean = false, action: () -> Unit) {
                            Row(
                                Modifier.fillMaxWidth().background(
                                    if (destructive) Color(0xFFEF4444).copy(alpha = 0.08f) else Color.Transparent,
                                    RoundedCornerShape(14.dp)
                                ).clickable { action() }.padding(horizontal = 12.dp, vertical = 13.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Box(Modifier.size(36.dp).background(
                                    if (destructive) Color(0xFFEF4444).copy(alpha = 0.14f) else ConnectBlue.copy(alpha = 0.14f),
                                    CircleShape
                                ), contentAlignment = Alignment.Center) {
                                    Text(symbol, color = if (destructive) Color(0xFFF87171) else Color(0xFF93C5FD), fontSize = 17.sp)
                                }
                                Spacer(Modifier.width(13.dp))
                                Text(label, color = if (destructive) Color(0xFFF87171) else NativePrimaryText,
                                    fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                            }
                        }
                        MenuAction("✉", "Open chat") { selected = friend; menuPerson = null }
                        MenuAction("⌖", if (settings[friend.uid]?.get("pinned") == true) "Unpin conversation" else "Pin conversation") {
                            val key = nativeChatId(uid, friend.uid)
                            val pin = settings[friend.uid]?.get("pinned") != true
                            db.collection("users").document(uid).collection("chatSettings").document(key)
                                .set(mapOf("pinned" to pin), com.google.firebase.firestore.SetOptions.merge())
                            settings = settings + (friend.uid to (settings[friend.uid].orEmpty() + ("pinned" to pin)))
                            menuPerson = null
                        }
                        MenuAction("▣", if (settings[friend.uid]?.get("archived") == true) "Unarchive conversation" else "Archive conversation") {
                            val key = nativeChatId(uid, friend.uid)
                            val archived = settings[friend.uid]?.get("archived") == true
                            db.collection("users").document(uid).collection("chatSettings").document(key)
                                .set(mapOf("archived" to !archived), com.google.firebase.firestore.SetOptions.merge())
                            settings = settings + (friend.uid to (settings[friend.uid].orEmpty() + ("archived" to !archived)))
                            menuPerson = null
                        }
                        MenuAction("⌫", "Delete conversation", true) {
                            val key = nativeChatId(uid, friend.uid)
                            db.collection("users").document(uid).collection("chatSettings").document(key)
                                .set(mapOf("deleted" to true), com.google.firebase.firestore.SetOptions.merge())
                            settings = settings + (friend.uid to (settings[friend.uid].orEmpty() + ("deleted" to true)))
                            menuPerson = null
                        }
                        MenuAction("⊘", "Block", true) {
                            db.collection("users").document(uid).collection("chatSettings").document(nativeChatId(uid, friend.uid))
                                .set(mapOf("blocked" to true), com.google.firebase.firestore.SetOptions.merge())
                            settings = settings + (friend.uid to (settings[friend.uid].orEmpty() + ("blocked" to true)))
                            db.collection("users").document(uid).collection("blocked").document(friend.uid)
                                .set(mapOf("uid" to friend.uid, "createdAt" to FieldValue.serverTimestamp()))
                            menuPerson = null
                        }
                        MenuAction("⚑", "Report") {
                            db.collection("reports").add(mapOf("reporterUid" to uid, "reportedUid" to friend.uid,
                                "type" to "user", "createdAt" to FieldValue.serverTimestamp(), "status" to "open"))
                            menuPerson = null
                        }
                        Spacer(Modifier.height(4.dp))
                    }
                }
            }
        }
    } else {
        NativeChat(uid = uid, friend = person, onBack = { selected = null }, modifier = modifier)
    }
}

@Composable
@OptIn(androidx.compose.foundation.ExperimentalFoundationApi::class)
private fun NativeChat(uid: String, friend: NativeConversationPerson, onBack: () -> Unit, modifier: Modifier = Modifier) {
    val db = remember { FirebaseFirestore.getInstance() }
    val context = LocalContext.current
    val chatId = remember(uid, friend.uid) { nativeChatId(uid, friend.uid) }
    var messages by remember { mutableStateOf<List<NativeChatMessage>>(emptyList()) }
    var draft by remember { mutableStateOf("") }
    var displayName by remember { mutableStateOf("Connect Social member") }
    var sending by remember { mutableStateOf(false) }
    var status by remember { mutableStateOf("") }
    var pendingPhoto by remember { mutableStateOf("") }
    var recording by remember { mutableStateOf(false) }
    var uploadingVoice by remember { mutableStateOf(false) }
    var voiceFile by remember { mutableStateOf<File?>(null) }
    var voiceDuration by remember { mutableIntStateOf(0) }
    var voiceStartedAt by remember { mutableLongStateOf(0L) }
    var voiceRecorder by remember { mutableStateOf<MediaRecorder?>(null) }
    var previewPlayer by remember { mutableStateOf<MediaPlayer?>(null) }
    var previewPlaying by remember { mutableStateOf(false) }
    var selectedMessage by remember { mutableStateOf<NativeChatMessage?>(null) }
    var selectionMode by remember { mutableStateOf(false) }
    var selectedMessageIds by remember { mutableStateOf<Set<String>>(emptySet()) }
    val listState = androidx.compose.foundation.lazy.rememberLazyListState()

    val startVoiceRecording: () -> Unit = {
        try {
            val file = File(context.cacheDir, "connect-voice-${System.currentTimeMillis()}.m4a")
            val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) MediaRecorder(context) else MediaRecorder()
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC)
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            recorder.setAudioEncodingBitRate(64000)
            recorder.setAudioSamplingRate(44100)
            recorder.setOutputFile(file.absolutePath)
            recorder.prepare()
            recorder.start()
            voiceRecorder = recorder
            voiceFile = file
            voiceStartedAt = System.currentTimeMillis()
            recording = true
            status = "Recording voice note…"
        } catch (e: Exception) {
            voiceRecorder?.release()
            voiceRecorder = null
            recording = false
            status = e.localizedMessage ?: "Couldn't start recording."
        }
    }
    val microphonePermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) startVoiceRecording() else status = "Microphone permission is needed to record a voice note."
    }
    val stopVoiceRecording: () -> Unit = {
        try {
            voiceRecorder?.stop()
            voiceRecorder?.release()
            voiceRecorder = null
            recording = false
            voiceDuration = ((System.currentTimeMillis() - voiceStartedAt) / 1000L).toInt().coerceIn(1, 120)
            status = "Voice note ready (${voiceDuration}s). Preview it or send."
        } catch (e: Exception) {
            voiceRecorder?.release()
            voiceRecorder = null
            recording = false
            voiceFile?.delete()
            voiceFile = null
            status = "Recording was too short. Please try again."
        }
    }
    val sendVoiceNote: () -> Unit = {
        val file = voiceFile
        val user = FirebaseAuth.getInstance().currentUser
        if (file != null && user != null && !uploadingVoice) {
            uploadingVoice = true
            status = "Uploading voice note…"
            val durationSeconds = voiceDuration
            user.getIdToken(true).addOnSuccessListener { token ->
                Thread {
                    var connection: HttpURLConnection? = null
                    var resultId: String? = null
                    var failure: String? = null
                    try {
                        connection = (URL("https://polished-haze-40d5.williamsjenifermary.workers.dev/upload").openConnection() as HttpURLConnection).apply {
                            requestMethod = "POST"
                            doOutput = true
                            connectTimeout = 30000
                            readTimeout = 30000
                            setRequestProperty("Authorization", "Bearer ${token.token}")
                            setRequestProperty("Content-Type", "audio/mp4")
                            setRequestProperty("X-Chat-Id", chatId)
                            setRequestProperty("X-Duration-Seconds", durationSeconds.toString())
                        }
                        connection.outputStream.use { output -> file.inputStream().use { input -> input.copyTo(output) } }
                        val responseCode = connection.responseCode
                        val responseText = (if (responseCode in 200..299) connection.inputStream else connection.errorStream)
                            ?.bufferedReader()?.use { it.readText() }.orEmpty()
                        val json = JSONObject(responseText)
                        if (responseCode !in 200..299 || json.optBoolean("success") != true) {
                            throw IllegalStateException(json.optString("error").ifBlank { "Voice upload failed ($responseCode)." })
                        }
                        resultId = json.optString("id").takeIf { it.isNotBlank() }
                            ?: throw IllegalStateException("The voice service did not return a recording ID.")
                    } catch (e: Exception) {
                        failure = e.localizedMessage ?: "Voice upload failed."
                    } finally {
                        connection?.disconnect()
                    }
                    Handler(Looper.getMainLooper()).post {
                        if (failure != null || resultId == null) {
                            uploadingVoice = false
                            status = failure ?: "Voice upload failed."
                        } else {
                            val friendUid = friend.uid
                            db.collection("chats").document(chatId).collection("messages").add(mapOf(
                                "uid" to uid,
                                "displayName" to displayName,
                                "voiceNoteId" to resultId!!,
                                "voiceMimeType" to "audio/mp4",
                                "voiceDurationSeconds" to durationSeconds,
                                "createdAt" to FieldValue.serverTimestamp()
                            )).addOnCompleteListener { task ->
                                uploadingVoice = false
                                if (task.isSuccessful) {
                                    db.collection("chats").document(chatId).set(
                                        mapOf("members" to listOf(uid, friendUid), "updatedAt" to FieldValue.serverTimestamp()),
                                        com.google.firebase.firestore.SetOptions.merge()
                                    )
                                    file.delete()
                                    voiceFile = null
                                    voiceDuration = 0
                                    status = "Voice note sent."
                                } else status = task.exception?.localizedMessage ?: "Voice note could not be sent."
                            }
                        }
                    }
                }.start()
            }.addOnFailureListener {
                uploadingVoice = false
                status = it.localizedMessage ?: "Couldn't authenticate voice upload."
            }
        }
    }

    DisposableEffect(uid) {
        val profileListener = db.collection("users").document(uid).addSnapshotListener { snap, _ ->
            if (snap != null && snap.exists()) displayName = snap.getString("displayName") ?: displayName
        }
        onDispose { profileListener.remove() }
    }

    DisposableEffect(chatId) {
        val chatRef = db.collection("chats").document(chatId)
        chatRef.set(mapOf("members" to listOf(uid, friend.uid)), com.google.firebase.firestore.SetOptions.merge())
        val listener = chatRef.collection("messages")
            .orderBy("createdAt", Query.Direction.ASCENDING).limit(100)
            .addSnapshotListener { snap, error ->
                if (error != null) {
                    status = error.localizedMessage ?: "Couldn't load messages."
                } else if (snap != null) {
                    messages = snap.documents.mapNotNull { doc ->
                        val hiddenFor = doc.get("hiddenFor") as? List<String> ?: emptyList()
                        if (uid in hiddenFor) null else NativeChatMessage(
                            doc.id,
                            doc.getString("uid") ?: "",
                            doc.getString("text") ?: "",
                            doc.getString("photoData") ?: "",
                            doc.getString("readBy") ?: "",
                            doc.getString("voiceNoteId") ?: "",
                            (doc.getLong("voiceDurationSeconds") ?: 0L).toInt(),
                            hiddenFor
                        )
                    }
                    snap.documents.filter { doc ->
                        doc.getString("uid") != uid && doc.getString("readBy") != uid
                    }.forEach { doc ->
                        doc.reference.update(
                            mapOf("readBy" to uid, "readAt" to FieldValue.serverTimestamp())
                        )
                    }
                    status = ""
                }
            }
        onDispose { listener.remove() }
    }

    val photoPicker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri != null) {
            try {
                val source = context.contentResolver.openInputStream(uri)
                val original = source?.use { BitmapFactory.decodeStream(it) }
                    ?: throw IllegalStateException("Couldn't open this picture.")
                val scale = minOf(1f, 1280f / maxOf(original.width, original.height))
                val bitmap = if (scale < 1f) Bitmap.createScaledBitmap(
                    original, (original.width * scale).toInt().coerceAtLeast(1),
                    (original.height * scale).toInt().coerceAtLeast(1), true
                ) else original
                val output = ByteArrayOutputStream()
                var quality = 78
                bitmap.compress(Bitmap.CompressFormat.JPEG, quality, output)
                while (output.size() > 520_000 && quality > 45) {
                    output.reset()
                    quality -= 8
                    bitmap.compress(Bitmap.CompressFormat.JPEG, quality, output)
                }
                if (output.size() > 650_000) throw IllegalStateException("Choose a smaller photo.")
                pendingPhoto = "data:image/jpeg;base64," + Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                status = "Photo ready to send."
            } catch (e: Exception) {
                status = e.localizedMessage ?: "Couldn't prepare that photo."
            }
        }
    }

    Column(Modifier.fillMaxSize().background(DeepNavy).then(modifier)) {
        Row(
            Modifier.fillMaxWidth().background(if (nativeLightMode) Color(0xFFE7EEF9) else Color(0xFF0B1D36)).padding(12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            TextButton(onClick = onBack) { Text("‹ Back", color = Color(0xFF93C5FD)) }
            Spacer(Modifier.width(8.dp))
            Column(Modifier.weight(1f)) {
                Text(if (selectionMode) "${selectedMessageIds.size} selected" else friend.name, color = NativePrimaryText, fontWeight = FontWeight.Bold)
                Text(if (selectionMode) "Choose messages to manage" else "@${friend.username}", color = MutedText, fontSize = 11.sp)
            }
            if (selectionMode) {
                TextButton(onClick = { selectionMode = false; selectedMessageIds = emptySet() }) { Text("Cancel") }
            }
        }
        LazyColumn(
            state = listState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            contentPadding = PaddingValues(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(messages, key = { it.id }) { msg ->
                val mine = msg.uid == uid
                Row(Modifier.fillMaxWidth(), horizontalArrangement = if (mine) Arrangement.End else Arrangement.Start) {
                    Card(
                        modifier = Modifier.combinedClickable(
                            onClick = {
                                if (selectionMode) selectedMessageIds =
                                    if (selectedMessageIds.contains(msg.id)) selectedMessageIds - msg.id else selectedMessageIds + msg.id
                            },
                            onLongClick = { selectedMessage = msg }
                        ),
                        colors = CardDefaults.cardColors(containerColor = if (selectedMessageIds.contains(msg.id)) Color(0xFF285A9E) else if (mine) Color(0xFF174EA6) else Panel),
                        shape = RoundedCornerShape(16.dp)
                    ) {
                        Column(Modifier.widthIn(max = 280.dp).padding(11.dp)) {
                            if (msg.photoData.startsWith("data:image/")) {
                                val encoded = msg.photoData.substringAfter(",", "")
                                val bitmap = remember(msg.id, encoded) {
                                    try { BitmapFactory.decodeByteArray(Base64.decode(encoded, Base64.DEFAULT), 0, Base64.decode(encoded, Base64.DEFAULT).size)?.asImageBitmap() }
                                    catch (_: Exception) { null }
                                }
                                if (bitmap != null) Image(
                                    bitmap = bitmap,
                                    contentDescription = "Shared photo",
                                    modifier = Modifier.fillMaxWidth().heightIn(max = 240.dp),
                                    contentScale = ContentScale.Crop
                                )
                            }
                            if (msg.text.isNotBlank()) Text(msg.text, color = NativePrimaryText)
                            if (msg.voiceId.isNotBlank()) NativeVoiceNote(msg.voiceId, msg.voiceDuration, mine)
                            if (mine) Text(
                                if (msg.readBy == friend.uid) "✓✓ Seen" else "✓ Sent",
                                color = Color(0xFFBFDBFE), fontSize = 10.sp,
                                modifier = Modifier.align(Alignment.End)
                            )
                        }
                    }
                }
            }
        }
        if (selectionMode) {
            Row(Modifier.fillMaxWidth().background(Panel).padding(8.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
                TextButton(onClick = {
                    val batch = db.batch()
                    selectedMessageIds.forEach { id ->
                        batch.update(db.collection("chats").document(chatId).collection("messages").document(id),
                            "hiddenFor", FieldValue.arrayUnion(uid))
                    }
                    batch.commit().addOnSuccessListener {
                        messages = messages.filterNot { selectedMessageIds.contains(it.id) }
                        selectedMessageIds = emptySet(); selectionMode = false
                    }.addOnFailureListener { status = it.localizedMessage ?: "Couldn't delete selected messages." }
                }) { Text("Delete for me") }
                TextButton(onClick = {
                    val batch = db.batch()
                    selectedMessageIds.filter { id -> messages.firstOrNull { it.id == id }?.uid == uid }.forEach { id ->
                        batch.delete(db.collection("chats").document(chatId).collection("messages").document(id))
                    }
                    batch.commit().addOnSuccessListener {
                        messages = messages.filterNot { selectedMessageIds.contains(it.id) && it.uid == uid }
                        selectedMessageIds = emptySet(); selectionMode = false
                    }.addOnFailureListener { status = it.localizedMessage ?: "Couldn't delete selected messages." }
                }) { Text("Delete for everyone") }
            }
        }
        if (status.isNotBlank()) Text(status, color = MutedText, fontSize = 11.sp, modifier = Modifier.padding(horizontal = 12.dp))
        Surface(
            modifier = Modifier.fillMaxWidth().imePadding(),
            color = if (nativeLightMode) Color(0xFFE7EEF9) else Color(0xFF0B1D36),
            shadowElevation = 12.dp
        ) {
            Row(
                Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                IconButton(
                    onClick = { photoPicker.launch(arrayOf("image/*")) },
                    enabled = !sending && !uploadingVoice && !recording,
                    modifier = Modifier.size(42.dp).background(if (nativeLightMode) Color(0xFFDCE8F8) else Color(0xFF18365B), CircleShape)
                ) {
                    Text("+", color = Color(0xFF93C5FD), fontSize = 25.sp, fontWeight = FontWeight.Medium)
                }
                OutlinedTextField(
                    value = draft, onValueChange = { draft = it },
                    modifier = Modifier.weight(1f),
                    placeholder = { Text("Message…", maxLines = 1) },
                    singleLine = true,
                    enabled = !recording && voiceFile == null,
                    shape = RoundedCornerShape(26.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = ConnectBlue,
                        unfocusedBorderColor = if (nativeLightMode) Color(0xFFB7C6DA) else Color(0xFF355071),
                        focusedContainerColor = if (nativeLightMode) Color.White else Color(0xFF142944),
                        unfocusedContainerColor = if (nativeLightMode) Color.White else Color(0xFF142944),
                        focusedTextColor = NativePrimaryText,
                        unfocusedTextColor = NativePrimaryText,
                        cursorColor = ConnectBlue
                    )
                )
                IconButton(
                    onClick = {
                        if (recording) stopVoiceRecording()
                        else if (voiceFile != null) {
                            try {
                                if (previewPlaying) {
                                    previewPlayer?.pause()
                                    previewPlaying = false
                                } else {
                                    previewPlayer?.release()
                                    previewPlayer = MediaPlayer.create(context, Uri.fromFile(voiceFile)).apply {
                                        setOnCompletionListener { previewPlaying = false }
                                        start()
                                    }
                                    previewPlaying = true
                                }
                            } catch (_: Exception) { status = "Couldn't play the preview." }
                        } else microphonePermission.launch(Manifest.permission.RECORD_AUDIO)
                    },
                    enabled = !sending && !uploadingVoice,
                    modifier = Modifier.size(42.dp).background(Color(0xFF18365B), CircleShape)
                ) {
                    Text(if (recording) "■" else if (voiceFile != null) if (previewPlaying) "Ⅱ" else "▶" else "🎙",
                        color = Color(0xFF93C5FD), fontSize = 17.sp)
                }
                IconButton(
                    onClick = {
                    if (voiceFile != null && !recording) sendVoiceNote()
                    else if (!sending && (draft.isNotBlank() || pendingPhoto.isNotBlank())) {
                        sending = true
                        val text = draft.trim()
                        val data = pendingPhoto
                        val chatRef = db.collection("chats").document(chatId)
                        chatRef.set(
                            mapOf("members" to listOf(uid, friend.uid), "updatedAt" to FieldValue.serverTimestamp()),
                            com.google.firebase.firestore.SetOptions.merge()
                        ).continueWithTask {
                            val payload = hashMapOf<String, Any>(
                                "uid" to uid,
                                "displayName" to displayName,
                                "text" to text,
                                "createdAt" to FieldValue.serverTimestamp()
                            )
                            if (data.isNotBlank()) {
                                payload["photoData"] = data
                                payload["photoMimeType"] = "image/jpeg"
                            }
                            chatRef.collection("messages").add(payload)
                        }.addOnCompleteListener { task ->
                            sending = false
                            if (task.isSuccessful) {
                                draft = ""
                                pendingPhoto = ""
                                status = ""
                            } else status = task.exception?.localizedMessage ?: "Message could not be sent."
                        }
                    }
                },
                    enabled = !sending && !uploadingVoice && (draft.isNotBlank() || pendingPhoto.isNotBlank() || voiceFile != null),
                    modifier = Modifier.size(46.dp).background(
                        if (!sending && !uploadingVoice && (draft.isNotBlank() || pendingPhoto.isNotBlank() || voiceFile != null)) ConnectBlue else Color(0xFF29415F),
                        CircleShape
                    ),
                    colors = IconButtonDefaults.iconButtonColors(contentColor = Color.White)
                ) {
                    Text(if (sending || uploadingVoice) "…" else "➤", color = Color.White, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
        if (voiceFile != null && !recording) {
            TextButton(onClick = {
                previewPlayer?.release()
                previewPlayer = null
                previewPlaying = false
                voiceFile?.delete()
                voiceFile = null
                voiceDuration = 0
                status = "Voice note discarded."
            }, modifier = Modifier.align(Alignment.End)) { Text("Discard voice note", color = Color(0xFF93C5FD)) }
        }
        if (pendingPhoto.isNotBlank()) {
            TextButton(onClick = { pendingPhoto = ""; status = "" }, modifier = Modifier.align(Alignment.End)) {
                Text("Remove photo", color = Color(0xFF93C5FD))
            }
        }
    }

    val density = LocalDensity.current
    val imeBottom = WindowInsets.ime.getBottom(density)
    LaunchedEffect(messages.size, imeBottom) {
        if (messages.isNotEmpty()) listState.animateScrollToItem(messages.lastIndex)
    }
    selectedMessage?.let { msg ->
        AlertDialog(
            onDismissRequest = { selectedMessage = null },
            title = { Text("Message options") },
            text = { Text(if (msg.uid == uid) "Choose an action for this message." else "Choose an action for this message.") },
            confirmButton = {
                Column {
                    TextButton(onClick = {
                        selectedMessageIds = setOf(msg.id)
                        selectionMode = true
                        selectedMessage = null
                    }) { Text("Select") }
                    TextButton(onClick = {
                        db.collection("chats").document(chatId).collection("messages").document(msg.id)
                            .update("hiddenFor", FieldValue.arrayUnion(uid))
                            .addOnSuccessListener { messages = messages.filterNot { it.id == msg.id }; selectedMessage = null }
                            .addOnFailureListener { status = it.localizedMessage ?: "Couldn't delete message for you." }
                    }) { Text("Delete for me") }
                    if (msg.uid == uid) TextButton(onClick = {
                        db.collection("chats").document(chatId).collection("messages").document(msg.id).delete()
                            .addOnSuccessListener { messages = messages.filterNot { it.id == msg.id }; selectedMessage = null }
                            .addOnFailureListener { status = it.localizedMessage ?: "Couldn't delete for everyone." }
                    }) { Text("Delete for everyone") }
                    TextButton(onClick = { selectedMessage = null }) { Text("Cancel") }
                }
            }
        )
    }

 
}


private data class NativeStory(
    val id: String,
    val uid: String,
    val name: String,
    val imageData: String,
    val createdAt: com.google.firebase.Timestamp?
)

@Composable
private fun NativeStories(uid: String, displayName: String) {
    val db = remember { FirebaseFirestore.getInstance() }
    val context = LocalContext.current
    var stories by remember { mutableStateOf<List<NativeStory>>(emptyList()) }
    var selected by remember { mutableStateOf<NativeStory?>(null) }
    var status by remember { mutableStateOf("") }
    var uploading by remember { mutableStateOf(false) }

    DisposableEffect(uid) {
        val listener = db.collection("stories").orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(40).addSnapshotListener { snap, error ->
                if (error != null) status = error.localizedMessage ?: "Couldn't load stories."
                else if (snap != null) {
                    val cutoff = System.currentTimeMillis() - 24L * 60L * 60L * 1000L
                    stories = snap.documents.mapNotNull { doc ->
                        val created = doc.getTimestamp("createdAt")
                        if (created != null && created.toDate().time > cutoff) NativeStory(
                            doc.id, doc.getString("uid") ?: "",
                            doc.getString("displayName") ?: "Member",
                            doc.getString("imageData") ?: "", created
                        ) else null
                    }
                    status = ""
                }
            }
        onDispose { listener.remove() }
    }

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri: Uri? ->
        if (uri != null && !uploading) {
            uploading = true
            try {
                val original = context.contentResolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it) }
                    ?: throw IllegalStateException("Couldn't open this picture.")
                val scale = minOf(1f, 1000f / maxOf(original.width, original.height))
                val bitmap = if (scale < 1f) Bitmap.createScaledBitmap(
                    original, (original.width * scale).toInt().coerceAtLeast(1),
                    (original.height * scale).toInt().coerceAtLeast(1), true
                ) else original
                val output = ByteArrayOutputStream()
                var quality = 72
                bitmap.compress(Bitmap.CompressFormat.JPEG, quality, output)
                while (output.size() > 330_000 && quality > 35) {
                    output.reset()
                    quality -= 7
                    bitmap.compress(Bitmap.CompressFormat.JPEG, quality, output)
                }
                if (output.size() > 350_000) throw IllegalStateException("Choose a smaller picture for your story.")
                val imageData = Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP)
                db.collection("stories").add(mapOf(
                    "uid" to uid,
                    "displayName" to displayName,
                    "imageData" to imageData,
                    "createdAt" to FieldValue.serverTimestamp(),
                    "viewCount" to 0L
                )).addOnCompleteListener { task ->
                    uploading = false
                    status = if (task.isSuccessful) "Your story is live for 24 hours." else
                        (task.exception?.localizedMessage ?: "Couldn't publish your story.")
                }
            } catch (e: Exception) {
                uploading = false
                status = e.localizedMessage ?: "Couldn't prepare your story."
            }
        }
    }

    Card(Modifier.fillMaxWidth().padding(horizontal = 16.dp), colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(18.dp)) {
      Column(Modifier.fillMaxWidth().padding(vertical = 14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Stories", color = NativePrimaryText, fontWeight = FontWeight.Bold, fontSize = 17.sp, modifier = Modifier.padding(horizontal = 16.dp))
        Row(
            Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.width(68.dp).clickable(enabled = !uploading) { picker.launch(arrayOf("image/*")) }
            ) {
                Box(Modifier.size(58.dp).background(ConnectBlue, CircleShape), contentAlignment = Alignment.Center) {
                    Text(if (uploading) "…" else "+", color = NativePrimaryText, fontSize = 27.sp, fontWeight = FontWeight.Bold)
                }
                Spacer(Modifier.height(5.dp))
                Text("Your story", color = MutedText, fontSize = 10.sp, maxLines = 1)
            }
            stories.forEach { story ->
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.width(68.dp).clickable { selected = story }
                ) {
                    Box(Modifier.size(58.dp).background(ConnectBlue, CircleShape).padding(3.dp), contentAlignment = Alignment.Center) {
                        Box(Modifier.fillMaxSize().background(Color(0xFF1B3A63), CircleShape), contentAlignment = Alignment.Center) {
                            Text(story.name.take(1).uppercase(), color = NativePrimaryText, fontWeight = FontWeight.Bold)
                        }
                    }
                    Spacer(Modifier.height(5.dp))
                    Text(story.name, color = MutedText, fontSize = 10.sp, maxLines = 1)
                }
            }
        }
        if (status.isNotBlank()) Text(status, color = MutedText, fontSize = 11.sp, modifier = Modifier.padding(horizontal = 16.dp))
      }
    }

    selected?.let { story ->
        val bitmap = remember(story.id) {
            try {
                val bytes = Base64.decode(story.imageData, Base64.DEFAULT)
                BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
            } catch (_: Exception) { null }
        }
        AlertDialog(
            onDismissRequest = { selected = null },
            title = { Text(story.name) },
            text = {
                if (bitmap != null) Image(
                    bitmap = bitmap,
                    contentDescription = "Story",
                    modifier = Modifier.fillMaxWidth().heightIn(max = 440.dp),
                    contentScale = ContentScale.Fit
                ) else Text("This story image couldn't be displayed.")
            },
            confirmButton = { TextButton(onClick = { selected = null }) { Text("Close") } },
            containerColor = Panel,
            titleContentColor = Color.White,
            textContentColor = Color.White
        )
    }
}


private data class NativeNotice(val id: String, val text: String, val read: Boolean)

@Composable
private fun NativeNotifications(uid: String) {
    val db = remember { FirebaseFirestore.getInstance() }
    var notices by remember { mutableStateOf<List<NativeNotice>>(emptyList()) }
    var status by remember { mutableStateOf("Loading notifications…") }
    DisposableEffect(uid) {
        val listener = db.collection("notifications").whereEqualTo("to", uid)
            .orderBy("createdAt", Query.Direction.DESCENDING).limit(50)
            .addSnapshotListener { snap, error ->
                if (error != null) status = error.localizedMessage ?: "Couldn't load notifications."
                else if (snap != null) {
                    notices = snap.documents.filter { it.getString("type") != "message" }.map {
                        NativeNotice(it.id, it.getString("text") ?: "Connect Social update", it.getBoolean("read") ?: false)
                    }
                    status = if (notices.isEmpty()) "No notifications yet." else ""
                }
            }
        onDispose { listener.remove() }
    }
    Column(Modifier.fillMaxSize().background(DeepNavy).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Notifications", color = NativePrimaryText, fontSize = 24.sp, fontWeight = FontWeight.Bold)
        if (status.isNotBlank()) Text(status, color = MutedText, fontSize = 13.sp)
        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(notices, key = { it.id }) { notice ->
                Card(
                    modifier = Modifier.fillMaxWidth().clickable {
                        db.collection("notifications").document(notice.id).update("read", true)
                    },
                    colors = CardDefaults.cardColors(containerColor = if (notice.read) Panel else Color(0xFF17345B)),
                    shape = RoundedCornerShape(14.dp)
                ) {
                    Row(Modifier.fillMaxWidth().padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (!notice.read) Box(Modifier.size(8.dp).background(ConnectBlue, CircleShape))
                        Spacer(Modifier.width(10.dp))
                        Text(notice.text, color = NativePrimaryText, fontSize = 14.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun NativeVoiceNote(voiceId: String, duration: Int, mine: Boolean) {
    val context = LocalContext.current
    var player by remember(voiceId) { mutableStateOf<MediaPlayer?>(null) }
    var cachedFile by remember(voiceId) { mutableStateOf<File?>(null) }
    var loading by remember(voiceId) { mutableStateOf(false) }
    var playing by remember(voiceId) { mutableStateOf(false) }
    var error by remember(voiceId) { mutableStateOf("") }

    DisposableEffect(voiceId) {
        onDispose { player?.release(); player = null }
    }

    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(18.dp))
            .clickable {
                if (player?.isPlaying == true) {
                    player?.pause()
                    playing = false
                } else if (player != null) {
                    player?.start()
                    playing = true
                } else if (!loading) {
                    val local = cachedFile
                    if (local != null && local.exists()) {
                        player = MediaPlayer().apply {
                            setDataSource(local.absolutePath)
                            setOnPreparedListener { it.start(); playing = true }
                            setOnCompletionListener { playing = false; it.seekTo(0) }
                            prepareAsync()
                        }
                    } else {
                        loading = true
                        FirebaseAuth.getInstance().currentUser?.getIdToken(true)?.addOnSuccessListener { token ->
                            Thread {
                                var connection: HttpURLConnection? = null
                                var failure: String? = null
                                var downloaded: File? = null
                                try {
                                    connection = (URL("https://polished-haze-40d5.williamsjenifermary.workers.dev/listen?id=" + java.net.URLEncoder.encode(voiceId, "UTF-8")).openConnection() as HttpURLConnection).apply {
                                        requestMethod = "GET"
                                        connectTimeout = 30000
                                        readTimeout = 30000
                                        setRequestProperty("Authorization", "Bearer ${token.token}")
                                    }
                                    if (connection.responseCode !in 200..299) throw IllegalStateException("Voice note could not be loaded.")
                                    val file = File(context.cacheDir, "voice-play-${voiceId}.m4a")
                                    connection.inputStream.use { input -> file.outputStream().use { output -> input.copyTo(output) } }
                                    downloaded = file
                                } catch (e: Exception) { failure = e.localizedMessage ?: "Voice note could not be loaded." }
                                finally { connection?.disconnect() }
                                Handler(Looper.getMainLooper()).post {
                                    loading = false
                                    if (failure != null || downloaded == null) error = failure ?: "Voice note could not be loaded."
                                    else {
                                        cachedFile = downloaded
                                        player = MediaPlayer().apply {
                                            setDataSource(downloaded!!.absolutePath)
                                            setOnPreparedListener { it.start(); playing = true }
                                            setOnCompletionListener { playing = false; it.seekTo(0) }
                                            prepareAsync()
                                        }
                                    }
                                }
                            }.start()
                        }?.addOnFailureListener {
                            loading = false
                            error = it.localizedMessage ?: "Couldn't authenticate voice playback."
                        } ?: run {
                            loading = false
                            error = "Please log in again to play this voice note."
                        }
                    }
                }
            }
            .padding(horizontal = 8.dp, vertical = 7.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Box(
            Modifier.size(38.dp).background(
                if (mine) Color(0xFF0A2D68).copy(alpha = 0.45f) else ConnectBlue.copy(alpha = 0.14f),
                CircleShape
            ),
            contentAlignment = Alignment.Center
        ) {
            Text(if (loading) "…" else if (playing) "Ⅱ" else "▶",
                color = if (mine) Color.White else ConnectBlue, fontSize = 16.sp, fontWeight = FontWeight.Bold)
        }
        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Voice message", color = NativePrimaryText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                Text(if (duration > 0) "${duration}s" else "Audio",
                    color = NativePrimaryText.copy(alpha = 0.72f), fontSize = 11.sp)
            }
            Row(
                modifier = Modifier.width(112.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                val bars = listOf(7, 13, 9, 17, 11, 19, 8, 14, 6, 16, 10, 18, 8, 12, 6, 15)
                bars.forEachIndexed { index, height ->
                    Box(
                        Modifier.width(3.dp).height(height.dp).clip(CircleShape)
                            .background(if (playing && index < 8) ConnectBlue else NativePrimaryText.copy(alpha = 0.58f))
                    )
                }
            }
        }
    }
    if (error.isNotBlank()) Text(error, color = Color(0xFFFCA5A5), fontSize = 10.sp)
}