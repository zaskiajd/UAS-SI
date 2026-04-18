import { Hono } from 'hono'
import { db } from '../db.js'
import { jwtMiddleware } from '../../middlewares/jwt.middleware.js'
import { isAdminMiddleware } from '../../middlewares/isAdmin.middleware.js'

export const reservationsRoute = new Hono()

// 1. User Creates a Reservation
reservationsRoute.post('/', jwtMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const { table_id, booking_date, booking_time, guests } = await c.req.json()

    if (!table_id || !booking_date || !booking_time || !guests) {
      return c.json({ message: 'Incomplete data' }, 400)
    }

    // Check if table exists
    const [t] = await db.execute('SELECT * FROM cafe_tables WHERE id = ?', [table_id])
    if (t.length === 0) return c.json({ message: 'Table not found' }, 404)

    // Insert Reservation
    const [result] = await db.execute(
      'INSERT INTO reservations (user_id, table_id, booking_date, booking_time, guests) VALUES (?, ?, ?, ?, ?)',
      [user.id, table_id, booking_date, booking_time, guests]
    )

    return c.json({ message: 'Reservation created', id: result.insertId }, 201)
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error creating reservation' }, 500)
  }
})

// 2. User Gets Their Reservations
reservationsRoute.get('/me', jwtMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const [rows] = await db.execute(`
      SELECT r.*, t.name as table_name, t.type as table_type 
      FROM reservations r 
      JOIN cafe_tables t ON r.table_id = t.id 
      WHERE r.user_id = ? 
      ORDER BY r.created_at DESC
    `, [user.id])
    return c.json(rows)
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error fetching reservations' }, 500)
  }
})

// 3. Admin Gets All Reservations
reservationsRoute.get('/admin', jwtMiddleware, isAdminMiddleware, async (c) => {
  try {
    const [rows] = await db.execute(`
      SELECT r.*, u.name as user_name, u.email as user_email, t.name as table_name 
      FROM reservations r 
      JOIN users u ON r.user_id = u.id 
      JOIN cafe_tables t ON r.table_id = t.id 
      ORDER BY r.created_at DESC
    `)
    return c.json(rows)
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error fetching reservations' }, 500)
  }
})

// 4. Admin Updates Reservation Status
reservationsRoute.patch('/admin/:id/status', jwtMiddleware, isAdminMiddleware, async (c) => {
  try {
    const id = c.req.param('id')
    const { status } = await c.req.json()

    if (!['pending', 'confirmed', 'canceled'].includes(status)) {
      return c.json({ message: 'Invalid status' }, 400)
    }

    await db.execute('UPDATE reservations SET status = ? WHERE id = ?', [status, id])
    return c.json({ message: 'Reservation status updated' })
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error updating reservation' }, 500)
  }
})

// 5. User Updates Their Reservation
reservationsRoute.put('/:id', jwtMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const id = c.req.param('id')
    const { table_id, booking_date, booking_time, guests } = await c.req.json()

    if (!table_id || !booking_date || !booking_time || !guests) {
      return c.json({ message: 'Incomplete data' }, 400)
    }

    const [res] = await db.execute('SELECT * FROM reservations WHERE id = ? AND user_id = ?', [id, user.id])
    if (res.length === 0) return c.json({ message: 'Reservation not found or unauthorized' }, 404)

    const [t] = await db.execute('SELECT * FROM cafe_tables WHERE id = ?', [table_id])
    if (t.length === 0) return c.json({ message: 'Table not found' }, 404)

    await db.execute(
      'UPDATE reservations SET table_id = ?, booking_date = ?, booking_time = ?, guests = ? WHERE id = ?',
      [table_id, booking_date, booking_time, guests, id]
    )

    return c.json({ message: 'Reservation updated successfully' })
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error updating reservation' }, 500)
  }
})

// 6. User Cancels/Deletes Their Reservation
reservationsRoute.delete('/:id', jwtMiddleware, async (c) => {
  try {
    const user = c.get('user')
    const id = c.req.param('id')

    const [res] = await db.execute('SELECT * FROM reservations WHERE id = ? AND user_id = ?', [id, user.id])
    if (res.length === 0) return c.json({ message: 'Reservation not found or unauthorized' }, 404)

    // Soft delete / cancel
    await db.execute('UPDATE reservations SET status = "canceled" WHERE id = ?', [id])

    return c.json({ message: 'Reservation canceled successfully' })
  } catch (error) {
    console.error(error)
    return c.json({ message: 'Error canceling reservation' }, 500)
  }
})
