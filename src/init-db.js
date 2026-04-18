import mysql from 'mysql2/promise';

async function initDB() {
  console.log('Connecting to MySQL...');
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'auth_app'
  });

  console.log('Connected! Creating tables if they do not exist...');

  try {
    // 1. Create users table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(100) NOT NULL UNIQUE,
        password VARCHAR(255) NOT NULL,
        role ENUM('USER', 'ADMIN') DEFAULT 'USER',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('Table users OK');

    // 2. Create tables lookup for cafe seating
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS cafe_tables (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(50) NOT NULL,
        type ENUM('Indoor', 'Outdoor', 'VIP') NOT NULL,
        capacity INT NOT NULL,
        status ENUM('Available', 'Occupied') DEFAULT 'Available'
      )
    `);
    console.log('Table cafe_tables OK');

    // 3. Create reservations table
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS reservations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        table_id INT NOT NULL,
        booking_date DATE NOT NULL,
        booking_time TIME NOT NULL,
        guests INT NOT NULL,
        status ENUM('pending', 'confirmed', 'canceled') DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (table_id) REFERENCES cafe_tables(id) ON DELETE CASCADE
      )
    `);
    console.log('Table reservations OK');

    // Seed some initial tables if empty
    const [rows] = await connection.execute('SELECT COUNT(*) as count FROM cafe_tables');
    if (rows[0].count === 0) {
      console.log('Seeding initial cafe tables...');
      await connection.execute(`
        INSERT INTO cafe_tables (name, type, capacity) VALUES 
        ('Meja A1', 'Indoor', 2),
        ('Meja A2', 'Indoor', 4),
        ('Meja B1', 'Outdoor', 2),
        ('Meja B2', 'Outdoor', 6),
        ('VIP Room 1', 'VIP', 8)
      `);
      console.log('Seeded cafe tables');
    }

    // Seed Admin user if empty
    const [adminRows] = await connection.execute('SELECT COUNT(*) as count FROM users WHERE role="ADMIN"');
    if (adminRows[0].count === 0) {
      console.log('Seeding initial admin user (admin@sicafe.com / admin123)...');
      await connection.execute(`
        INSERT INTO users (name, email, password, role) VALUES 
        ('Admin Sicafe', 'admin@sicafe.com', 'admin123', 'ADMIN')
      `);
      console.log('Seeded admin user');
    }

    console.log('Database Initialization Complete!');
  } catch (error) {
    console.error('Error initializing database:', error);
  } finally {
    await connection.end();
  }
}

initDB();
