package com.connectsocial.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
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

private val ConnectBlue = Color(0xFF2563EB)
private val DeepNavy = Color(0xFF081830)

class NativeMainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(
                primary = ConnectBlue,
                background = DeepNavy,
                surface = Color(0xFF102344)
            )) {
                NativeConnectSocial()
            }
        }
    }
}

@Composable
private fun NativeConnectSocial() {
    val auth = remember { FirebaseAuth.getInstance() }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var message by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }
    var signedInEmail by remember { mutableStateOf(auth.currentUser?.email.orEmpty()) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(listOf(Color(0xFF071426), Color(0xFF102B50), Color(0xFF071426)))
            )
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            color = Color(0xF2122038),
            shape = RoundedCornerShape(28.dp)
        ) {
            Column(
                modifier = Modifier.padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Text(
                    text = "Connect•",
                    color = Color.White,
                    fontSize = 36.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "SOCIAL",
                    color = Color(0xFF93C5FD),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 5.sp
                )
                Spacer(Modifier.height(28.dp))

                if (signedInEmail.isNotBlank()) {
                    Text("You're signed in", color = Color.White, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Text(signedInEmail, color = Color(0xFFBFDBFE))
                    Spacer(Modifier.height(24.dp))
                    Text(
                        "Native account connection is working. The native profile and home screens are the next build stage.",
                        color = Color(0xFFE2E8F0)
                    )
                    Spacer(Modifier.height(20.dp))
                    Button(
                        onClick = {
                            auth.signOut()
                            signedInEmail = ""
                            message = "Signed out"
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = ConnectBlue)
                    ) { Text("Sign out") }
                } else {
                    Text("Welcome back", color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(8.dp))
                    Text("Log in to Connect Social", color = Color(0xFFBFDBFE))
                    Spacer(Modifier.height(24.dp))
                    OutlinedTextField(
                        value = email,
                        onValueChange = { email = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        label = { Text("Email address") }
                    )
                    Spacer(Modifier.height(12.dp))
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        label = { Text("Password") },
                        visualTransformation = PasswordVisualTransformation()
                    )
                    Spacer(Modifier.height(20.dp))
                    Button(
                        onClick = {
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
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                        enabled = !loading,
                        colors = ButtonDefaults.buttonColors(containerColor = ConnectBlue),
                        shape = RoundedCornerShape(14.dp)
                    ) {
                        if (loading) CircularProgressIndicator(color = Color.White)
                        else Text("Log in", fontSize = 16.sp, fontWeight = FontWeight.Bold)
                    }
                    Spacer(Modifier.height(12.dp))
                    Text(
                        "This first native preview supports existing-account login. Sign-up, verification codes, profiles and the social feed will be connected in the next stages.",
                        color = Color(0xFFCBD5E1),
                        fontSize = 12.sp
                    )
                }

                if (message.isNotBlank()) {
                    Spacer(Modifier.height(16.dp))
                    Text(message, color = Color(0xFFFCA5A5), fontSize = 13.sp)
                }
            }
        }
    }
}
