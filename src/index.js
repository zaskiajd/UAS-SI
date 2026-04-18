import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { db } from './db.js'
import { generateToken } from './utils/jwt.js'
import { jwtMiddleware } from '../middlewares/jwt.middleware.js'
import { isAdminMiddleware } from '../middlewares/isAdmin.middleware.js'
import { googleAuthRoute } from '../auth/google.js'
import { tablesRoute } from './routes/tables.route.js'
import { reservationsRoute } from './routes/reservations.route.js'
import { cors } from 'hono/cors'
import 'dotenv/config'

const app = new Hono()

app.use('*', cors())

// 🔹 REGISTER
app.post('/register', async (c) => {
  try {
    const { name, email, password } = await c.req.json()
    if (!name || !email || !password) return c.json({ message: 'Mohon lengkapi data' }, 400)
    
    const [existing] = await db.execute('SELECT * FROM users WHERE email = ?', [email])
    if (existing.length > 0) return c.json({ message: 'Email sudah terdaftar' }, 400)
    
    await db.execute('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [name, email, password, 'USER'])
    
    return c.json({ message: 'Register berhasil' }, 201)
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error server' }, 500)
  }
})

// 🔹 Test route
app.get('/', (c) => c.text('Server jalan!'))

// 🔹 LOGIN JWT (FIX)
app.post('/login-jwt', async (c) => {
  try {
    const { email, password } = await c.req.json()

    // Validasi input
    if (!email || !password) {
      return c.json({ message: 'Email dan password harus diisi' }, 400)
    }

    // Query ke database
    const [rows] = await db.execute(
      'SELECT * FROM users WHERE email = ?',
      [email]
    )

    const user = rows[0]

    // Validasi user & password
    if (!user || user.password !== password) {
      return c.json({ message: 'Login gagal' }, 401)
    }

    // Generate token
    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role
    })

    return c.json({ token, role: user.role, name: user.name, email: user.email })


  } catch (error) {
    console.error(error)
    return c.json({ message: 'Terjadi kesalahan server' }, 500)
  }
})

// 🔹 Profile (Protected)
app.get('/profile-jwt', jwtMiddleware, (c) => {
  return c.json(c.get('user'))
})

// 🔹 Admin (Protected + Role)
app.get('/admin', jwtMiddleware, isAdminMiddleware, (c) => {
  return c.text('Welcome Admin')
})

// 🔹 Jalankan server
serve({
  fetch: app.fetch,
  port: 3000
})

console.log('Server running di http://localhost:3000')
app.route('/auth', googleAuthRoute)
app.route('/tables', tablesRoute)
app.route('/reservations', reservationsRoute)