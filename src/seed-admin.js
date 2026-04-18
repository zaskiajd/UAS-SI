import { db } from './db.js';

async function seedAdmin() {
  try {
    console.log('Menyiapkan tabel users...');
    try {
      await db.execute('ALTER TABLE users ADD COLUMN name VARCHAR(100) DEFAULT "User" AFTER id');
      console.log('Column name added');
    } catch(e) {
      if(e.code !== 'ER_DUP_FIELDNAME') console.log(e.message);
    }

    console.log('Menambahkan akun admin...');
    await db.execute(
      `INSERT INTO users (name, email, password, role) VALUES ('Admin Utama', 'admin@sicafe.com', 'admin_sicafe', 'ADMIN')`
    );
    console.log('✅ Akun Admin berhasil dibuat!');
    console.log('Email: admin@sicafe.com');
    console.log('Password: admin_sicafe');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      console.log('✅ Akun Admin (admin@sicafe.com) sudah ada di database.');
    } else {
      console.error('Gagal menambahkan admin: ', err);
    }
  } finally {
    process.exit();
  }
}

seedAdmin();
