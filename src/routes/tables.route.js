import { Hono } from 'hono'
import { db } from '../db.js'
import { jwtMiddleware } from '../../middlewares/jwt.middleware.js'
import { isAdminMiddleware } from '../../middlewares/isAdmin.middleware.js'

export const tablesRoute = new Hono()

// Get all tables
tablesRoute.get('/', async (c) => {
  try {
    const [rows] = await db.execute('SELECT * FROM cafe_tables')
    return c.json(rows)
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error fetching tables' }, 500)
  }
})

// Create a table (Admin only)
tablesRoute.post('/', jwtMiddleware, isAdminMiddleware, async (c) => {
  try {
    const { name, type, capacity } = await c.req.json()
    const [result] = await db.execute(
      'INSERT INTO cafe_tables (name, type, capacity) VALUES (?, ?, ?)',
      [name, type, capacity]
    )
    return c.json({ message: 'Table created', id: result.insertId }, 201)
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error creating table' }, 500)
  }
})
