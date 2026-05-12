const db = require('../config/database');

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'manager', 'student')),
      student_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id)
    );

    CREATE TABLE IF NOT EXISTS buildings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      floors INTEGER NOT NULL,
      rooms_per_floor INTEGER NOT NULL,
      gender TEXT CHECK(gender IN ('male', 'female', 'mixed')),
      manager_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (manager_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      building_id INTEGER NOT NULL,
      room_number TEXT NOT NULL,
      floor INTEGER NOT NULL,
      capacity INTEGER DEFAULT 4,
      current_count INTEGER DEFAULT 0,
      status TEXT DEFAULT 'available' CHECK(status IN ('available', 'full', 'maintenance')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (building_id) REFERENCES buildings(id),
      UNIQUE(building_id, room_number)
    );

    CREATE TABLE IF NOT EXISTS beds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      bed_number INTEGER NOT NULL,
      status TEXT DEFAULT 'empty' CHECK(status IN ('empty', 'occupied')),
      student_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (student_id) REFERENCES students(id),
      UNIQUE(room_id, bed_number)
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_no TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      gender TEXT CHECK(gender IN ('male', 'female')),
      class_name TEXT,
      department TEXT,
      phone TEXT,
      email TEXT,
      status TEXT DEFAULT 'not_checked_in' CHECK(status IN ('not_checked_in', 'checked_in', 'checked_out')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS check_in_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      bed_id INTEGER NOT NULL,
      check_in_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      check_out_time DATETIME,
      type TEXT CHECK(type IN ('check_in', 'change', 'check_out')),
      remark TEXT,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (bed_id) REFERENCES beds(id)
    );

    CREATE TABLE IF NOT EXISTS hygiene_inspections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      inspector_id INTEGER NOT NULL,
      inspection_date DATE NOT NULL,
      score INTEGER NOT NULL CHECK(score >= 0 AND score <= 100),
      items TEXT,
      remark TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (inspector_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS repairs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      reporter_id INTEGER NOT NULL,
      item_name TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'processing', 'completed', 'rejected')),
      handler_id INTEGER,
      handle_time DATETIME,
      handle_remark TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (reporter_id) REFERENCES users(id),
      FOREIGN KEY (handler_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS visitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_name TEXT NOT NULL,
      visitor_phone TEXT,
      visitor_id_card TEXT,
      target_room_id INTEGER NOT NULL,
      target_student_id INTEGER,
      visit_time DATETIME NOT NULL,
      leave_time DATETIME,
      purpose TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (target_room_id) REFERENCES rooms(id),
      FOREIGN KEY (target_student_id) REFERENCES students(id)
    );

    CREATE TABLE IF NOT EXISTS violations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      room_id INTEGER NOT NULL,
      violation_type TEXT NOT NULL,
      description TEXT,
      handler_id INTEGER NOT NULL,
      handle_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      punishment TEXT,
      remark TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id),
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (handler_id) REFERENCES users(id)
    );
  `);

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (userCount.count === 0) {
    const bcrypt = require('bcryptjs');
    const adminPassword = bcrypt.hashSync('admin123', 10);
    const managerPassword = bcrypt.hashSync('manager123', 10);
    const studentPassword = bcrypt.hashSync('student123', 10);

    db.exec(`
      INSERT INTO users (username, password, name, role) VALUES
      ('admin', '${adminPassword}', '系统管理员', 'admin'),
      ('manager1', '${managerPassword}', '张宿管', 'manager'),
      ('manager2', '${managerPassword}', '李宿管', 'manager');
    `);

    db.exec(`
      INSERT INTO students (student_no, name, gender, class_name, department, phone) VALUES
      ('2024001', '王明', 'male', '计算机2401', '计算机学院', '13800138001'),
      ('2024002', '李华', 'male', '计算机2401', '计算机学院', '13800138002'),
      ('2024003', '张伟', 'male', '计算机2402', '计算机学院', '13800138003'),
      ('2024004', '刘芳', 'female', '软件工程2401', '计算机学院', '13800138004'),
      ('2024005', '陈静', 'female', '软件工程2401', '计算机学院', '13800138005');
    `);

    db.exec(`
      INSERT INTO users (username, password, name, role, student_id) VALUES
      ('student1', '${studentPassword}', '王明', 'student', 1),
      ('student2', '${studentPassword}', '李华', 'student', 2),
      ('student3', '${studentPassword}', '张伟', 'student', 3),
      ('student4', '${studentPassword}', '刘芳', 'student', 4),
      ('student5', '${studentPassword}', '陈静', 'student', 5);
    `);

    db.exec(`
      INSERT INTO buildings (name, floors, rooms_per_floor, gender, manager_id) VALUES
      ('1号楼', 6, 20, 'male', 2),
      ('2号楼', 6, 20, 'male', 2),
      ('3号楼', 5, 15, 'female', 3);
    `);

    for (let buildingId = 1; buildingId <= 3; buildingId++) {
      const building = db.prepare('SELECT * FROM buildings WHERE id = ?').get(buildingId);
      for (let floor = 1; floor <= building.floors; floor++) {
        for (let room = 1; room <= building.rooms_per_floor; room++) {
          const roomNumber = `${floor}${String(room).padStart(2, '0')}`;
          db.prepare(`
            INSERT INTO rooms (building_id, room_number, floor, capacity, current_count, status)
            VALUES (?, ?, ?, 4, 0, 'available')
          `).run(buildingId, roomNumber, floor);
        }
      }
    }

    const rooms = db.prepare('SELECT id FROM rooms LIMIT 20').all();
    rooms.forEach(room => {
      for (let bedNum = 1; bedNum <= 4; bedNum++) {
        db.prepare(`
          INSERT INTO beds (room_id, bed_number, status)
          VALUES (?, ?, 'empty')
        `).run(room.id, bedNum);
      }
    });

    console.log('Database initialized successfully');
  }
}

module.exports = { initDatabase };
