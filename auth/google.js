import { Hono } from "hono";
import { googleAuth } from "@hono/oauth-providers/google";
import { db } from '../src/db.js'
import { generateToken } from '../src/utils/jwt.js'

export const googleAuthRoute = new Hono();

// Middleware Google OAuth
googleAuthRoute.get(
  "/google",
  googleAuth({
    client_id: process.env.GOOGLE_CLIENT_ID || 'dummy_client_id',
    client_secret: process.env.GOOGLE_CLIENT_SECRET || 'dummy_secret',
    scope: ["openid", "email", "profile"],
    redirect_uri: "http://localhost:3000/auth/google/callback",
  }),
  (c) => c.text("Redirecting...")
);

// Callback setelah login Google
googleAuthRoute.get("/google/callback", async (c) => {
  try {
    const code = c.req.query("code");

    if (!code) {
      return c.json({ message: "Code tidak ada" }, 400);
    }

    // 🔹 Tukar code dengan access token
    const params = new URLSearchParams();
    params.append("code", code);
    params.append("client_id", process.env.GOOGLE_CLIENT_ID);
    params.append("client_secret", process.env.GOOGLE_CLIENT_SECRET);
    params.append("redirect_uri", "http://localhost:3000/auth/google/callback");
    params.append("grant_type", "authorization_code");

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
    });

    const tokenData = await tokenRes.json();

    if (!tokenRes.ok) {
      console.error(tokenData);
      return c.json({ message: "Gagal ambil access token" }, 400);
    }

    const access_token = tokenData.access_token;

    // 🔹 Ambil data user dari Google
    const userRes = await fetch(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      }
    );

    const user = await userRes.json();

    const email = user.email;

    if (!email) {
      return c.json({ message: "Email tidak ditemukan" }, 400);
    }

    // 🔹 Cek user di database
    const [rows] = await db.execute(
      "SELECT * FROM users WHERE email = ?",
      [email]
    );

    let dbUser = rows[0];

    // 🔹 Jika belum ada → insert
    if (!dbUser) {
      const [result] = await db.execute(
        "INSERT INTO users (email, password, role) VALUES (?, ?, ?)",
        [email, "", "user"]
      );

      dbUser = {
        id: result.insertId,
        email,
        role: "user",
      };
    }

    // 🔹 Generate JWT
    const token = generateToken({
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
    });

    return c.redirect(`http://localhost:3001/login?token=${token}`);

  } catch (error) {
    console.error(error);
    return c.json({ message: "Terjadi kesalahan server" }, 500);
  }
});